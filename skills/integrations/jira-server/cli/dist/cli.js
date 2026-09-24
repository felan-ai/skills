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
var import_fs = require("fs");
var import_path = require("path");

// src/client.ts
var MAX_RETRIES = 3;
var BASE_DELAY_MS = 1e3;
function getConfig(env = process.env) {
  const rawBaseUrl = env.JIRA_BASE_URL?.trim();
  if (!rawBaseUrl) {
    throw new Error("JIRA_BASE_URL environment variable is required. Configure the Jira Server integration for this team.");
  }
  let parsed;
  try {
    parsed = new URL(rawBaseUrl);
  } catch {
    throw new Error("JIRA_BASE_URL must be an absolute http(s) URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("JIRA_BASE_URL must be an absolute http(s) URL");
  }
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const authType = resolveAuthType(env);
  if (authType === "pat") {
    const pat = env.JIRA_PAT;
    if (!pat) throw new Error('JIRA_PAT environment variable is required when JIRA_AUTH_TYPE is "pat"');
    return { baseUrl, authorization: `Bearer ${pat}` };
  }
  const username = env.JIRA_USERNAME;
  const password = env.JIRA_PASSWORD;
  if (!username || !password) {
    throw new Error('JIRA_USERNAME and JIRA_PASSWORD environment variables are required when JIRA_AUTH_TYPE is "basic"');
  }
  return { baseUrl, authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}` };
}
function resolveAuthType(env) {
  const configured = env.JIRA_AUTH_TYPE?.trim().toLowerCase();
  if (configured === "pat" || configured === "basic") return configured;
  if (configured) throw new Error('JIRA_AUTH_TYPE must be "pat" or "basic"');
  return env.JIRA_PAT ? "pat" : "basic";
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
  return new Promise((resolve2) => setTimeout(resolve2, ms));
}
async function parseErrorBody(response) {
  try {
    const body = await response.json();
    const messages = [...body.errorMessages ?? []];
    for (const [field, msg] of Object.entries(body.errors ?? {})) messages.push(`${field}: ${msg}`);
    if (body.message) messages.push(body.message);
    if (messages.length > 0) return messages.join("; ");
  } catch {
  }
  return `HTTP ${response.status}`;
}
async function send(path, init) {
  const config = getConfig();
  const headers = {
    Authorization: config.authorization,
    Accept: init.accept ?? "application/json",
    // Required by Jira for state-changing requests that are not from a browser form.
    "X-Atlassian-Token": "no-check"
  };
  if (init.body !== void 0) headers["Content-Type"] = "application/json";
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let response;
    try {
      response = await fetch(`${config.baseUrl}${path}`, {
        method: init.method,
        headers,
        body: init.body !== void 0 ? JSON.stringify(init.body) : void 0
      });
    } catch (error) {
      const reason = error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error);
      throw new Error(`Jira Server is unreachable at JIRA_BASE_URL (${reason})`);
    }
    if (response.ok) return response;
    if (response.status === 429 && attempt < MAX_RETRIES) {
      await delay(getBackoffDelay(attempt, response.headers.get("Retry-After")));
      continue;
    }
    throw new Error(`Jira API error ${response.status}: ${await parseErrorBody(response)}`);
  }
  throw new Error("Jira API: max retries exceeded");
}
async function request(method, path, body) {
  const response = await send(path, { method, body });
  if (response.status === 204) return {};
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}
async function download(path) {
  const response = await send(path, { method: "GET", accept: "*/*" });
  return Buffer.from(await response.arrayBuffer());
}
var ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d+$/;
function parseIssueKey(value) {
  const input = value?.trim() ?? "";
  if (ISSUE_KEY.test(input.toUpperCase())) return input.toUpperCase();
  const browse = /\/browse\/([A-Za-z][A-Za-z0-9_]*-\d+)(?:[/?#]|$)/.exec(input);
  if (browse) return browse[1].toUpperCase();
  const selected = /[?&]selectedIssue=([A-Za-z][A-Za-z0-9_]*-\d+)(?:[&#]|$)/.exec(input);
  if (selected) return selected[1].toUpperCase();
  throw new Error("Issue key is required (e.g., PROJ-123 or https://jira.example.com/browse/PROJ-123)");
}

// src/commands.ts
async function searchIssues(jql, fields, maxResults = 20, startAt = 0) {
  const params = new URLSearchParams({ jql, startAt: String(startAt), maxResults: String(Math.min(maxResults, 100)) });
  if (fields) params.append("fields", fields);
  const result = await request("GET", `/rest/api/2/search?${params}`);
  return result;
}
async function getIssue(issueKeyOrUrl, fields) {
  const key = parseIssueKey(issueKeyOrUrl);
  const params = new URLSearchParams();
  if (fields) params.append("fields", fields);
  const queryStr = params.toString();
  const path = `/rest/api/2/issue/${encodeURIComponent(key)}${queryStr ? "?" + queryStr : ""}`;
  const issue = await request("GET", path);
  return issue;
}
async function createIssue(fields) {
  const result = await request("POST", "/rest/api/2/issue", { fields });
  return result;
}
async function updateIssue(issueKeyOrUrl, fields) {
  const key = parseIssueKey(issueKeyOrUrl);
  await request("PUT", `/rest/api/2/issue/${encodeURIComponent(key)}`, { fields });
}
async function addComment(issueKeyOrUrl, body) {
  const key = parseIssueKey(issueKeyOrUrl);
  if (!body || typeof body !== "string") throw new Error("Comment body is required");
  const result = await request(
    "POST",
    `/rest/api/2/issue/${encodeURIComponent(key)}/comment`,
    { body }
  );
  return result;
}
async function getTransitions(issueKeyOrUrl) {
  const key = parseIssueKey(issueKeyOrUrl);
  const result = await request(
    "GET",
    `/rest/api/2/issue/${encodeURIComponent(key)}/transitions`
  );
  return result;
}
async function transitionIssue(issueKeyOrUrl, transitionIdOrName, fields) {
  const key = parseIssueKey(issueKeyOrUrl);
  if (!transitionIdOrName) throw new Error("Transition ID or name is required");
  const transitions = await getTransitions(key);
  let transitionId = transitionIdOrName;
  if (!/^\d+$/.test(transitionIdOrName)) {
    const match = transitions.transitions.find((t) => t.name.toLowerCase() === transitionIdOrName.toLowerCase());
    if (!match) {
      throw new Error(`Transition "${transitionIdOrName}" not found. Available: ${transitions.transitions.map((t) => t.name).join(", ")}`);
    }
    transitionId = match.id;
  }
  await request("POST", `/rest/api/2/issue/${encodeURIComponent(key)}/transitions`, {
    transition: { id: transitionId },
    ...fields ? { fields } : {}
  });
}
async function listProjects() {
  const result = await request("GET", "/rest/api/2/project");
  return result;
}
async function listFields() {
  const result = await request("GET", "/rest/api/2/field");
  return result;
}
async function listVersions(projectKey) {
  if (!projectKey) throw new Error("Project key is required");
  const result = await request("GET", `/rest/api/2/project/${encodeURIComponent(projectKey)}/versions`);
  return result;
}
async function downloadAttachment(urlOrPath) {
  return download(attachmentPath(urlOrPath));
}
function attachmentPath(urlOrPath) {
  const input = urlOrPath?.trim();
  if (!input) throw new Error("Attachment path is required");
  const rawPath = /^https?:\/\//i.test(input) ? new URL(input).pathname : input.split(/[?#]/)[0];
  if (rawPath.split("/").some((segment) => segment === ".." || segment === "." || /%2e/i.test(segment))) {
    throw new Error("Attachment path must not contain dot segments");
  }
  const match = /\/(?:secure\/attachment|rest\/api\/2\/attachment)\/.+$/.exec(rawPath);
  if (!match) {
    throw new Error("Attachment path must be a Jira attachment URL (/secure/attachment/... or /rest/api/2/attachment/...)");
  }
  return match[0];
}

// src/cli.ts
var USAGE = `Jira Server / Data Center CLI

Usage:
  issue search <jql> [--fields FIELDS] [--max-results N] [--start-at N]
  issue get <key-or-url> [--fields FIELDS]
  issue create <project-key> <issue-type> <summary> [<description>] [--fields JSON]
  issue update <key-or-url> --fields JSON
  issue comment add <key-or-url> <body>
  issue transitions <key-or-url>
  issue transition <key-or-url> <transition-id-or-name> [--fields JSON]
  project list
  field list
  version list <project-key>
  attachment download <attachment-content-url-or-path> <output-file>

Environment:
  JIRA_BASE_URL   Jira address reachable from this workspace (may be a private endpoint)
  JIRA_AUTH_TYPE  "pat" or "basic"; defaults to "pat" when JIRA_PAT is set
  JIRA_PAT        Personal access token for "pat"
  JIRA_USERNAME, JIRA_PASSWORD  Credentials for "basic"
`;
var VALUE_FLAGS = /* @__PURE__ */ new Set(["--fields", "--max-results", "--start-at"]);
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
function required(value, name) {
  if (!value?.trim()) throw new Error(`${name} is required

${USAGE}`);
  return value;
}
function count(flags, flag, fallback) {
  const value = flags.get(flag);
  if (value === void 0) return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${flag} must be a non-negative integer`);
  return Number(value);
}
function fieldsObject(flags) {
  const raw = flags.get("--fields");
  if (raw === void 0) return void 0;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("--fields must be a JSON object");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("--fields must be a JSON object");
  return parsed;
}
async function handleCommand(args) {
  const { positionals, flags } = parseArgs(args);
  const [cmd, sub, ...rest] = positionals;
  if (cmd === "issue") {
    switch (sub) {
      case "search":
        return searchIssues(
          required(rest[0], "jql"),
          flags.get("--fields"),
          count(flags, "--max-results", 20),
          count(flags, "--start-at", 0)
        );
      case "get":
        return getIssue(required(rest[0], "key-or-url"), flags.get("--fields"));
      case "create":
        return createIssue({
          project: { key: required(rest[0], "project-key") },
          issuetype: { name: required(rest[1], "issue-type") },
          summary: required(rest[2], "summary"),
          ...rest[3] !== void 0 ? { description: rest[3] } : {},
          ...fieldsObject(flags)
        });
      case "update": {
        const fields = fieldsObject(flags);
        if (!fields) throw new Error("--fields JSON is required");
        await updateIssue(required(rest[0], "key-or-url"), fields);
        return { status: "updated" };
      }
      case "comment":
        if (rest[0] !== "add") break;
        return addComment(required(rest[1], "key-or-url"), required(rest[2], "body"));
      case "transitions":
        return getTransitions(required(rest[0], "key-or-url"));
      case "transition":
        await transitionIssue(required(rest[0], "key-or-url"), required(rest[1], "transition"), fieldsObject(flags));
        return { status: "transitioned" };
    }
  }
  if (cmd === "project" && sub === "list") return listProjects();
  if (cmd === "field" && sub === "list") return listFields();
  if (cmd === "version" && sub === "list") return listVersions(required(rest[0], "project-key"));
  if (cmd === "attachment" && sub === "download") {
    const outputFile = required(rest[1], "output-file");
    const buffer = await downloadAttachment(required(rest[0], "attachment"));
    (0, import_fs.writeFileSync)((0, import_path.resolve)(outputFile), buffer);
    return { status: "downloaded", file: outputFile, bytes: buffer.length };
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
