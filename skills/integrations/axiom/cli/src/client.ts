export const AXIOM_CONTROL_PLANE_URL = 'https://api.axiom.co';
export const AXIOM_EDGE_SUBDOMAINS = [
  'us-east-1.aws.edge',
  'eu-central-1.aws.edge',
] as const;
export const DEFAULT_LIST_LIMIT = 20;
export const MAX_LIST_LIMIT = 100;
export const DEFAULT_QUERY_START = 'now-15m';
export const DEFAULT_QUERY_END = 'now';
export const MAX_QUERY_RANGE_MS = 7 * 24 * 60 * 60 * 1000;
export const DEFAULT_QUERY_RESULT_LIMIT = 100;
export const MAX_QUERY_RESULT_LIMIT = 1_000;
export const MAX_APL_BYTES = 16 * 1024;
export const REQUEST_TIMEOUT_MS = 8_000;
export const MAX_RESPONSE_BYTES = 128 * 1024;
export const MAX_OUTPUT_BYTES = 128 * 1024;

export type AxiomResource = 'dashboards' | 'monitors' | 'saved-queries' | 'views' | 'notifiers';

const RESOURCE_PATHS: Readonly<Record<AxiomResource, string>> = {
  dashboards: '/v2/dashboards',
  monitors: '/v2/monitors',
  'saved-queries': '/v2/apl-starred-queries',
  views: '/v2/views',
  notifiers: '/v2/notifiers',
};

const PAGINATED_RESOURCES = new Set<AxiomResource>(['dashboards', 'saved-queries']);

export class AxiomClientError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'AxiomClientError';
    this.statusCode = statusCode;
  }
}

function getCredentials(): { token: string; edgeSubdomain: string } {
  const token = process.env.CUSTOMER_AXIOM_API_TOKEN;
  if (!token) throw new Error('CUSTOMER_AXIOM_API_TOKEN environment variable is required');

  const edgeSubdomain = process.env.CUSTOMER_AXIOM_EDGE_SUBDOMAIN?.trim();
  if (!edgeSubdomain) {
    throw new Error('CUSTOMER_AXIOM_EDGE_SUBDOMAIN environment variable is required');
  }
  if (!isAllowedEdgeSubdomain(edgeSubdomain)) {
    throw new Error('CUSTOMER_AXIOM_EDGE_SUBDOMAIN must be a supported regional edge subdomain');
  }

  return { token, edgeSubdomain };
}

export function isAllowedEdgeSubdomain(value: string): value is typeof AXIOM_EDGE_SUBDOMAINS[number] {
  return (AXIOM_EDGE_SUBDOMAINS as readonly string[]).includes(value);
}

function edgeBaseUrl(subdomain: string): string {
  if (!isAllowedEdgeSubdomain(subdomain)) {
    throw new Error('CUSTOMER_AXIOM_EDGE_SUBDOMAIN must be a supported regional edge subdomain');
  }
  return `https://${subdomain}.axiom.co`;
}

async function readResponse(response: Response): Promise<string> {
  const declaredLength = response.headers.get('content-length');
  if (declaredLength !== null && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_RESPONSE_BYTES) {
    throw new AxiomClientError('Axiom response exceeds 128 KiB');
  }

  if (!response.body) return '';

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_RESPONSE_BYTES) {
      void reader.cancel().catch(() => {});
      throw new AxiomClientError('Axiom response exceeds 128 KiB');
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

async function requestJson(url: string, token: string, init: RequestInit = {}): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    const body = await readResponse(response);
    if (!response.ok) {
      throw new AxiomClientError(`Axiom API request failed (HTTP ${response.status})`, response.status);
    }
    try {
      return JSON.parse(body) as unknown;
    } catch {
      throw new AxiomClientError('Axiom returned invalid JSON');
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AxiomClientError('Axiom request timed out after 8 seconds');
    }
    if (error instanceof AxiomClientError) throw error;
    throw new AxiomClientError('Axiom request failed');
  } finally {
    clearTimeout(timeout);
  }
}

function listItems(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['data', 'items', 'datasets', 'dashboards', 'monitors', 'queries', 'views', 'notifiers']) {
      if (Array.isArray(record[key])) return record[key];
    }
  }
  throw new AxiomClientError('Axiom returned an invalid list response');
}

function boundedItems(value: unknown[], limit: number, offset: number): { items: unknown[]; truncated: boolean } {
  const page = value.slice(offset, offset + limit);
  return { items: page, truncated: value.length > offset + limit };
}

