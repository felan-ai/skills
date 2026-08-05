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
var import_sdk = require("@daytonaio/sdk");
var CUSTOMER_DAYTONA_API_URL = "https://app.daytona.io/api";
var CUSTOMER_DAYTONA_DEFAULT_TARGET = "eu";
var DEFAULT_LIST_LIMIT = 20;
var MAX_LIST_LIMIT = 50;
var OPERATION_TIMEOUT_MS = 7e4;
var OPERATION_TIMEOUT_SECONDS = 60;
var MAX_OUTPUT_BYTES = 64 * 1024;
function getDaytonaClient() {
  const apiKey = process.env.CUSTOMER_DAYTONA_API_KEY;
  if (!apiKey) {
    throw new Error("CUSTOMER_DAYTONA_API_KEY environment variable is required");
  }
  return new import_sdk.Daytona({
    apiKey,
    apiUrl: CUSTOMER_DAYTONA_API_URL,
    target: process.env.CUSTOMER_DAYTONA_TARGET?.trim() || CUSTOMER_DAYTONA_DEFAULT_TARGET,
    otelEnabled: false
  });
}
function parseListLimit(value) {
  if (value === void 0) return DEFAULT_LIST_LIMIT;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIST_LIMIT) {
    throw new Error(`limit must be an integer from 1 to ${MAX_LIST_LIMIT}`);
  }
  return limit;
}
async function withTimeout(operation, label) {
  let timeoutId;
  try {
    return await Promise.race([
      operation,
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(`${label} timed out`)), OPERATION_TIMEOUT_MS);
      })
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
function isSensitiveKey(key) {
  return /(^|_)(api[_-]?key|token|secret|password|credential|authorization|cookie|env)(_|$)/i.test(key) || /^(apiKey|accessToken|refreshToken|clientSecret|webhookSecret)$/i.test(key);
}
function sanitize(value, depth = 0) {
  if (depth > 6) return "[truncated]";
  if (value instanceof Date) return value.toISOString();
  if (value === null || typeof value !== "object") {
    if (typeof value === "string" && value.length > 1e3) return `${value.slice(0, 1e3)}\u2026`;
    return value;
  }
  if (Array.isArray(value)) return value.slice(0, MAX_LIST_LIMIT).map((entry) => sanitize(entry, depth + 1));
  const result = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isSensitiveKey(key)) continue;
    result[key] = sanitize(entry, depth + 1);
  }
  return result;
}
function sanitizeError(error, operation) {
  const statusCode = error instanceof import_sdk.DaytonaError ? error.statusCode : error && typeof error === "object" && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : void 0;
  return {
    error: `Daytona ${operation} failed`,
    ...statusCode ? { statusCode } : {}
  };
}
function formatOutput(value) {
  const output = JSON.stringify(sanitize(value), null, 2);
  if (Buffer.byteLength(output, "utf8") > MAX_OUTPUT_BYTES) {
    return `${JSON.stringify({ error: "Daytona response exceeded the output limit" })}
`;
  }
  return `${output}
`;
}

