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

// src/client.ts
var AXIOM_CONTROL_PLANE_URL = "https://api.axiom.co";
var AXIOM_EDGE_SUBDOMAINS = [
  "us-east-1.aws.edge",
  "eu-central-1.aws.edge"
];
var DEFAULT_LIST_LIMIT = 20;
var MAX_LIST_LIMIT = 100;
var DEFAULT_QUERY_START = "now-15m";
var DEFAULT_QUERY_END = "now";
var MAX_QUERY_RANGE_MS = 7 * 24 * 60 * 60 * 1e3;
var DEFAULT_QUERY_RESULT_LIMIT = 100;
var MAX_QUERY_RESULT_LIMIT = 1e3;
var MAX_APL_BYTES = 16 * 1024;
var REQUEST_TIMEOUT_MS = 8e3;
var MAX_RESPONSE_BYTES = 128 * 1024;
var MAX_OUTPUT_BYTES = 128 * 1024;
var RESOURCE_PATHS = {
  dashboards: "/v2/dashboards",
  monitors: "/v2/monitors",
  "saved-queries": "/v2/apl-starred-queries",
  views: "/v2/views",
  notifiers: "/v2/notifiers"
};
var PAGINATED_RESOURCES = /* @__PURE__ */ new Set(["dashboards", "saved-queries"]);
var AxiomClientError = class extends Error {
  statusCode;
  constructor(message, statusCode) {
    super(message);
    this.name = "AxiomClientError";
    this.statusCode = statusCode;
  }
};
function getCredentials() {
  const token = process.env.CUSTOMER_AXIOM_API_TOKEN;
  if (!token) throw new Error("CUSTOMER_AXIOM_API_TOKEN environment variable is required");
  const edgeSubdomain = process.env.CUSTOMER_AXIOM_EDGE_SUBDOMAIN?.trim();
  if (!edgeSubdomain) {
    throw new Error("CUSTOMER_AXIOM_EDGE_SUBDOMAIN environment variable is required");
  }
  if (!isAllowedEdgeSubdomain(edgeSubdomain)) {
    throw new Error("CUSTOMER_AXIOM_EDGE_SUBDOMAIN must be a supported regional edge subdomain");
  }
  return { token, edgeSubdomain };
}
function isAllowedEdgeSubdomain(value) {
  return AXIOM_EDGE_SUBDOMAINS.includes(value);
}
function edgeBaseUrl(subdomain) {
  if (!isAllowedEdgeSubdomain(subdomain)) {
    throw new Error("CUSTOMER_AXIOM_EDGE_SUBDOMAIN must be a supported regional edge subdomain");
  }
  return `https://${subdomain}.axiom.co`;
}
async function readResponse(response) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength !== null && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_RESPONSE_BYTES) {
    throw new AxiomClientError("Axiom response exceeds 128 KiB");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_RESPONSE_BYTES) {
      void reader.cancel().catch(() => {
      });
      throw new AxiomClientError("Axiom response exceeds 128 KiB");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}
