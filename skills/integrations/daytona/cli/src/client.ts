import { Daytona, DaytonaError } from '@daytonaio/sdk';

export const CUSTOMER_DAYTONA_API_URL = 'https://app.daytona.io/api';
export const CUSTOMER_DAYTONA_DEFAULT_TARGET = 'eu';
export const DEFAULT_LIST_LIMIT = 20;
export const MAX_LIST_LIMIT = 50;
export const OPERATION_TIMEOUT_MS = 70_000;
export const OPERATION_TIMEOUT_SECONDS = 60;
export const MAX_OUTPUT_BYTES = 64 * 1024;

export function getDaytonaClient(): Daytona {
  const apiKey = process.env.CUSTOMER_DAYTONA_API_KEY;
  if (!apiKey) {
    throw new Error('CUSTOMER_DAYTONA_API_KEY environment variable is required');
  }

  return new Daytona({
    apiKey,
    apiUrl: CUSTOMER_DAYTONA_API_URL,
    target: process.env.CUSTOMER_DAYTONA_TARGET?.trim() || CUSTOMER_DAYTONA_DEFAULT_TARGET,
    otelEnabled: false,
  });
}

export function parseListLimit(value: string | undefined): number {
  if (value === undefined) return DEFAULT_LIST_LIMIT;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIST_LIMIT) {
    throw new Error(`limit must be an integer from 1 to ${MAX_LIST_LIMIT}`);
  }
  return limit;
}

export async function withTimeout<T>(operation: Promise<T>, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(`${label} timed out`)), OPERATION_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function isSensitiveKey(key: string): boolean {
  return /(^|_)(api[_-]?key|token|secret|password|credential|authorization|cookie|env)(_|$)/i.test(key)
    || /^(apiKey|accessToken|refreshToken|clientSecret|webhookSecret)$/i.test(key);
}

export function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[truncated]';
  if (value instanceof Date) return value.toISOString();
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'string' && value.length > 1000) return `${value.slice(0, 1000)}…`;
    return value;
  }
  if (Array.isArray(value)) return value.slice(0, MAX_LIST_LIMIT).map((entry) => sanitize(entry, depth + 1));

  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isSensitiveKey(key)) continue;
    result[key] = sanitize(entry, depth + 1);
  }
  return result;
}

export function sanitizeError(error: unknown, operation: string): Record<string, unknown> {
  const statusCode = error instanceof DaytonaError
    ? error.statusCode
    : error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode
      : undefined;
  return {
    error: `Daytona ${operation} failed`,
    ...(statusCode ? { statusCode } : {}),
  };
}

export function formatOutput(value: unknown): string {
  const output = JSON.stringify(sanitize(value), null, 2);
  if (Buffer.byteLength(output, 'utf8') > MAX_OUTPUT_BYTES) {
    return `${JSON.stringify({ error: 'Daytona response exceeded the output limit' })}\n`;
  }
  return `${output}\n`;
}