// src/commands.ts
var COMMAND_RULES = {
  "sandbox list": { options: ["limit"], maxPositionals: 0 },
  "sandbox get": { options: ["id"], maxPositionals: 1 },
  "sandbox create": { options: ["name", "snapshot", "image", "language"], maxPositionals: 0 },
  "sandbox start": { options: ["id"], maxPositionals: 1 },
  "sandbox stop": { options: ["id"], maxPositionals: 1 },
  "sandbox delete": { options: ["id"], maxPositionals: 1 },
  "snapshot list": { options: ["limit"], maxPositionals: 0 },
  "snapshot get": { options: ["id"], maxPositionals: 1 },
  "snapshot create": { options: ["name", "image"], maxPositionals: 0 },
  "snapshot delete": { options: ["id"], maxPositionals: 1 },
  "volume list": { options: ["limit"], maxPositionals: 0 },
  "volume get": { options: ["id"], maxPositionals: 1 },
  "volume create": { options: ["name"], maxPositionals: 0 },
  "volume delete": { options: ["id"], maxPositionals: 1 }
};
function validateCommandArgs(resource, operation, options, positionals) {
  const command = `${resource} ${operation}`;
  const rule = COMMAND_RULES[command];
  if (!rule) throw new Error(`Unknown Daytona command: ${command}`);
  const allowedOptions = rule.options;
  const unknownOption = Object.keys(options).find((name) => !allowedOptions.includes(name));
  if (unknownOption) throw new Error(`Unknown option for ${command}: --${unknownOption}`);
  if (positionals.length > rule.maxPositionals) {
    throw new Error(`Too many positional arguments for ${command}`);
  }
  if (typeof options.id === "string" && positionals.length > 0) {
    throw new Error("--id cannot be combined with a positional resource name");
  }
}
function option(options, name) {
  const value = options[name];
  return typeof value === "string" ? value : void 0;
}
function requiredOption(options, name) {
  const value = option(options, name)?.trim();
  if (!value) throw new Error(`--${name} is required`);
  return value;
}
function resourceName(options, positional) {
  const value = option(options, "id")?.trim() || positional[0]?.trim();
  if (!value) throw new Error("--id or a resource name is required");
  return value;
}
async function getSandbox(client, options, positional) {
  return withTimeout(client.get(resourceName(options, positional)), "sandbox get");
}
async function listSandboxes(options) {
  const limit = parseListLimit(option(options, "limit"));
  const client = getDaytonaClient();
  const items = [];
  for await (const sandbox of client.list({ limit })) {
    items.push(sandbox);
    if (items.length >= limit) break;
  }
  return { items };
}
async function getSandboxCommand(options, positional) {
  return { sandbox: await getSandbox(getDaytonaClient(), options, positional) };
}
async function createSandbox(options) {
  const params = {};
  const name = option(options, "name")?.trim();
  const snapshot = option(options, "snapshot")?.trim();
  const image = option(options, "image")?.trim();
  const language = option(options, "language")?.trim();
  if (snapshot && image) throw new Error("--snapshot and --image are mutually exclusive");
  if (name) params.name = name;
  if (snapshot) params.snapshot = snapshot;
  if (language) params.language = language;
  if (image) params.image = image;
  const client = getDaytonaClient();
  const sandbox = await withTimeout(
    client.create(params, { timeout: OPERATION_TIMEOUT_SECONDS }),
    "sandbox create"
  );
  return { sandbox };
}
async function startSandbox(options, positional) {
  const client = getDaytonaClient();
  const sandbox = await getSandbox(client, options, positional);
  await withTimeout(client.start(sandbox, OPERATION_TIMEOUT_SECONDS), "sandbox start");
  return { id: sandbox.id, action: "start", status: "started" };
}
async function stopSandbox(options, positional) {
  const client = getDaytonaClient();
  const sandbox = await getSandbox(client, options, positional);
  await withTimeout(client.stop(sandbox), "sandbox stop");
  return { id: sandbox.id, action: "stop", status: "stopped" };
}
async function deleteSandbox(options, positional) {
  const client = getDaytonaClient();
  const sandbox = await getSandbox(client, options, positional);
  await withTimeout(client.delete(sandbox, OPERATION_TIMEOUT_SECONDS), "sandbox delete");
  return { id: sandbox.id, action: "delete", status: "deleted" };
}
async function listSnapshots(options) {
  const limit = parseListLimit(option(options, "limit"));
  const result = await withTimeout(getDaytonaClient().snapshot.list(1, limit), "snapshot list");
  return { ...result, items: result.items.slice(0, limit) };
}
async function getSnapshot(options, positional) {
  return { snapshot: await withTimeout(getDaytonaClient().snapshot.get(resourceName(options, positional)), "snapshot get") };
}
async function createSnapshot(options) {
  const name = requiredOption(options, "name");
  const image = requiredOption(options, "image");
  const snapshot = await withTimeout(
    getDaytonaClient().snapshot.create({ name, image }, { timeout: OPERATION_TIMEOUT_SECONDS }),
    "snapshot create"
  );
  return { snapshot };
}
async function deleteSnapshot(options, positional) {
  const service = getDaytonaClient().snapshot;
  const snapshot = await withTimeout(service.get(resourceName(options, positional)), "snapshot get");
  await withTimeout(service.delete(snapshot), "snapshot delete");
  return { id: snapshot.id, action: "delete", status: "deleted" };
}
async function listVolumes(options) {
  const limit = parseListLimit(option(options, "limit"));
  const volumes = await withTimeout(getDaytonaClient().volume.list(), "volume list");
  return { items: volumes.slice(0, limit) };
}
async function getVolume(options, positional) {
  return { volume: await withTimeout(getDaytonaClient().volume.get(resourceName(options, positional)), "volume get") };
}
async function createVolume(options) {
  const name = requiredOption(options, "name");
  return { volume: await withTimeout(getDaytonaClient().volume.create(name), "volume create") };
}
async function deleteVolume(options, positional) {
  const service = getDaytonaClient().volume;
  const volume = await withTimeout(service.get(resourceName(options, positional)), "volume get");
  await withTimeout(service.delete(volume), "volume delete");
  return { id: volume.id, action: "delete", status: "deleted" };
}