export function parseListLimit(value: string | undefined): number {
  if (value === undefined) return DEFAULT_LIST_LIMIT;
  if (!/^\d+$/.test(value)) throw new Error(`--limit must be an integer from 1 to ${MAX_LIST_LIMIT}`);
  const limit = Number(value);
  if (limit < 1 || limit > MAX_LIST_LIMIT) throw new Error(`--limit must be an integer from 1 to ${MAX_LIST_LIMIT}`);
  return limit;
}

export function parseOffset(value: string | undefined): number {
  if (value === undefined) return 0;
  if (!/^\d+$/.test(value)) throw new Error('--offset must be a non-negative integer');
  const offset = Number(value);
  if (!Number.isSafeInteger(offset)) throw new Error('--offset must be a non-negative integer');
  return offset;
}

export function parseQueryResultLimit(value: string | undefined): number {
  if (value === undefined) return DEFAULT_QUERY_RESULT_LIMIT;
  if (!/^\d+$/.test(value)) throw new Error(`--result-limit must be an integer from 1 to ${MAX_QUERY_RESULT_LIMIT}`);
  const limit = Number(value);
  if (limit < 1 || limit > MAX_QUERY_RESULT_LIMIT) {
    throw new Error(`--result-limit must be an integer from 1 to ${MAX_QUERY_RESULT_LIMIT}`);
  }
  return limit;
}

function parseTimestamp(value: string, now: number): number {
  const relative = /^now(?:-(\d+)([mhdw]))?$/.exec(value);
  if (relative) {
    const amount = Number(relative[1] ?? 0);
    const multiplier = relative[2] === 'w'
      ? 7 * 24 * 60 * 60 * 1000
      : relative[2] === 'd'
        ? 24 * 60 * 60 * 1000
        : relative[2] === 'h'
          ? 60 * 60 * 1000
          : 60 * 1000;
    return now - amount * multiplier;
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error('query time values must be RFC3339 or now-relative timestamps');
  return parsed;
}

export function parseQueryTimeRange(
  startTime = DEFAULT_QUERY_START,
  endTime = DEFAULT_QUERY_END,
): { startTime: string; endTime: string } {
  const start = startTime.trim();
  const end = endTime.trim();
  if (!start || !end) throw new Error('query time values must be RFC3339 or now-relative timestamps');
  const now = Date.now();
  const startMs = parseTimestamp(start, now);
  const endMs = parseTimestamp(end, now);
  const range = endMs - startMs;
  if (range < 0) throw new Error('query end time must be after the start time');
  if (range > MAX_QUERY_RANGE_MS) throw new Error('query time range must not exceed 7 days');
  return { startTime: start, endTime: end };
}

function validateText(value: string | undefined, option: string, maxBytes: number): string {
  if (value === undefined || value.trim() === '') throw new Error(`${option} is required`);
  const text = value.trim();
  if (text.includes('\0') || Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new Error(`${option} is invalid or exceeds its size limit`);
  }
  return text;
}

function resourceUrl(resource: AxiomResource, id?: string): string {
  const path = RESOURCE_PATHS[resource];
  if (!id) return `${AXIOM_CONTROL_PLANE_URL}${path}`;
  if (resource === 'dashboards') {
    return `${AXIOM_CONTROL_PLANE_URL}${path}/uid/${encodeURIComponent(id)}`;
  }
  return `${AXIOM_CONTROL_PLANE_URL}${path}/${encodeURIComponent(id)}`;
}

export async function listDatasets(limit: number, offset: number): Promise<unknown> {
  const { token } = getCredentials();
  const body = await requestJson(`${AXIOM_CONTROL_PLANE_URL}/v2/datasets`, token);
  const result = boundedItems(listItems(body), limit, offset);
  return { resource: 'datasets', ...result, limit, offset };
}

export async function listResource(
  resource: AxiomResource,
  limit: number,
  offset: number,
): Promise<unknown> {
  const { token } = getCredentials();
  const url = PAGINATED_RESOURCES.has(resource)
    ? `${resourceUrl(resource)}?limit=${limit}&offset=${offset}`
    : resourceUrl(resource);
  const body = await requestJson(url, token);
  const result = boundedItems(listItems(body), limit, PAGINATED_RESOURCES.has(resource) ? 0 : offset);
  return { resource, ...result, limit, offset };
}

export async function getResource(resource: AxiomResource, id: string): Promise<unknown> {
  const { token } = getCredentials();
  return {
    resource,
    id,
    result: await requestJson(resourceUrl(resource, id), token),
  };
}

function boundedQueryResult(value: unknown, limit: number): { result: unknown; truncated: boolean } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { result: value, truncated: false };
  }
  const result = { ...(value as Record<string, unknown>) };
  let truncated = false;
  for (const key of ['matches', 'rows', 'results']) {
    const entries = result[key];
    if (Array.isArray(entries) && entries.length > limit) {
      result[key] = entries.slice(0, limit);
      truncated = true;
    }
  }
  if (Array.isArray(result.tables)) {
    let remaining = limit;
    result.tables = result.tables.map((entry) => {
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return entry;
      const table = { ...(entry as Record<string, unknown>) };
      if (!Array.isArray(table.columns)) return table;
      const rowCount = table.columns.reduce((maximum, column) => (
        Array.isArray(column) ? Math.max(maximum, column.length) : maximum
      ), 0);
      const tableLimit = Math.min(remaining, rowCount);
      if (rowCount > tableLimit) truncated = true;
      table.columns = table.columns.map((column) => (
        Array.isArray(column) ? column.slice(0, tableLimit) : column
      ));
      remaining -= tableLimit;
      return table;
    });
  }
  return { result, truncated };
}

