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
  HELP: () => HELP,
  runCommand: () => runCommand
});
module.exports = __toCommonJS(cli_exports);

// src/query.ts
var MAX_HOGQL_BYTES = 16 * 1024;
var DEFAULT_ROW_LIMIT = 50;
var MAX_ROW_LIMIT = 100;
function validateHogQL(query) {
  if (query === void 0 || query.trim() === "") throw new Error("--hogql is required");
  if (Buffer.byteLength(query, "utf8") > MAX_HOGQL_BYTES) throw new Error("--hogql must be at most 16 KiB");
  let statement = query.trim();
  if (statement.endsWith(";")) statement = statement.slice(0, -1).trimEnd();
  if (statement.includes(";")) throw new Error("--hogql must contain exactly one statement");
  if (!/^(SELECT|WITH)\b/i.test(statement)) throw new Error("--hogql must start with SELECT or WITH");
  if (/^WITH\b/i.test(statement) && /\b(INSERT|UPDATE|DELETE|MERGE)\b/i.test(statement)) {
    throw new Error("--hogql must not contain a data-modifying CTE");
  }
  return statement;
}
function parseRowLimit(value) {
  if (value === void 0) return DEFAULT_ROW_LIMIT;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > MAX_ROW_LIMIT) {
    throw new Error("--row-limit must be an integer from 1 to 100");
  }
  return Number(value);
}
function wrapHogQL(query, limit) {
  return `SELECT * FROM (${query}) AS felan_query LIMIT ${limit}`;
}

