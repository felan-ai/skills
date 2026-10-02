import { parseRowLimit, wrapHogQL } from './query';

export const POSTHOG_SUBDOMAINS = ['us', 'us.i', 'eu', 'eu.i'] as const;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_RESPONSE_BYTES = 128 * 1024;
const MAX_OUTPUT_BYTES = 128 * 1024;
const DEFAULT_LIST_LIMIT = 20;
const MAX_LIST_LIMIT = 100;
const MAX_LOG_RANGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_LOG_ENTRIES = 1_000;
const MAX_ERROR_EVENTS = 20;
const SENSITIVE_KEYS = /(?:token|secret|api.?key|authorization|credential|password|cookie|headers?)/iu;
const ERROR_INCLUDES = new Set(['exception', 'stacktrace', 'code_variables', 'environment', 'release', 'navigation', 'correlation', 'diagnostics']);

type PostHogResource = 'dashboards' | 'insights' | 'alerts';

export class PostHogClientError extends Error {
  constructor(message: string, readonly statusCode?: number, readonly retryAfter?: number, readonly providerError?: Record<string, string>) {
    super(message);
    this.name = 'PostHogClientError';
  }
}

function credentials(): { token: string; subdomain: typeof POSTHOG_SUBDOMAINS[number]; projectId: string } {
  const token = process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN;
  if (!token) throw new Error('CUSTOMER_POSTHOG_ACCESS_TOKEN environment variable is required');
  const subdomain = process.env.CUSTOMER_POSTHOG_SUBDOMAIN?.trim();
  if (!POSTHOG_SUBDOMAINS.includes(subdomain as typeof POSTHOG_SUBDOMAINS[number])) {
    throw new Error('CUSTOMER_POSTHOG_SUBDOMAIN must be us, us.i, eu, or eu.i');
  }
  const projectId = process.env.CUSTOMER_POSTHOG_PROJECT_ID?.trim();
  if (!projectId) throw new Error('CUSTOMER_POSTHOG_PROJECT_ID environment variable is required');
  if (!/^\d+$/.test(projectId) || !Number.isSafeInteger(Number(projectId)) || Number(projectId) <= 0) {
    throw new Error('CUSTOMER_POSTHOG_PROJECT_ID must be a positive numeric project ID');
  }
  return { token, subdomain: subdomain as typeof POSTHOG_SUBDOMAINS[number], projectId };
}

function baseUrl(subdomain: string): string {
  if (!POSTHOG_SUBDOMAINS.includes(subdomain as typeof POSTHOG_SUBDOMAINS[number])) {
    throw new Error('Unsupported PostHog Cloud subdomain');
  }
  return `https://${subdomain}.posthog.com`;
}

function boundedText(value: string | undefined, option: string, maxBytes = 512): string {
  if (value === undefined || value.trim() === '') throw new Error(`${option} is required`);
  const text = value.trim();
  if (Buffer.byteLength(text, 'utf8') > maxBytes || /[\u0000-\u001f\u007f]/u.test(text)) {
    throw new Error(`${option} is invalid or exceeds its size limit`);
  }
  return text;
}

function identifier(value: string, option: string): string {
  if (!value || Buffer.byteLength(value, 'utf8') > 512 || /[\u0000-\u001f\u007f]/u.test(value)) {
    throw new Error(`${option} is invalid or exceeds its size limit`);
  }
  return value;
}

function numeric(value: string | undefined, name: string, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 0 || Number(value) > max) {
    throw new Error(`${name} must be an integer from 0 to ${max}`);
  }
  if (name === '--limit' && Number(value) === 0) throw new Error(`${name} must be from 1 to ${max}`);
  return Number(value);
}

export function parseListLimit(value?: string): number {
  return numeric(value, '--limit', DEFAULT_LIST_LIMIT, MAX_LIST_LIMIT);
}

export function parseOffset(value?: string): number {
  return numeric(value, '--offset', 0, Number.MAX_SAFE_INTEGER);
}