export async function runQuery(
  dataset: string | undefined,
  apl: string | undefined,
  startTime?: string,
  endTime?: string,
  resultLimit?: string,
): Promise<unknown> {
  const datasetName = validateText(dataset, '--dataset', 256);
  if (/\r|\n/.test(datasetName)) throw new Error('--dataset is invalid');
  const aplQuery = validateText(apl, '--apl', MAX_APL_BYTES);
  const datasetSource = `['${datasetName.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}']`;
  const trimmedApl = aplQuery.trimStart();
  const nextCharacter = trimmedApl.slice(datasetSource.length, datasetSource.length + 1);
  if (!trimmedApl.startsWith(datasetSource) || (nextCharacter && !/[\s|]/.test(nextCharacter))) {
    throw new Error('--apl must start with the selected --dataset');
  }
  const timeRange = parseQueryTimeRange(startTime, endTime);
  const limit = parseQueryResultLimit(resultLimit);
  const { token, edgeSubdomain } = getCredentials();
  const body = await requestJson(
    `${edgeBaseUrl(edgeSubdomain)}/v1/query/_apl?format=tabular`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apl: aplQuery,
        startTime: timeRange.startTime,
        endTime: timeRange.endTime,
        defaultLimit: limit,
      }),
    },
  );
  const bodyRecord = body !== null && typeof body === 'object' && !Array.isArray(body)
    ? body as Record<string, unknown>
    : {};
  const datasetNames = Array.isArray(bodyRecord.datasetNames)
    ? bodyRecord.datasetNames.filter((name): name is string => typeof name === 'string')
    : [];
  if (datasetNames.length === 0 || datasetNames.some((name) => name !== datasetName)) {
    throw new AxiomClientError('Axiom query dataset did not match --dataset');
  }
  const bounded = boundedQueryResult(body, limit);
  return {
    dataset: datasetName,
    startTime: timeRange.startTime,
    endTime: timeRange.endTime,
    resultLimit: limit,
    truncated: bounded.truncated,
    result: bounded.result,
  };
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return [
    'token',
    'tokens',
    'secret',
    'secrets',
    'apikey',
    'authorization',
    'authorizationheader',
    'credential',
    'credentials',
    'secretheader',
    'secretheaders',
    'headers',
    'password',
    'cookie',
    'cookies',
    'raw',
  ].includes(normalized);
}

function redactSecrets(value: string, secrets: readonly string[]): string {
  return secrets.reduce(
    (redacted, secret) => secret.length > 0 ? redacted.replaceAll(secret, '[redacted]') : redacted,
    value,
  );
}

export function sanitize(value: unknown, depth = 0, secrets: readonly string[] = []): unknown {
  if (depth > 8) return '[truncated]';
  if (value === null || typeof value !== 'object') {
    if (typeof value !== 'string') return value;
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) return value.slice(0, MAX_QUERY_RESULT_LIMIT).map((entry) => sanitize(entry, depth + 1, secrets));
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isSensitiveKey(key)) output[key] = sanitize(entry, depth + 1, secrets);
  }
  return output;
}

export function formatOutput(value: unknown): string {
  const token = process.env.CUSTOMER_AXIOM_API_TOKEN;
  const output = JSON.stringify(sanitize(value, 0, token ? [token] : []), null, 2);
  if (Buffer.byteLength(output, 'utf8') > MAX_OUTPUT_BYTES) {
    return `${JSON.stringify({ error: 'Axiom response exceeded the output limit' })}\n`;
  }
  return `${output}\n`;
}

export function sanitizeError(error: unknown, operation: string): Record<string, unknown> {
  const statusCode = error instanceof AxiomClientError ? error.statusCode : undefined;
  const safeOperation = operation === 'datasets'
    || operation === 'query'
    || (Object.keys(RESOURCE_PATHS) as string[]).includes(operation)
    ? operation
    : 'command';
  return {
    error: `Axiom ${safeOperation} failed`,
    ...(statusCode ? { statusCode } : {}),
  };
}