// src/client.ts
var POSTHOG_SUBDOMAINS = ["us", "us.i", "eu", "eu.i"];
var REQUEST_TIMEOUT_MS = 8e3;
var MAX_RESPONSE_BYTES = 128 * 1024;
var MAX_OUTPUT_BYTES = 128 * 1024;
var DEFAULT_LIST_LIMIT = 20;
var MAX_LIST_LIMIT = 100;
var MAX_LOG_RANGE_MS = 7 * 24 * 60 * 60 * 1e3;
var MAX_LOG_ENTRIES = 1e3;
var MAX_ERROR_EVENTS = 20;
var SENSITIVE_KEYS = /(?:token|secret|api.?key|authorization|credential|password|cookie|headers?)/iu;
var ERROR_INCLUDES = /* @__PURE__ */ new Set(["exception", "stacktrace", "code_variables", "environment", "release", "navigation", "correlation", "diagnostics"]);
var PostHogClientError = class extends Error {
  constructor(message, statusCode, retryAfter, providerError) {
    super(message);
    this.statusCode = statusCode;
    this.retryAfter = retryAfter;
    this.providerError = providerError;
    this.name = "PostHogClientError";
  }
  statusCode;
  retryAfter;
  providerError;
};
function credentials() {
  const token = process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN;
  if (!token) throw new Error("CUSTOMER_POSTHOG_ACCESS_TOKEN environment variable is required");
  const subdomain = process.env.CUSTOMER_POSTHOG_SUBDOMAIN?.trim();
  if (!POSTHOG_SUBDOMAINS.includes(subdomain)) {
    throw new Error("CUSTOMER_POSTHOG_SUBDOMAIN must be us, us.i, eu, or eu.i");
  }
  const projectId = process.env.CUSTOMER_POSTHOG_PROJECT_ID?.trim();
  if (!projectId) throw new Error("CUSTOMER_POSTHOG_PROJECT_ID environment variable is required");
  if (!/^\d+$/.test(projectId) || !Number.isSafeInteger(Number(projectId)) || Number(projectId) <= 0) {
    throw new Error("CUSTOMER_POSTHOG_PROJECT_ID must be a positive numeric project ID");
  }
  return { token, subdomain, projectId };
}
function baseUrl(subdomain) {
  if (!POSTHOG_SUBDOMAINS.includes(subdomain)) {
    throw new Error("Unsupported PostHog Cloud subdomain");
  }
  return `https://${subdomain}.posthog.com`;
}
function boundedText(value, option, maxBytes = 512) {
  if (value === void 0 || value.trim() === "") throw new Error(`${option} is required`);
  const text = value.trim();
  if (Buffer.byteLength(text, "utf8") > maxBytes || /[\u0000-\u001f\u007f]/u.test(text)) {
    throw new Error(`${option} is invalid or exceeds its size limit`);
  }
  return text;
}
function identifier(value, option) {
  if (!value || Buffer.byteLength(value, "utf8") > 512 || /[\u0000-\u001f\u007f]/u.test(value)) {
    throw new Error(`${option} is invalid or exceeds its size limit`);
  }
  return value;
}
function numeric(value, name, fallback, max) {
  if (value === void 0) return fallback;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 0 || Number(value) > max) {
    throw new Error(`${name} must be an integer from 0 to ${max}`);
  }
  if (name === "--limit" && Number(value) === 0) throw new Error(`${name} must be from 1 to ${max}`);
  return Number(value);
}
function parseListLimit(value) {
  return numeric(value, "--limit", DEFAULT_LIST_LIMIT, MAX_LIST_LIMIT);
}
function parseOffset(value) {
  return numeric(value, "--offset", 0, Number.MAX_SAFE_INTEGER);
}
function timestamp(value, now = Date.now()) {
  const relative = /^now(?:-(\d+)([mhd]))?$/.exec(value);
  if (relative) {
    const units = { m: 6e4, h: 36e5, d: 864e5 };
    return now - Number(relative[1] ?? 0) * (units[relative[2]] ?? 0);
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error("time values must be RFC3339 or now-relative timestamps");
  return parsed;
}
function parseTimeRange(startTime, endTime) {
  const now = Date.now();
  const start = startTime ?? "now-15m";
  const end = endTime ?? "now";
  const startMs = timestamp(start, now);
  const endMs = timestamp(end, now);
  if (endMs < startMs) throw new Error("end time must be after start time");
  if (endMs - startMs > MAX_LOG_RANGE_MS) throw new Error("time range must not exceed 7 days");
  return { start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString() };
}
async function responseText(response) {
  const declared = response.headers.get("content-length");
  if (declared !== null && /^\d+$/.test(declared) && Number(declared) > MAX_RESPONSE_BYTES) {
    throw new PostHogClientError("PostHog response exceeds 128 KiB");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      void reader.cancel().catch(() => {
      });
      throw new PostHogClientError("PostHog response exceeds 128 KiB");
    }
    chunks.push(value);
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(output);
}
async function request(path, body) {
  const { token, subdomain } = credentials();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl(subdomain)}${path}`, {
      ...body === void 0 ? {} : { method: "POST", body: JSON.stringify(body) },
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...body === void 0 ? {} : { "Content-Type": "application/json" }
      },
      signal: controller.signal
    });
    const text = await responseText(response);
    if (!response.ok) {
      const retryHeader = response.headers.get("retry-after");
      const parsedRetry = retryHeader && /^\d+$/.test(retryHeader) ? Number(retryHeader) : void 0;
      const retryAfter = parsedRetry === void 0 ? void 0 : Math.min(parsedRetry, 300);
      const providerError = {};
      try {
        const payload = JSON.parse(text);
        if (payload && typeof payload === "object" && !Array.isArray(payload)) {
          for (const key of ["code", "error_code", "detail", "error", "errorType"]) {
            const value = payload[key];
            if (typeof value === "string") {
              providerError[key] = value.replaceAll(token, "[redacted]").replace(/Bearer\s+\S+/giu, "Bearer [redacted]").replace(/[\u0000-\u001f\u007f]/gu, " ").slice(0, 512);
            }
          }
        }
      } catch {
      }
      throw new PostHogClientError(
        `PostHog request failed (HTTP ${response.status})${response.status === 429 && retryAfter !== void 0 ? `; retry after at most ${retryAfter} seconds` : ""}`,
        response.status,
        retryAfter,
        providerError
      );
    }
    if (response.status === 204 || text === "") return null;
    try {
      return JSON.parse(text);
    } catch {
      throw new PostHogClientError("PostHog returned invalid JSON");
    }
  } catch (error) {
    if (error instanceof PostHogClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw new PostHogClientError("PostHog request timed out after 8 seconds");
    throw new PostHogClientError("PostHog request failed");
  } finally {
    clearTimeout(timeout);
  }
}
function projectPath(path) {
  const { projectId } = credentials();
  return `/api/projects/${projectId}${path}`;
}
function boundedList(value, limit, offset, resource) {
  const record = value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
  const items = Array.isArray(value) ? value : Array.isArray(record.results) ? record.results : [];
  return { resource, items: items.slice(0, limit), limit, offset, truncated: items.length > limit || Boolean(record.next) };
}
async function queryHogQL(query, rowLimit) {
  const limit = parseRowLimit(rowLimit);
  const boundedQuery = wrapHogQL(query, limit);
  const result = await request(projectPath("/query/"), {
    query: { kind: "HogQLQuery", query: boundedQuery }
  });
  return { rowLimit: limit, result: boundRows(result, limit) };
}
function boundRows(value, limit) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
  const record = { ...value };
  for (const key of ["results", "rows", "matches"]) {
    if (Array.isArray(record[key])) record[key] = record[key].slice(0, limit);
  }
  if (Array.isArray(record.columns)) record.columns = record.columns.map((column) => Array.isArray(column) ? column.slice(0, limit) : column);
  return record;
}
async function queryLogs(service, startTime, endTime, limitValue, severity, search) {
  const serviceName = boundedText(service, "--service");
  const severityLevels = severity === void 0 ? void 0 : severity.split(",").map((level) => level.trim());
  if (severityLevels?.some((level) => !["trace", "debug", "info", "warn", "error", "fatal"].includes(level))) {
    throw new Error("--severity must contain comma-separated trace, debug, info, warn, error, or fatal");
  }
  const { start, end } = parseTimeRange(startTime, endTime);
  const limit = numeric(limitValue, "--limit", 100, MAX_LOG_ENTRIES);
  const value = await request(projectPath("/logs/query/"), {
    query: {
      serviceNames: [serviceName],
      dateRange: { date_from: start, date_to: end },
      limit,
      ...severityLevels ? { severityLevels: Array.from(new Set(severityLevels)) } : {},
      ...search === void 0 ? {} : { searchTerm: boundedText(search, "--search", 512) }
    }
  });
  return { start, end, limit, result: boundRows(value, limit) };
}
function errorDateRange(startTime, endTime) {
  if (startTime === void 0 && endTime === void 0) return void 0;
  const { start, end } = parseTimeRange(startTime, endTime);
  return { date_from: start, date_to: end };
}
async function listErrors(options) {
  const allowedStatuses = /* @__PURE__ */ new Set(["active", "resolved", "archived", "pending_release", "suppressed", "all"]);
  if (options.status && !allowedStatuses.has(options.status)) throw new Error("--status is invalid");
  const body = {
    limit: options.limit ?? DEFAULT_LIST_LIMIT,
    offset: options.offset ?? 0,
    orderBy: "occurrences",
    orderDirection: "DESC",
    filterTestAccounts: true
  };
  if (options.startTime || options.endTime) body.dateRange = errorDateRange(options.startTime, options.endTime);
  if (options.status) body.status = options.status;
  if (options.search) body.searchQuery = boundedText(options.search, "--search", 500);
  return boundRows(await request(projectPath("/error_tracking/query/issues/"), body), body.limit);
}
async function getError(id, startTime, endTime) {
  const body = { issueId: identifier(id, "--id") };
  const dateRange = errorDateRange(startTime, endTime);
  if (dateRange) body.dateRange = dateRange;
  return request(projectPath("/error_tracking/query/issue/"), body);
}
async function getErrorEvents(id, startTime, endTime, include, limitValue) {
  const body = {
    issueId: identifier(id, "--id"),
    limit: numeric(limitValue, "--limit", 10, MAX_ERROR_EVENTS),
    filterTestAccounts: true
  };
  const dateRange = errorDateRange(startTime, endTime);
  if (dateRange) body.dateRange = dateRange;
  if (include !== void 0) {
    const groups = include.split(",").map((part) => part.trim());
    if (groups.length === 0 || groups.length > ERROR_INCLUDES.size || groups.some((group) => !ERROR_INCLUDES.has(group))) {
      throw new Error("--include contains an unsupported context group");
    }
    body.include = Array.from(new Set(groups));
  }
  return boundRows(await request(projectPath("/error_tracking/query/issue_events/"), body), body.limit);
}
async function listResource(resource, limit, offset) {
  const path = resource === "dashboards" ? "/dashboards/" : resource === "insights" ? "/insights/" : "/logs/alerts/";
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const result = await request(projectPath(`${path}?${params.toString()}`));
  return boundedList(result, limit, offset, resource);
}
async function getResource(resource, id) {
  const opaqueId = identifier(id, "--id");
  const path = resource === "dashboards" ? "/dashboards/" : resource === "insights" ? "/insights/" : "/logs/alerts/";
  return request(projectPath(`${path}${encodeURIComponent(opaqueId)}/`));
}
function sanitize(value, secrets, depth = 0) {
  if (depth > 12) return "[truncated]";
  if (typeof value === "string") return secrets.reduce((text, secret) => secret ? text.replaceAll(secret, "[redacted]") : text, value);
  if (Array.isArray(value)) return value.map((entry) => sanitize(entry, secrets, depth + 1));
  if (value && typeof value === "object") {
    const record = value;
    const sensitiveColumns = new Set(
      Array.isArray(record.columns) ? record.columns.flatMap((column, index) => typeof column === "string" && SENSITIVE_KEYS.test(column) ? [index] : []) : []
    );
    const output = {};
    for (const [key, child] of Object.entries(record)) {
      if (SENSITIVE_KEYS.test(key)) continue;
      if (sensitiveColumns.size > 0 && ["results", "rows", "matches"].includes(key) && Array.isArray(child)) {
        output[key] = child.map((row) => Array.isArray(row) ? row.map((cell, index) => sensitiveColumns.has(index) ? "[redacted]" : sanitize(cell, secrets, depth + 2)) : sanitize(row, secrets, depth + 1));
      } else {
        output[key] = sanitize(child, secrets, depth + 1);
      }
    }
    return output;
  }
  return value;
}
function formatOutput(value) {
  const token = process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN;
  const output = JSON.stringify(sanitize(value, token ? [token] : []), null, 2);
  if (Buffer.byteLength(output, "utf8") > MAX_OUTPUT_BYTES) return `${JSON.stringify({ error: "PostHog response exceeded 128 KiB output limit" })}
`;
  return `${output}
`;
}
function sanitizeError(error, operation) {
  const statusCode = error instanceof PostHogClientError ? error.statusCode : void 0;
  const retryAfter = error instanceof PostHogClientError ? error.retryAfter : void 0;
  const safeOperation = ["query", "logs", "errors", "dashboards", "insights"].includes(operation) ? operation : "command";
  return {
    error: `PostHog ${safeOperation} failed`,
    ...statusCode ? { statusCode } : {},
    ...statusCode === 429 && retryAfter !== void 0 ? { retryAfterSeconds: retryAfter } : {},
    ...error instanceof PostHogClientError && error.providerError && Object.keys(error.providerError).length > 0 ? { providerError: error.providerError } : {}
  };
}

// src/cli.ts
var HELP = `posthog-cli \u2014 bounded read-only customer PostHog CLI

Usage:
  posthog-cli query --hogql <query> [--row-limit N]
  posthog-cli logs query --service <name> [--severity <levels>] [--search <text>] [--start-time <time>] [--end-time <time>] [--limit N]
  posthog-cli logs alerts list [--limit N] [--offset N]
  posthog-cli logs alerts get --id <id>
  posthog-cli errors list [--start-time <time>] [--end-time <time>] [--status <status>] [--search <text>] [--limit N] [--offset N]
  posthog-cli errors get --id <id> [--start-time <time>] [--end-time <time>]
  posthog-cli errors events --id <id> [--start-time <time>] [--end-time <time>] [--include <groups>] [--limit N]
  posthog-cli dashboards list|get ...
  posthog-cli insights list|get ...

Environment:
  CUSTOMER_POSTHOG_ACCESS_TOKEN  Customer OAuth access token
  CUSTOMER_POSTHOG_SUBDOMAIN     us, us.i, eu, or eu.i
  CUSTOMER_POSTHOG_PROJECT_ID    Selected numeric PostHog project ID

HogQL allows one SELECT or WITH statement; its wrapped result is limited to 100 rows.
Logs cover at most seven days and 1,000 entries; REST lists return at most 100 items.
Logs require one service; severity accepts comma-separated trace,debug,info,warn,error,fatal.
Requests time out after eight seconds. Provider responses and CLI output are limited to 128 KiB.
Only fixed read operations are available; there is no generic request, mutation, ingest, or export command.`;
function parseOptions(args) {
  const positional = [];
  const options = /* @__PURE__ */ Object.create(null);
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (!value.startsWith("--")) {
      positional.push(value);
      continue;
    }
    const equals = value.indexOf("=");
    const key = value.slice(2, equals < 0 ? void 0 : equals);
    if (!key || Object.prototype.hasOwnProperty.call(options, key)) throw new Error(`Duplicate or invalid option: ${value}`);
    if (equals >= 0) {
      options[key] = value.slice(equals + 1);
      continue;
    }
    const optionValue = args[index + 1];
    if (optionValue === void 0 || optionValue.startsWith("--")) throw new Error(`--${key} requires a value`);
    options[key] = optionValue;
    index += 1;
  }
  return { positional, options };
}
function allow(options, names) {
  for (const key of Object.keys(options)) if (!names.includes(key)) throw new Error(`Unknown option: --${key}`);
}
function requiredId(options) {
  if (!options.id) throw new Error("--id is required");
  return options.id;
}
async function runCommand(args) {
  const { positional, options } = parseOptions(args);
  if (positional.length === 1 && positional[0] === "query") {
    allow(options, ["hogql", "row-limit"]);
    const query = validateHogQL(options.hogql);
    parseRowLimit(options["row-limit"]);
    return queryHogQL(query, options["row-limit"]);
  }
  if (positional[0] === "logs" && positional[1] === "query" && positional.length === 2) {
    allow(options, ["service", "severity", "search", "start-time", "end-time", "limit"]);
    return queryLogs(options.service ?? "", options["start-time"], options["end-time"], options.limit, options.severity, options.search);
  }
  if (positional[0] === "logs" && positional[1] === "alerts" && positional.length === 3) {
    const operation = positional[2];
    if (operation === "list") {
      allow(options, ["limit", "offset"]);
      return listResource("alerts", parseListLimit(options.limit), parseOffset(options.offset));
    }
    if (operation === "get") {
      allow(options, ["id"]);
      return getResource("alerts", requiredId(options));
    }
    throw new Error("Unknown logs alerts operation");
  }
  if (positional[0] === "errors" && positional.length === 2) {
    const operation = positional[1];
    if (operation === "list") {
      allow(options, ["start-time", "end-time", "status", "search", "limit", "offset"]);
      return listErrors({
        startTime: options["start-time"],
        endTime: options["end-time"],
        status: options.status,
        search: options.search,
        limit: parseListLimit(options.limit),
        offset: parseOffset(options.offset)
      });
    }
    if (operation === "get") {
      allow(options, ["id", "start-time", "end-time"]);
      return getError(requiredId(options), options["start-time"], options["end-time"]);
    }
    if (operation === "events") {
      allow(options, ["id", "start-time", "end-time", "include", "limit"]);
      return getErrorEvents(requiredId(options), options["start-time"], options["end-time"], options.include, options.limit);
    }
    throw new Error("Unknown errors operation");
  }
  if (["dashboards", "insights"].includes(positional[0]) && positional.length === 2) {
    const resource = positional[0];
    if (positional[1] === "list") {
      allow(options, ["limit", "offset"]);
      return listResource(resource, parseListLimit(options.limit), parseOffset(options.offset));
    }
    if (positional[1] === "get") {
      allow(options, ["id"]);
      return getResource(resource, requiredId(options));
    }
    throw new Error(`Unknown ${resource} operation`);
  }
  throw new Error("Unknown command. Use --help for usage.");
}
async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    process.stdout.write(`${HELP}
`);
    return;
  }
  try {
    process.stdout.write(formatOutput(await runCommand(args)));
  } catch (error) {
    process.stderr.write(`${JSON.stringify(sanitizeError(error, args[0] ?? "command"))}
`);
    process.exitCode = 1;
  }
}
if (process.env.NODE_ENV !== "test") void main();
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  HELP,
  runCommand
});
