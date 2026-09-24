#!/usr/bin/env node
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/cli.ts
var cli_exports = {};
__export(cli_exports, {
  handleCommand: () => handleCommand,
  parseArgs: () => parseArgs
});
module.exports = __toCommonJS(cli_exports);

// src/client.ts
var MAX_RETRIES = 3;
var BASE_DELAY_MS = 1e3;
function getConfig(env = process.env) {
  const raw = env.BITBUCKET_SERVER_API_BASE_URL?.trim();
  if (!raw) {
    throw new Error("BITBUCKET_SERVER_API_BASE_URL environment variable is required. It is available only in the root agent when a Bitbucket Server repository is connected.");
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("BITBUCKET_SERVER_API_BASE_URL must be an absolute http(s) URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("BITBUCKET_SERVER_API_BASE_URL must be an absolute http(s) URL");
  }
  const token = env.BITBUCKET_SERVER_TOKEN;
  if (!token) throw new Error("BITBUCKET_SERVER_TOKEN environment variable is required");
  return { apiBaseUrl: raw.replace(/\/+$/, ""), token };
}
function getBackoffDelay(attempt, retryAfterHeader) {
  if (retryAfterHeader) {
    const seconds = parseInt(retryAfterHeader, 10);
    if (!isNaN(seconds)) return seconds * 1e3;
  }
  const baseDelay = BASE_DELAY_MS * Math.pow(2, attempt);
  return baseDelay + Math.random() * baseDelay * 0.5;
}
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function parseErrorBody(response) {
  try {
    const body = await response.json();
    const messages = [];
    if (body.errors) {
      for (const error of body.errors) {
        if (error.message) messages.push(error.message);
      }
    }
    if (body.message) messages.push(body.message);
    if (messages.length > 0) return messages.join("; ");
  } catch {
  }
  return `HTTP ${response.status}`;
}
async function send(path, init) {
  const config = getConfig();
  const headers = {
    Authorization: `Bearer ${config.token}`,
    Accept: init.accept ?? "application/json"
  };
  if (init.body !== void 0) headers["Content-Type"] = "application/json";
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let response;
    try {
      response = await fetch(`${config.apiBaseUrl}${path}`, {
        method: init.method,
        headers,
        body: init.body !== void 0 ? JSON.stringify(init.body) : void 0
      });
    } catch (error) {
      const reason = error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error);
      throw new Error(`Bitbucket Server is unreachable at BITBUCKET_SERVER_API_BASE_URL (${reason})`);
    }
    if (response.ok) return response;
    if (response.status === 429 && attempt < MAX_RETRIES) {
      await delay(getBackoffDelay(attempt, response.headers.get("Retry-After")));
      continue;
    }
    throw new Error(`Bitbucket API error ${response.status}: ${await parseErrorBody(response)}`);
  }
  throw new Error("Bitbucket API: max retries exceeded");
}
async function request(method, path, body) {
  const response = await send(path, { method, body });
  if (response.status === 204) return {};
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}
async function requestText(path) {
  const response = await send(path, { method: "GET", accept: "text/plain" });
  return response.text();
}
var REPO_SLUG = /^[A-Za-z0-9._-]+$/;
var PROJECT_KEY = /^~?[A-Za-z0-9_-]+$/;
function validateRepoSlug(slug) {
  const input = slug?.trim() ?? "";
  if (!input || !REPO_SLUG.test(input)) throw new Error('Repository slug is required (letters, digits, ".", "-", "_")');
  return input;
}
function validateProjectKey(key) {
  const input = key?.trim() ?? "";
  if (!input || !PROJECT_KEY.test(input)) throw new Error("Project key is required (e.g. PROJ or ~username)");
  return input;
}