async function requestJson(url, token, init = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...init.headers ?? {}
      },
      signal: controller.signal
    });
    const body = await readResponse(response);
    if (!response.ok) {
      throw new AxiomClientError(`Axiom API request failed (HTTP ${response.status})`, response.status);
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new AxiomClientError("Axiom returned invalid JSON");
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new AxiomClientError("Axiom request timed out after 8 seconds");
    }
    if (error instanceof AxiomClientError) throw error;
    throw new AxiomClientError("Axiom request failed");
  } finally {
    clearTimeout(timeout);
  }
}
function listItems(value) {
  if (Array.isArray(value)) return value;
  if (value !== null && typeof value === "object") {
    const record = value;
    for (const key of ["data", "items", "datasets", "dashboards", "monitors", "queries", "views", "notifiers"]) {
      if (Array.isArray(record[key])) return record[key];
    }
  }
  throw new AxiomClientError("Axiom returned an invalid list response");
}
function boundedItems(value, limit, offset) {
  const page = value.slice(offset, offset + limit);
  return { items: page, truncated: value.length > offset + limit };
}
function parseListLimit(value) {
  if (value === void 0) return DEFAULT_LIST_LIMIT;
  if (!/^\d+$/.test(value)) throw new Error(`--limit must be an integer from 1 to ${MAX_LIST_LIMIT}`);
  const limit = Number(value);
  if (limit < 1 || limit > MAX_LIST_LIMIT) throw new Error(`--limit must be an integer from 1 to ${MAX_LIST_LIMIT}`);
  return limit;
}
function parseOffset(value) {
  if (value === void 0) return 0;
  if (!/^\d+$/.test(value)) throw new Error("--offset must be a non-negative integer");
  const offset = Number(value);
  if (!Number.isSafeInteger(offset)) throw new Error("--offset must be a non-negative integer");
  return offset;
}
function parseQueryResultLimit(value) {
  if (value === void 0) return DEFAULT_QUERY_RESULT_LIMIT;
  if (!/^\d+$/.test(value)) throw new Error(`--result-limit must be an integer from 1 to ${MAX_QUERY_RESULT_LIMIT}`);
  const limit = Number(value);
  if (limit < 1 || limit > MAX_QUERY_RESULT_LIMIT) {
    throw new Error(`--result-limit must be an integer from 1 to ${MAX_QUERY_RESULT_LIMIT}`);
  }
  return limit;
}
function parseTimestamp(value, now) {
  const relative = /^now(?:-(\d+)([mhdw]))?$/.exec(value);
  if (relative) {
    const amount = Number(relative[1] ?? 0);
    const multiplier = relative[2] === "w" ? 7 * 24 * 60 * 60 * 1e3 : relative[2] === "d" ? 24 * 60 * 60 * 1e3 : relative[2] === "h" ? 60 * 60 * 1e3 : 60 * 1e3;
    return now - amount * multiplier;
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error("query time values must be RFC3339 or now-relative timestamps");
  return parsed;
}
function parseQueryTimeRange(startTime = DEFAULT_QUERY_START, endTime = DEFAULT_QUERY_END) {
  const start = startTime.trim();
  const end = endTime.trim();
  if (!start || !end) throw new Error("query time values must be RFC3339 or now-relative timestamps");
  const now = Date.now();
  const startMs = parseTimestamp(start, now);
  const endMs = parseTimestamp(end, now);
  const range = endMs - startMs;
  if (range < 0) throw new Error("query end time must be after the start time");
  if (range > MAX_QUERY_RANGE_MS) throw new Error("query time range must not exceed 7 days");
  return { startTime: start, endTime: end };
}
function validateText(value, option, maxBytes) {
  if (value === void 0 || value.trim() === "") throw new Error(`${option} is required`);
  const text = value.trim();
  if (text.includes("\0") || Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new Error(`${option} is invalid or exceeds its size limit`);
  }
  return text;
}
function resourceUrl(resource, id) {
  const path = RESOURCE_PATHS[resource];
  if (!id) return `${AXIOM_CONTROL_PLANE_URL}${path}`;
  if (resource === "dashboards") {
    return `${AXIOM_CONTROL_PLANE_URL}${path}/uid/${encodeURIComponent(id)}`;
  }
  return `${AXIOM_CONTROL_PLANE_URL}${path}/${encodeURIComponent(id)}`;
}
async function listDatasets(limit, offset) {
  const { token } = getCredentials();
  const body = await requestJson(`${AXIOM_CONTROL_PLANE_URL}/v2/datasets`, token);
  const result = boundedItems(listItems(body), limit, offset);
  return { resource: "datasets", ...result, limit, offset };
}
async function listResource(resource, limit, offset) {
  const { token } = getCredentials();
  const url = PAGINATED_RESOURCES.has(resource) ? `${resourceUrl(resource)}?limit=${limit}&offset=${offset}` : resourceUrl(resource);
  const body = await requestJson(url, token);
  const result = boundedItems(listItems(body), limit, PAGINATED_RESOURCES.has(resource) ? 0 : offset);
  return { resource, ...result, limit, offset };
}
async function getResource(resource, id) {
  const { token } = getCredentials();
  return {
    resource,
    id,
    result: await requestJson(resourceUrl(resource, id), token)
  };
}
function boundedQueryResult(value, limit) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { result: value, truncated: false };
  }
  const result = { ...value };
  let truncated = false;
  for (const key of ["matches", "rows", "results"]) {
    const entries = result[key];
    if (Array.isArray(entries) && entries.length > limit) {
      result[key] = entries.slice(0, limit);
      truncated = true;
    }
  }
  if (Array.isArray(result.tables)) {
    let remaining = limit;
    result.tables = result.tables.map((entry) => {
      if (entry === null || typeof entry !== "object" || Array.isArray(entry)) return entry;
      const table = { ...entry };
      if (!Array.isArray(table.columns)) return table;
      const rowCount = table.columns.reduce((maximum, column) => Array.isArray(column) ? Math.max(maximum, column.length) : maximum, 0);
      const tableLimit = Math.min(remaining, rowCount);
      if (rowCount > tableLimit) truncated = true;
      table.columns = table.columns.map((column) => Array.isArray(column) ? column.slice(0, tableLimit) : column);
      remaining -= tableLimit;
      return table;
    });
  }
  return { result, truncated };
}
async function runQuery(dataset, apl, startTime, endTime, resultLimit) {
  const datasetName = validateText(dataset, "--dataset", 256);
  if (/\r|\n/.test(datasetName)) throw new Error("--dataset is invalid");
  const aplQuery = validateText(apl, "--apl", MAX_APL_BYTES);
  const datasetSource = `['${datasetName.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}']`;
  const trimmedApl = aplQuery.trimStart();
  const nextCharacter = trimmedApl.slice(datasetSource.length, datasetSource.length + 1);
  if (!trimmedApl.startsWith(datasetSource) || nextCharacter && !/[\s|]/.test(nextCharacter)) {
    throw new Error("--apl must start with the selected --dataset");
  }
  const timeRange = parseQueryTimeRange(startTime, endTime);
  const limit = parseQueryResultLimit(resultLimit);
  const { token, edgeSubdomain } = getCredentials();
  const body = await requestJson(
    `${edgeBaseUrl(edgeSubdomain)}/v1/query/_apl?format=tabular`,
    token,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apl: aplQuery,
        startTime: timeRange.startTime,
        endTime: timeRange.endTime,
        defaultLimit: limit
      })
    }
  );
  const bodyRecord = body !== null && typeof body === "object" && !Array.isArray(body) ? body : {};
  const datasetNames = Array.isArray(bodyRecord.datasetNames) ? bodyRecord.datasetNames.filter((name) => typeof name === "string") : [];
  if (datasetNames.length === 0 || datasetNames.some((name) => name !== datasetName)) {
    throw new AxiomClientError("Axiom query dataset did not match --dataset");
  }
  const bounded = boundedQueryResult(body, limit);
  return {
    dataset: datasetName,
    startTime: timeRange.startTime,
    endTime: timeRange.endTime,
    resultLimit: limit,
    truncated: bounded.truncated,
    result: bounded.result
  };
}
function isSensitiveKey(key) {
  const normalized = key.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return [
    "token",
    "tokens",
    "secret",
    "secrets",
    "apikey",
    "authorization",
    "authorizationheader",
    "credential",
    "credentials",
    "secretheader",
    "secretheaders",
    "headers",
    "password",
    "cookie",
    "cookies",
    "raw"
  ].includes(normalized);
}
function redactSecrets(value, secrets) {
  return secrets.reduce(
    (redacted, secret) => secret.length > 0 ? redacted.replaceAll(secret, "[redacted]") : redacted,
    value
  );
}
function sanitize(value, depth = 0, secrets = []) {
  if (depth > 8) return "[truncated]";
  if (value === null || typeof value !== "object") {
    if (typeof value !== "string") return value;
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) return value.slice(0, MAX_QUERY_RESULT_LIMIT).map((entry) => sanitize(entry, depth + 1, secrets));
  const output = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isSensitiveKey(key)) output[key] = sanitize(entry, depth + 1, secrets);
  }
  return output;
}
function formatOutput(value) {
  const token = process.env.CUSTOMER_AXIOM_API_TOKEN;
  const output = JSON.stringify(sanitize(value, 0, token ? [token] : []), null, 2);
  if (Buffer.byteLength(output, "utf8") > MAX_OUTPUT_BYTES) {
    return `${JSON.stringify({ error: "Axiom response exceeded the output limit" })}
`;
  }
  return `${output}
`;
}
function sanitizeError(error, operation) {
  const statusCode = error instanceof AxiomClientError ? error.statusCode : void 0;
  const safeOperation = operation === "datasets" || operation === "query" || Object.keys(RESOURCE_PATHS).includes(operation) ? operation : "command";
  return {
    error: `Axiom ${safeOperation} failed`,
    ...statusCode ? { statusCode } : {}
  };
}

