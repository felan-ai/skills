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
  parseOptions: () => parseOptions,
  run: () => run
});
module.exports = __toCommonJS(cli_exports);

// src/client.ts
var API_BASE_URL = "https://api.supabase.com/v1/projects";
var REQUEST_TIMEOUT_MS = 8e3;
var MAX_RESPONSE_BYTES = 32 * 1024;
var PROJECT_REF_PATTERN = /^[a-z0-9]{20}$/;
var ClientError = class extends Error {
};
function getCredentials() {
  const token = process.env.CUSTOMER_SUPABASE_ACCESS_TOKEN;
  if (!token) {
    throw new Error("CUSTOMER_SUPABASE_ACCESS_TOKEN is required");
  }
  const projectRef = process.env.CUSTOMER_SUPABASE_PROJECT_REF;
  if (!projectRef) {
    throw new Error("CUSTOMER_SUPABASE_PROJECT_REF is required");
  }
  if (!PROJECT_REF_PATTERN.test(projectRef)) {
    throw new Error("CUSTOMER_SUPABASE_PROJECT_REF must be 20 lowercase alphanumeric characters");
  }
  return { token, projectRef };
}
async function readResponse(response) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength !== null && /^\d+$/.test(declaredLength)) {
    if (Number(declaredLength) > MAX_RESPONSE_BYTES) {
      throw new ClientError("Supabase response exceeds 32 KiB");
    }
  }
  if (!response.body) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    totalBytes += value.byteLength;
    if (totalBytes > MAX_RESPONSE_BYTES) {
      void reader.cancel().catch(() => {
      });
      throw new ClientError("Supabase response exceeds 32 KiB");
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
async function executeReadOnlyQuery(query) {
  const { token, projectRef } = getCredentials();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(
      `${API_BASE_URL}/${projectRef}/database/query/read-only`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ query }),
        signal: controller.signal
      }
    );
    const body = await readResponse(response);
    if (!response.ok) {
      throw new ClientError(`Supabase API request failed (HTTP ${response.status})`);
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new ClientError("Supabase returned invalid JSON");
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new ClientError("Supabase request timed out after 8 seconds");
    }
    if (error instanceof ClientError) {
      throw error;
    }
    throw new ClientError("Supabase request failed");
  } finally {
    clearTimeout(timeout);
  }
}

// src/sql.ts
var MAX_SQL_BYTES = 8 * 1024;
var DEFAULT_ROW_LIMIT = 50;
var MIN_ROW_LIMIT = 1;
var MAX_ROW_LIMIT = 100;
var IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_$]*$/;
var DATA_MODIFYING_CTE_PATTERN = /\b(INSERT|UPDATE|DELETE|MERGE)\b/i;
function validateStatement(sql) {
  if (sql === void 0 || sql.trim() === "") {
    throw new Error("--sql is required");
  }
  if (Buffer.byteLength(sql, "utf8") > MAX_SQL_BYTES) {
    throw new Error("--sql must be at most 8 KiB");
  }
  let statement = sql.trim();
  if (statement.endsWith(";")) {
    statement = statement.slice(0, -1).trimEnd();
  }
  if (statement.includes(";")) {
    throw new Error("--sql must contain exactly one statement");
  }
  if (!/^(SELECT|WITH)\b/i.test(statement)) {
    throw new Error("--sql must start with SELECT or WITH");
  }
  if (/^WITH\b/i.test(statement) && DATA_MODIFYING_CTE_PATTERN.test(statement)) {
    throw new Error("--sql must not contain a data-modifying CTE");
  }
  return statement;
}
function parseRowLimit(value) {
  if (value === void 0) {
    return DEFAULT_ROW_LIMIT;
  }
  if (!/^\d+$/.test(value)) {
    throw new Error("--row-limit must be an integer from 1 to 100");
  }
  const limit = Number(value);
  if (limit < MIN_ROW_LIMIT || limit > MAX_ROW_LIMIT) {
    throw new Error("--row-limit must be an integer from 1 to 100");
  }
  return limit;
}
function wrapQuery(statement, limit) {
  return `SELECT * FROM (${statement}) AS felan_query LIMIT ${limit}`;
}
function parseSchemas(value) {
  const schemas = (value ?? "public").split(",").map((schema) => schema.trim());
  if (schemas.length < 1 || schemas.length > 8 || schemas.some((schema) => schema === "")) {
    throw new Error("--schemas must contain 1 to 8 unique SQL identifiers");
  }
  if (schemas.some((schema) => !IDENTIFIER_PATTERN.test(schema))) {
    throw new Error("--schemas must contain 1 to 8 unique SQL identifiers");
  }
  if (new Set(schemas).size !== schemas.length) {
    throw new Error("--schemas must contain 1 to 8 unique SQL identifiers");
  }
  return schemas;
}
function buildInspectSql(schemas, includeColumns) {
  const schemaList = schemas.map((schema) => `'${schema}'`).join(", ");
  if (includeColumns) {
    return [
      "SELECT c.table_schema, c.table_name, c.ordinal_position, c.column_name,",
      "       c.data_type, c.is_nullable, c.column_default",
      "FROM information_schema.columns AS c",
      `WHERE c.table_schema IN (${schemaList})`,
      "ORDER BY c.table_schema, c.table_name, c.ordinal_position"
    ].join("\n");
  }
  return [
    "SELECT t.table_schema, t.table_name, t.table_type",
    "FROM information_schema.tables AS t",
    `WHERE t.table_schema IN (${schemaList})`,
    "ORDER BY t.table_schema, t.table_name"
  ].join("\n");
}