// src/commands.ts
var PR_STATES = ["OPEN", "DECLINED", "MERGED", "ALL"];
function pageParams(limit, start) {
  return new URLSearchParams({ limit: String(Math.min(Math.max(limit, 1), 100)), start: String(Math.max(start, 0)) });
}
function repoPath(projectKey, repoSlug) {
  return `/projects/${encodeURIComponent(validateProjectKey(projectKey))}/repos/${encodeURIComponent(validateRepoSlug(repoSlug))}`;
}
function pullRequestPath(projectKey, repoSlug, prId) {
  const id = String(prId ?? "").trim();
  if (!/^\d+$/.test(id)) throw new Error("Pull request ID must be a positive integer");
  return `${repoPath(projectKey, repoSlug)}/pull-requests/${id}`;
}
function branchRef(branch, label) {
  const name = branch?.trim();
  if (!name) throw new Error(`${label} branch is required`);
  return name.startsWith("refs/") ? name : `refs/heads/${name}`;
}
function reviewerList(reviewers) {
  return reviewers.filter(Boolean).map((name) => ({ user: { name } }));
}
async function listRepositories(limit = 25, start = 0, projectKey) {
  if (projectKey) {
    return request("GET", `/projects/${encodeURIComponent(validateProjectKey(projectKey))}/repos?${pageParams(limit, start)}`);
  }
  return request("GET", `/repos?${pageParams(limit, start)}`);
}
async function listBranches(projectKey, repoSlug, limit = 25, start = 0, filter) {
  const params = pageParams(limit, start);
  if (filter) params.set("filterText", filter);
  return request("GET", `${repoPath(projectKey, repoSlug)}/branches?${params}`);
}
async function listPullRequests(projectKey, repoSlug, state = "OPEN", limit = 25, start = 0) {
  const normalized = state.toUpperCase();
  if (!PR_STATES.includes(normalized)) throw new Error(`--state must be one of ${PR_STATES.join(", ")}`);
  const params = pageParams(limit, start);
  params.set("state", normalized);
  return request("GET", `${repoPath(projectKey, repoSlug)}/pull-requests?${params}`);
}
async function getPullRequest(projectKey, repoSlug, prId) {
  return request("GET", pullRequestPath(projectKey, repoSlug, prId));
}
async function createPullRequest(input) {
  if (!input.title?.trim()) throw new Error("Pull request title is required");
  const repository = { slug: validateRepoSlug(input.repoSlug), project: { key: validateProjectKey(input.projectKey) } };
  return request("POST", `${repoPath(input.projectKey, input.repoSlug)}/pull-requests`, {
    title: input.title,
    description: input.description ?? "",
    fromRef: { id: branchRef(input.sourceBranch, "Source"), repository },
    toRef: { id: branchRef(input.targetBranch, "Target"), repository },
    ...input.reviewers?.length ? { reviewers: reviewerList(input.reviewers) } : {}
  });
}
async function updatePullRequest(projectKey, repoSlug, prId, updates) {
  if (updates.title === void 0 && updates.description === void 0 && updates.reviewers === void 0) {
    throw new Error("Provide at least one of --title, --description, or --reviewers");
  }
  const path = pullRequestPath(projectKey, repoSlug, prId);
  const current = await request("GET", path);
  const version = updates.version ?? current.version;
  return request("PUT", path, {
    version,
    title: updates.title ?? current.title,
    ...updates.description !== void 0 ? { description: updates.description } : current.description !== void 0 ? { description: current.description } : {},
    // PUT replaces the reviewer set, so omitting reviewers would remove them.
    reviewers: updates.reviewers !== void 0 ? reviewerList(updates.reviewers) : (current.reviewers ?? []).map((reviewer) => ({ user: { name: reviewer.user.name } }))
  });
}
async function addPullRequestComment(projectKey, repoSlug, prId, text) {
  if (!text?.trim()) throw new Error("Comment text is required");
  return request("POST", `${pullRequestPath(projectKey, repoSlug, prId)}/comments`, { text });
}
async function getPullRequestDiff(projectKey, repoSlug, prId) {
  return requestText(`${pullRequestPath(projectKey, repoSlug, prId)}.diff`);
}
async function getPullRequestActivities(projectKey, repoSlug, prId, limit = 25, start = 0) {
  return request("GET", `${pullRequestPath(projectKey, repoSlug, prId)}/activities?${pageParams(limit, start)}`);
}