// src/cli.ts
var HELP = `
axiom-cli \u2014 bounded read-only customer Axiom CLI

Usage:
  axiom-cli datasets list [--limit N] [--offset N]
  axiom-cli query --dataset <name> --apl <query> [--start-time <time>] [--end-time <time>] [--result-limit N]
  axiom-cli <resource> list [--limit N] [--offset N]
  axiom-cli <resource> get --id <id-or-view-name>

Resources:
  dashboards list / dashboards get       List and inspect dashboards
  monitors list / monitors get          List and inspect monitors
  saved-queries list / get              List and inspect saved APL queries
  views list / views get                List views and inspect one by its returned name
  notifiers list / notifiers get        List and inspect notifiers

Environment:
  CUSTOMER_AXIOM_API_TOKEN       Customer Axiom API token (required)
  CUSTOMER_AXIOM_EDGE_SUBDOMAIN  Approved regional edge subdomain (required)

Bounds:
  Lists return at most 100 items; queries use at most a 7-day range, 16 KiB APL, and 1,000 results.
  The CLI has no arbitrary URL, method, path, header, ingest, or mutation operation.
`.trim();
function parseArgs(args) {
  const positional = [];
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (!name || Object.prototype.hasOwnProperty.call(options, name)) {
      throw new Error(`Duplicate or invalid option: ${arg}`);
    }
    const value = args[index + 1];
    if (value === void 0 || value.startsWith("--")) {
      throw new Error(`--${name} requires a value`);
    }
    options[name] = value;
    index += 1;
  }
  return { positional, options };
}
function assertOptions(options, allowed) {
  const allowedSet = new Set(allowed);
  for (const name of Object.keys(options)) {
    if (!allowedSet.has(name)) throw new Error(`Unknown option: --${name}`);
  }
}
function requireId(options) {
  const id = options.id?.trim();
  if (!id) throw new Error("--id is required");
  if (id.length > 256 || /[\u0000\r\n]/.test(id)) throw new Error("--id is invalid");
  return id;
}
function isResource(value) {
  return ["dashboards", "monitors", "saved-queries", "views", "notifiers"].includes(value);
}
async function runCommand(args) {
  const { positional, options } = parseArgs(args);
  if (positional[0] === "query") {
    if (positional.length !== 1) throw new Error("query does not accept positional arguments");
    assertOptions(options, ["dataset", "apl", "start-time", "end-time", "result-limit"]);
    return runQuery(
      options.dataset,
      options.apl,
      options["start-time"],
      options["end-time"],
      options["result-limit"]
    );
  }
  if (positional.length !== 2) throw new Error("A resource and list/get operation are required");
  const [resource, operation] = positional;
  if (resource === "datasets") {
    if (operation !== "list") throw new Error("datasets only supports list");
    assertOptions(options, ["limit", "offset"]);
    return listDatasets(parseListLimit(options.limit), parseOffset(options.offset));
  }
  if (!isResource(resource)) throw new Error(`Unknown resource: ${resource}`);
  if (operation === "list") {
    assertOptions(options, ["limit", "offset"]);
    return listResource(resource, parseListLimit(options.limit), parseOffset(options.offset));
  }
  if (operation === "get") {
    assertOptions(options, ["id"]);
    return getResource(resource, requireId(options));
  }
  throw new Error(`Unknown ${resource} operation: ${operation}`);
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