function timestamp(value: string, now = Date.now()): number {
  const relative = /^now(?:-(\d+)([mhd]))?$/.exec(value);
  if (relative) {
    const units = { m: 60_000, h: 3_600_000, d: 86_400_000 };
    return now - Number(relative[1] ?? 0) * (units[relative[2] as keyof typeof units] ?? 0);
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error('time values must be RFC3339 or now-relative timestamps');
  return parsed;
}

export function parseTimeRange(startTime?: string, endTime?: string): { start: string; end: string } {
  const now = Date.now();
  const start = startTime ?? 'now-15m';
  const end = endTime ?? 'now';
  const startMs = timestamp(start, now);
  const endMs = timestamp(end, now);
  if (endMs < startMs) throw new Error('end time must be after start time');
  if (endMs - startMs > MAX_LOG_RANGE_MS) throw new Error('time range must not exceed 7 days');
  return { start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString() };
}

async function responseText(response: Response): Promise<string> {
  const declared = response.headers.get('content-length');
  if (declared !== null && /^\d+$/.test(declared) && Number(declared) > MAX_RESPONSE_BYTES) {
    throw new PostHogClientError('PostHog response exceeds 128 KiB');
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      void reader.cancel().catch(() => {});
      throw new PostHogClientError('PostHog response exceeds 128 KiB');
    }
    chunks.push(value);
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(output);
}

async function request(path: string, body?: unknown): Promise<unknown> {
  const { token, subdomain } = credentials();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl(subdomain)}${path}`, {
      ...(body === undefined ? {} : { method: 'POST' as const, body: JSON.stringify(body) }),
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      signal: controller.signal,
    });
    const text = await responseText(response);
    if (!response.ok) {
      const retryHeader = response.headers.get('retry-after');
      const parsedRetry = retryHeader && /^\d+$/.test(retryHeader) ? Number(retryHeader) : undefined;
      const retryAfter = parsedRetry === undefined ? undefined : Math.min(parsedRetry, 300);
      const providerError: Record<string, string> = {};
      try {
        const payload: unknown = JSON.parse(text);
        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
          for (const key of ['code', 'error_code', 'detail', 'error', 'errorType']) {
            const value = (payload as Record<string, unknown>)[key];
            if (typeof value === 'string') {
              providerError[key] = value.replaceAll(token, '[redacted]')
                .replace(/Bearer\s+\S+/giu, 'Bearer [redacted]')
                .replace(/[\u0000-\u001f\u007f]/gu, ' ').slice(0, 512);
            }
          }
        }
      } catch {}
      throw new PostHogClientError(
        `PostHog request failed (HTTP ${response.status})${response.status === 429 && retryAfter !== undefined ? `; retry after at most ${retryAfter} seconds` : ''}`,
        response.status,
        retryAfter,
        providerError,
      );
    }
    if (response.status === 204 || text === '') return null;
    try { return JSON.parse(text) as unknown; } catch { throw new PostHogClientError('PostHog returned invalid JSON'); }
  } catch (error) {
    if (error instanceof PostHogClientError) throw error;
    if (error instanceof Error && error.name === 'AbortError') throw new PostHogClientError('PostHog request timed out after 8 seconds');
    throw new PostHogClientError('PostHog request failed');
  } finally {
    clearTimeout(timeout);
  }
}

function projectPath(path: string): string {
  const { projectId } = credentials();
  return `/api/projects/${projectId}${path}`;
}

function boundedList(value: unknown, limit: number, offset: number, resource: string): unknown {
  const record = value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  const items = Array.isArray(value) ? value : Array.isArray(record.results) ? record.results : [];
  return { resource, items: items.slice(0, limit), limit, offset, truncated: items.length > limit || Boolean(record.next) };
}

export async function queryHogQL(query: string, rowLimit?: string): Promise<unknown> {
  const limit = parseRowLimit(rowLimit);
  const boundedQuery = wrapHogQL(query, limit);
  const result = await request(projectPath('/query/'), {
    query: { kind: 'HogQLQuery', query: boundedQuery },
  });
  return { rowLimit: limit, result: boundRows(result, limit) };
}

function boundRows(value: unknown, limit: number): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  const record = { ...(value as Record<string, unknown>) };
  for (const key of ['results', 'rows', 'matches']) {
    if (Array.isArray(record[key])) record[key] = (record[key] as unknown[]).slice(0, limit);
  }
  if (Array.isArray(record.columns)) record.columns = (record.columns as unknown[]).map((column) => Array.isArray(column) ? column.slice(0, limit) : column);
  return record;
}

export async function queryLogs(service: string, startTime?: string, endTime?: string, limitValue?: string, severity?: string, search?: string): Promise<unknown> {
  const serviceName = boundedText(service, '--service');
  const severityLevels = severity === undefined ? undefined : severity.split(',').map((level) => level.trim());
  if (severityLevels?.some((level) => !['trace', 'debug', 'info', 'warn', 'error', 'fatal'].includes(level))) {
    throw new Error('--severity must contain comma-separated trace, debug, info, warn, error, or fatal');
  }
  const { start, end } = parseTimeRange(startTime, endTime);
  const limit = numeric(limitValue, '--limit', 100, MAX_LOG_ENTRIES);
  const value = await request(projectPath('/logs/query/'), {
    query: {
      serviceNames: [serviceName],
      dateRange: { date_from: start, date_to: end },
      limit,
      ...(severityLevels ? { severityLevels: Array.from(new Set(severityLevels)) } : {}),
      ...(search === undefined ? {} : { searchTerm: boundedText(search, '--search', 512) }),
    },
  });
  return { start, end, limit, result: boundRows(value, limit) };
}

function errorDateRange(startTime?: string, endTime?: string): Record<string, string> | undefined {
  if (startTime === undefined && endTime === undefined) return undefined;
  const { start, end } = parseTimeRange(startTime, endTime);
  return { date_from: start, date_to: end };
}

export async function listErrors(options: {
  startTime?: string; endTime?: string; status?: string; search?: string; limit?: number; offset?: number;
}): Promise<unknown> {
  const allowedStatuses = new Set(['active', 'resolved', 'archived', 'pending_release', 'suppressed', 'all']);
  if (options.status && !allowedStatuses.has(options.status)) throw new Error('--status is invalid');
  const body: Record<string, unknown> = {
    limit: options.limit ?? DEFAULT_LIST_LIMIT,
    offset: options.offset ?? 0,
    orderBy: 'occurrences',
    orderDirection: 'DESC',
    filterTestAccounts: true,
  };
  if (options.startTime || options.endTime) body.dateRange = errorDateRange(options.startTime, options.endTime);
  if (options.status) body.status = options.status;
  if (options.search) body.searchQuery = boundedText(options.search, '--search', 500);
  return boundRows(await request(projectPath('/error_tracking/query/issues/'), body), body.limit as number);
}

export async function getError(id: string, startTime?: string, endTime?: string): Promise<unknown> {
  const body: Record<string, unknown> = { issueId: identifier(id, '--id') };
  const dateRange = errorDateRange(startTime, endTime);
  if (dateRange) body.dateRange = dateRange;
  return request(projectPath('/error_tracking/query/issue/'), body);
}

export async function getErrorEvents(
  id: string,
  startTime?: string,
  endTime?: string,
  include?: string,
  limitValue?: string,
): Promise<unknown> {
  const body: Record<string, unknown> = {
    issueId: identifier(id, '--id'),
    limit: numeric(limitValue, '--limit', 10, MAX_ERROR_EVENTS),
    filterTestAccounts: true,
  };
  const dateRange = errorDateRange(startTime, endTime);
  if (dateRange) body.dateRange = dateRange;
  if (include !== undefined) {
    const groups = include.split(',').map((part) => part.trim());
    if (groups.length === 0 || groups.length > ERROR_INCLUDES.size || groups.some((group) => !ERROR_INCLUDES.has(group))) {
      throw new Error('--include contains an unsupported context group');
    }
    body.include = Array.from(new Set(groups));
  }
  return boundRows(await request(projectPath('/error_tracking/query/issue_events/'), body), body.limit as number);
}

export async function listResource(resource: PostHogResource, limit: number, offset: number): Promise<unknown> {
  const path = resource === 'dashboards' ? '/dashboards/' : resource === 'insights' ? '/insights/' : '/logs/alerts/';
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const result = await request(projectPath(`${path}?${params.toString()}`));
  return boundedList(result, limit, offset, resource);
}

export async function getResource(resource: PostHogResource, id: string): Promise<unknown> {
  const opaqueId = identifier(id, '--id');
  const path = resource === 'dashboards' ? '/dashboards/' : resource === 'insights' ? '/insights/' : '/logs/alerts/';
  return request(projectPath(`${path}${encodeURIComponent(opaqueId)}/`));
}

function sanitize(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > 12) return '[truncated]';
  if (typeof value === 'string') return secrets.reduce((text, secret) => secret ? text.replaceAll(secret, '[redacted]') : text, value);
  if (Array.isArray(value)) return value.map((entry) => sanitize(entry, secrets, depth + 1));
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sensitiveColumns = new Set(
      Array.isArray(record.columns)
        ? record.columns.flatMap((column, index) => typeof column === 'string' && SENSITIVE_KEYS.test(column) ? [index] : [])
        : [],
    );
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(record)) {
      if (SENSITIVE_KEYS.test(key)) continue;
      if (sensitiveColumns.size > 0 && ['results', 'rows', 'matches'].includes(key) && Array.isArray(child)) {
        output[key] = child.map((row) => Array.isArray(row)
          ? row.map((cell, index) => sensitiveColumns.has(index) ? '[redacted]' : sanitize(cell, secrets, depth + 2))
          : sanitize(row, secrets, depth + 1));
      } else {
        output[key] = sanitize(child, secrets, depth + 1);
      }
    }
    return output;
  }
  return value;
}

export function formatOutput(value: unknown): string {
  const token = process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN;
  const output = JSON.stringify(sanitize(value, token ? [token] : []), null, 2);
  if (Buffer.byteLength(output, 'utf8') > MAX_OUTPUT_BYTES) return `${JSON.stringify({ error: 'PostHog response exceeded 128 KiB output limit' })}\n`;
  return `${output}\n`;
}

export function sanitizeError(error: unknown, operation: string): Record<string, unknown> {
  const statusCode = error instanceof PostHogClientError ? error.statusCode : undefined;
  const retryAfter = error instanceof PostHogClientError ? error.retryAfter : undefined;
  const safeOperation = ['query', 'logs', 'errors', 'dashboards', 'insights'].includes(operation) ? operation : 'command';
  return {
    error: `PostHog ${safeOperation} failed`,
    ...(statusCode ? { statusCode } : {}),
    ...(statusCode === 429 && retryAfter !== undefined ? { retryAfterSeconds: retryAfter } : {}),
    ...(error instanceof PostHogClientError && error.providerError && Object.keys(error.providerError).length > 0
      ? { providerError: error.providerError } : {}),
  };
}