// src/cli.ts
var USAGE = `Bitbucket Server / Data Center CLI

Usage:
  repo list [--project KEY] [--limit N] [--start N]
  branch list <project-key> <repo-slug> [--filter TEXT] [--limit N] [--start N]
  pr list <project-key> <repo-slug> [--state OPEN|DECLINED|MERGED|ALL] [--limit N] [--start N]
  pr get <project-key> <repo-slug> <pr-id>
  pr create <project-key> <repo-slug> --from BRANCH --to BRANCH --title TITLE [--description TEXT] [--reviewers USER1,USER2]
  pr update <project-key> <repo-slug> <pr-id> [--title TITLE] [--description TEXT] [--reviewers USER1,USER2] [--version N]
  pr comment <project-key> <repo-slug> <pr-id> --text TEXT
  pr diff <project-key> <repo-slug> <pr-id>
  pr activities <project-key> <repo-slug> <pr-id> [--limit N] [--start N]

Environment (root agent only):
  BITBUCKET_SERVER_API_BASE_URL  REST base including /rest/api/1.0
  BITBUCKET_SERVER_TOKEN         HTTP access token (Bearer)
`;
var VALUE_FLAGS = /* @__PURE__ */ new Set([
  "--project",
  "--filter",
  "--state",
  "--limit",
  "--start",
  "--from",
  "--to",
  "--title",
  "--description",
  "--reviewers",
  "--version",
  "--text"
]);
function parseArgs(args) {
  const positionals = [];
  const flags = /* @__PURE__ */ new Map();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    if (!VALUE_FLAGS.has(arg)) throw new Error(`Unknown option ${arg}`);
    const value = args[i + 1];
    if (value === void 0) throw new Error(`${arg} requires a value`);
    flags.set(arg, value);
    i++;
  }
  return { positionals, flags };
}
function count(flags, flag, fallback) {
  const value = flags.get(flag);
  if (value === void 0) return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${flag} must be a non-negative integer`);
  return Number(value);
}
function list(value) {
  return value === void 0 ? void 0 : value.split(",").map((item) => item.trim()).filter(Boolean);
}
function required(value, name) {
  if (!value) throw new Error(`${name} is required

${USAGE}`);
  return value;
}
async function handleCommand(args) {
  const { positionals, flags } = parseArgs(args);
  const [cmd, sub, project, repo, id] = positionals;
  const limit = count(flags, "--limit", 25);
  const start = count(flags, "--start", 0);
  if (cmd === "repo" && sub === "list") return listRepositories(limit, start, flags.get("--project"));
  if (cmd === "branch" && sub === "list") {
    return listBranches(required(project, "project-key"), required(repo, "repo-slug"), limit, start, flags.get("--filter"));
  }
  if (cmd === "pr") {
    const projectKey = required(project, "project-key");
    const repoSlug = required(repo, "repo-slug");
    switch (sub) {
      case "list":
        return listPullRequests(projectKey, repoSlug, flags.get("--state") ?? "OPEN", limit, start);
      case "get":
        return getPullRequest(projectKey, repoSlug, required(id, "pr-id"));
      case "create":
        return createPullRequest({
          projectKey,
          repoSlug,
          sourceBranch: required(flags.get("--from"), "--from"),
          targetBranch: required(flags.get("--to"), "--to"),
          title: required(flags.get("--title"), "--title"),
          description: flags.get("--description"),
          reviewers: list(flags.get("--reviewers"))
        });
      case "update":
        return updatePullRequest(projectKey, repoSlug, required(id, "pr-id"), {
          title: flags.get("--title"),
          description: flags.get("--description"),
          reviewers: list(flags.get("--reviewers")),
          version: flags.has("--version") ? count(flags, "--version", 0) : void 0
        });
      case "comment":
        return addPullRequestComment(projectKey, repoSlug, required(id, "pr-id"), required(flags.get("--text"), "--text"));
      case "diff":
        return { diff: await getPullRequestDiff(projectKey, repoSlug, required(id, "pr-id")) };
      case "activities":
        return getPullRequestActivities(projectKey, repoSlug, required(id, "pr-id"), limit, start);
    }
  }
  throw new Error(`Unknown command: ${[cmd, sub].filter(Boolean).join(" ")}

${USAGE}`);
}
async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === "help" || args[0] === "--help") {
    console.log(USAGE);
    return;
  }
  try {
    console.log(JSON.stringify(await handleCommand(args), null, 2));
  } catch (error) {
    console.error(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }, null, 2));
    process.exitCode = 1;
  }
}
if (!process.env.VITEST) void main();
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  handleCommand,
  parseArgs
});
