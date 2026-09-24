/**
 * Bitbucket Server / Data Center REST v1.0 client.
 * The base URL is $BITBUCKET_SERVER_API_BASE_URL (includes /rest/api/1.0).
 */

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

export interface BitbucketServerConfig {
  apiBaseUrl: string;
  token: string;
}

export function getConfig(env: NodeJS.ProcessEnv = process.env): BitbucketServerConfig {
  const raw = env.BITBUCKET_SERVER_API_BASE_URL?.trim();
  if (!raw) {
    throw new Error('BITBUCKET_SERVER_API_BASE_URL environment variable is required. It is available only in the root agent when a Bitbucket Server repository is connected.');
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('BITBUCKET_SERVER_API_BASE_URL must be an absolute http(s) URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('BITBUCKET_SERVER_API_BASE_URL must be an absolute http(s) URL');
  }
  const token = env.BITBUCKET_SERVER_TOKEN;
  if (!token) throw new Error('BITBUCKET_SERVER_TOKEN environment variable is required');
  return { apiBaseUrl: raw.replace(/\/+$/, ''), token };
}

function getBackoffDelay(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = parseInt(retryAfterHeader, 10);
    if (!isNaN(seconds)) return seconds * 1000;
  }
  const baseDelay = BASE_DELAY_MS * Math.pow(2, attempt);
  return baseDelay + Math.random() * baseDelay * 0.5;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseErrorBody(response: Response): Promise<string> {
  try {
    const body = await response.json() as {
      errors?: Array<{ message?: string }>;
      message?: string;
    };
    const messages: string[] = [];
    if (body.errors) {
      for (const error of body.errors) {
        if (error.message) messages.push(error.message);
      }
    }
    if (body.message) messages.push(body.message);
    if (messages.length > 0) return messages.join('; ');
  } catch {
    // Bitbucket may return HTML for auth errors.
  }
  return `HTTP ${response.status}`;
}

async function send(path: string, init: { method: string; body?: unknown; accept?: string }): Promise<Response> {
  const config = getConfig();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.token}`,
    Accept: init.accept ?? 'application/json',
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let response: Response;
    try {
      response = await fetch(`${config.apiBaseUrl}${path}`, {
        method: init.method,
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
    } catch (error) {
      const reason = error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error);
      throw new Error(`Bitbucket Server is unreachable at BITBUCKET_SERVER_API_BASE_URL (${reason})`);
    }
    if (response.ok) return response;
    if (response.status === 429 && attempt < MAX_RETRIES) {
      await delay(getBackoffDelay(attempt, response.headers.get('Retry-After')));
      continue;
    }
    throw new Error(`Bitbucket API error ${response.status}: ${await parseErrorBody(response)}`);
  }
  throw new Error('Bitbucket API: max retries exceeded');
}

/** Request a JSON endpoint. `path` is relative to BITBUCKET_SERVER_API_BASE_URL, e.g. `/repos`. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await send(path, { method, body });
  if (response.status === 204) return {} as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
}

/** Request a text endpoint such as a raw diff. */
export async function requestText(path: string): Promise<string> {
  const response = await send(path, { method: 'GET', accept: 'text/plain' });
  return response.text();
}

const REPO_SLUG = /^[A-Za-z0-9._-]+$/;
const PROJECT_KEY = /^~?[A-Za-z0-9_-]+$/;

export function validateRepoSlug(slug: string | undefined): string {
  const input = slug?.trim() ?? '';
  if (!input || !REPO_SLUG.test(input)) throw new Error('Repository slug is required (letters, digits, ".", "-", "_")');
  return input;
}

/** Project keys; personal repositories use `~username`. */
export function validateProjectKey(key: string | undefined): string {
  const input = key?.trim() ?? '';
  if (!input || !PROJECT_KEY.test(input)) throw new Error('Project key is required (e.g. PROJ or ~username)');
  return input;
}
