/**
 * Jira Server / Data Center REST client.
 * The base URL is the team-configured endpoint, which may be a private
 * connectivity address rather than the public host users paste into chat.
 */

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

export type AuthType = 'pat' | 'basic';

export interface JiraServerConfig {
  baseUrl: string;
  authorization: string;
}

export function getConfig(env: NodeJS.ProcessEnv = process.env): JiraServerConfig {
  const rawBaseUrl = env.JIRA_BASE_URL?.trim();
  if (!rawBaseUrl) {
    throw new Error('JIRA_BASE_URL environment variable is required. Configure the Jira Server integration for this team.');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawBaseUrl);
  } catch {
    throw new Error('JIRA_BASE_URL must be an absolute http(s) URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('JIRA_BASE_URL must be an absolute http(s) URL');
  }
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');

  const authType = resolveAuthType(env);
  if (authType === 'pat') {
    const pat = env.JIRA_PAT;
    if (!pat) throw new Error('JIRA_PAT environment variable is required when JIRA_AUTH_TYPE is "pat"');
    return { baseUrl, authorization: `Bearer ${pat}` };
  }
  const username = env.JIRA_USERNAME;
  const password = env.JIRA_PASSWORD;
  if (!username || !password) {
    throw new Error('JIRA_USERNAME and JIRA_PASSWORD environment variables are required when JIRA_AUTH_TYPE is "basic"');
  }
  return { baseUrl, authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` };
}

function resolveAuthType(env: NodeJS.ProcessEnv): AuthType {
  const configured = env.JIRA_AUTH_TYPE?.trim().toLowerCase();
  if (configured === 'pat' || configured === 'basic') return configured;
  if (configured) throw new Error('JIRA_AUTH_TYPE must be "pat" or "basic"');
  return env.JIRA_PAT ? 'pat' : 'basic';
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
      errorMessages?: string[];
      errors?: Record<string, string>;
      message?: string;
    };
    const messages: string[] = [...(body.errorMessages ?? [])];
    for (const [field, msg] of Object.entries(body.errors ?? {})) messages.push(`${field}: ${msg}`);
    if (body.message) messages.push(body.message);
    if (messages.length > 0) return messages.join('; ');
  } catch {
    // Jira Server returns HTML for some auth and proxy failures.
  }
  return `HTTP ${response.status}`;
}

async function send(path: string, init: { method: string; body?: unknown; accept?: string }): Promise<Response> {
  const config = getConfig();
  const headers: Record<string, string> = {
    Authorization: config.authorization,
    Accept: init.accept ?? 'application/json',
    // Required by Jira for state-changing requests that are not from a browser form.
    'X-Atlassian-Token': 'no-check',
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let response: Response;
    try {
      response = await fetch(`${config.baseUrl}${path}`, {
        method: init.method,
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
    } catch (error) {
      const reason = error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error);
      throw new Error(`Jira Server is unreachable at JIRA_BASE_URL (${reason})`);
    }
    if (response.ok) return response;
    if (response.status === 429 && attempt < MAX_RETRIES) {
      await delay(getBackoffDelay(attempt, response.headers.get('Retry-After')));
      continue;
    }
    throw new Error(`Jira API error ${response.status}: ${await parseErrorBody(response)}`);
  }
  throw new Error('Jira API: max retries exceeded');
}

/** Request a JSON endpoint. `path` is relative to JIRA_BASE_URL, e.g. `/rest/api/2/issue/KEY`. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await send(path, { method, body });
  if (response.status === 204) return {} as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
}

/** Download a binary resource relative to JIRA_BASE_URL. */
export async function download(path: string): Promise<Buffer> {
  const response = await send(path, { method: 'GET', accept: '*/*' });
  return Buffer.from(await response.arrayBuffer());
}

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d+$/;

/**
 * Accept an issue key or a browse URL from any Jira host
 * (for example a public URL pasted into chat) and return the issue key.
 */
export function parseIssueKey(value: string | undefined): string {
  const input = value?.trim() ?? '';
  if (ISSUE_KEY.test(input.toUpperCase())) return input.toUpperCase();
  const browse = /\/browse\/([A-Za-z][A-Za-z0-9_]*-\d+)(?:[/?#]|$)/.exec(input);
  if (browse) return browse[1].toUpperCase();
  const selected = /[?&]selectedIssue=([A-Za-z][A-Za-z0-9_]*-\d+)(?:[&#]|$)/.exec(input);
  if (selected) return selected[1].toUpperCase();
  throw new Error('Issue key is required (e.g., PROJ-123 or https://jira.example.com/browse/PROJ-123)');
}