// src/cli.ts
var HELP = `
daytona-cli \u2014 bounded Daytona Cloud control-plane CLI

Usage:
  daytona-cli <resource> <operation> [options]

Resources and operations:
  sandbox list|get|create|start|stop|delete
  snapshot list|get|create|delete
  volume list|get|create|delete

Common options:
  --id <id-or-name>       Sandbox id/name, snapshot name, or volume name
  --limit <1-50>          Maximum list results (default: 20)

Sandbox create:
  --name <name>           Optional sandbox name
  --snapshot <name>       Snapshot to use
  --image <image>         Image to use
  --language <language>   Optional execution language

Snapshot create:
  --name <name>           Snapshot name (required)
  --image <image>         Image name (required)

Volume create:
  --name <name>           Volume name (required)

Environment:
  CUSTOMER_DAYTONA_API_KEY       Customer Daytona API key (required)
  CUSTOMER_DAYTONA_TARGET        Optional customer target/region (default: eu)

The CLI never reads Felan's platform DAYTONA_* variables and never accepts credentials as arguments.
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
    const key = arg.slice(2);
    if (Object.prototype.hasOwnProperty.call(options, key)) {
      throw new Error(`Duplicate option: --${key}`);
    }
    const next = args[index + 1];
    if (next && !next.startsWith("--")) {
      options[key] = next;
      index += 1;
    } else {
      throw new Error(`--${key} requires a value`);
    }
  }
  return { positional, options };
}
async function runCommand(args) {
  const { positional, options } = parseArgs(args);
  const [resource, operation, ...resourceArgs] = positional;
  if (!resource || !operation) throw new Error(HELP);
  validateCommandArgs(resource, operation, options, resourceArgs);
  if (resource === "sandbox") {
    if (operation === "list") return listSandboxes(options);
    if (operation === "get") return getSandboxCommand(options, resourceArgs);
    if (operation === "create") return createSandbox(options);
    if (operation === "start") return startSandbox(options, resourceArgs);
    if (operation === "stop") return stopSandbox(options, resourceArgs);
    if (operation === "delete") return deleteSandbox(options, resourceArgs);
  }
  if (resource === "snapshot") {
    if (operation === "list") return listSnapshots(options);
    if (operation === "get") return getSnapshot(options, resourceArgs);
    if (operation === "create") return createSnapshot(options);
    if (operation === "delete") return deleteSnapshot(options, resourceArgs);
  }
  if (resource === "volume") {
    if (operation === "list") return listVolumes(options);
    if (operation === "get") return getVolume(options, resourceArgs);
    if (operation === "create") return createVolume(options);
    if (operation === "delete") return deleteVolume(options, resourceArgs);
  }
  throw new Error(`Unknown Daytona command: ${resource} ${operation}`);
}
async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--version")) {
    process.stdout.write("0.1.0\n");
    return;
  }
  if (args.length === 0 || args.includes("--help")) {
    process.stdout.write(`${HELP}
`);
    return;
  }
  try {
    process.stdout.write(formatOutput(await runCommand(args)));
  } catch (error) {
    process.stderr.write(`${JSON.stringify(sanitizeError(error, args.slice(0, 2).join(" ")))}
`);
    process.exitCode = 1;
  }
}
void main();
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  HELP,
  runCommand
});