// src/cli.ts
var HELP = `supabase-cli \u2014 Read-only customer Supabase database CLI

Usage:
  supabase-cli query --sql "SELECT ..." [--row-limit N]
  supabase-cli inspect [--schemas public,other] [--include-columns]

Commands:
  query      Run one SELECT or WITH statement with a bounded row limit
  inspect    List tables, or columns when --include-columns is set

Environment Variables:
  CUSTOMER_SUPABASE_ACCESS_TOKEN  Supabase Management API access token
  CUSTOMER_SUPABASE_PROJECT_REF   20-character lowercase alphanumeric project ref

Options:
  --sql <statement>       SQL for query (required, maximum 8 KiB)
  --row-limit <N>         Result row limit from 1 to 100 (default: 50)
  --schemas <list>        1 to 8 comma-separated schemas (default: public)
  --include-columns       Inspect columns instead of tables
  --help, -h              Show this help message`;
function parseOptions(args, spec) {
  const options = {};
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (!arg.startsWith("--")) {
      throw new Error("Unexpected argument. Use --help for usage.");
    }
    const name = arg.slice(2);
    const kind = spec[name];
    if (!kind) {
      throw new Error("Unknown option. Use --help for usage.");
    }
    if (name in options) {
      throw new Error(`Option may only be provided once: --${name}`);
    }
    if (kind === "boolean") {
      options[name] = true;
      continue;
    }
    const value = args[index + 1];
    if (value === void 0 || value.startsWith("--")) {
      throw new Error(`Option requires a value: --${name}`);
    }
    options[name] = value;
    index++;
  }
  return options;
}
function printJson(value) {
  process.stdout.write(`${JSON.stringify(value)}
`);
}
async function run(args) {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${HELP}
`);
    return;
  }
  const command = args[0];
  if (command === "query") {
    const options = parseOptions(args.slice(1), {
      sql: "value",
      "row-limit": "value"
    });
    const statement = validateStatement(options.sql);
    const limit = parseRowLimit(options["row-limit"]);
    printJson(await executeReadOnlyQuery(wrapQuery(statement, limit)));
    return;
  }
  if (command === "inspect") {
    const options = parseOptions(args.slice(1), {
      schemas: "value",
      "include-columns": "boolean"
    });
    const schemas = parseSchemas(options.schemas);
    const sql = buildInspectSql(schemas, options["include-columns"] === true);
    printJson(await executeReadOnlyQuery(sql));
    return;
  }
  throw new Error("Unknown command. Use --help for usage.");
}
run(process.argv.slice(2)).catch((error) => {
  const message = error instanceof Error ? error.message : "Unexpected error";
  process.stderr.write(`${JSON.stringify({ error: message })}
`);
  process.exitCode = 1;
});
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  parseOptions,
  run
});
