import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getConfig, parseIssueKey, request, download } from '../src/client';

const OLD_ENV = { ...process.env };

function json(body: unknown): { ok: true; status: number; text: () => Promise<string> } {
  return {
    ok: true,
    status: 200,
    text: () => Promise.resolve(JSON.stringify(body)),
  } as any;
}

beforeEach(() => {
  process.env.JIRA_BASE_URL = 'https://jira.example.com';
  process.env.JIRA_AUTH_TYPE = 'pat';
  process.env.JIRA_PAT = 'test-pat';
  delete process.env.JIRA_USERNAME;
  delete process.env.JIRA_PASSWORD;
});

afterEach(() => {
  process.env = { ...OLD_ENV };
  vi.restoreAllMocks();
});

describe('getConfig', () => {
  it('requires JIRA_BASE_URL', () => {
    delete process.env.JIRA_BASE_URL;
    expect(() => getConfig()).toThrow('JIRA_BASE_URL');
  });

  it('requires JIRA_BASE_URL to be an absolute http(s) URL', () => {
    process.env.JIRA_BASE_URL = 'not-a-url';
    expect(() => getConfig()).toThrow('absolute http(s) URL');
    process.env.JIRA_BASE_URL = 'ftp://jira.example.com';
    expect(() => getConfig()).toThrow('absolute http(s) URL');
  });

  it('strips trailing slashes from base URL', () => {
    process.env.JIRA_BASE_URL = 'https://jira.example.com///';
    const config = getConfig();
    expect(config.baseUrl).toBe('https://jira.example.com');
  });

  it('uses PAT auth when JIRA_AUTH_TYPE is pat and JIRA_PAT is set', () => {
    process.env.JIRA_AUTH_TYPE = 'pat';
    process.env.JIRA_PAT = 'my-pat';
    const config = getConfig();
    expect(config.authorization).toBe('Bearer my-pat');
  });

  it('requires JIRA_PAT when JIRA_AUTH_TYPE is pat', () => {
    process.env.JIRA_AUTH_TYPE = 'pat';
    delete process.env.JIRA_PAT;
    expect(() => getConfig()).toThrow('JIRA_PAT');
  });

  it('uses basic auth when JIRA_AUTH_TYPE is basic', () => {
    process.env.JIRA_AUTH_TYPE = 'basic';
    process.env.JIRA_USERNAME = 'user';
    process.env.JIRA_PASSWORD = 'pass';
    const config = getConfig();
    expect(config.authorization).toBe(`Basic ${Buffer.from('user:pass').toString('base64')}`);
  });

  it('requires JIRA_USERNAME and JIRA_PASSWORD when JIRA_AUTH_TYPE is basic', () => {
    process.env.JIRA_AUTH_TYPE = 'basic';
    delete process.env.JIRA_USERNAME;
    expect(() => getConfig()).toThrow('JIRA_USERNAME and JIRA_PASSWORD');
  });

  it('defaults to PAT auth if JIRA_PAT is set and JIRA_AUTH_TYPE is not specified', () => {
    delete process.env.JIRA_AUTH_TYPE;
    process.env.JIRA_PAT = 'my-pat';
    const config = getConfig();
    expect(config.authorization).toBe('Bearer my-pat');
  });

  it('defaults to basic auth if JIRA_AUTH_TYPE is not specified and JIRA_PAT is not set', () => {
    delete process.env.JIRA_AUTH_TYPE;
    delete process.env.JIRA_PAT;
    process.env.JIRA_USERNAME = 'user';
    process.env.JIRA_PASSWORD = 'pass';
    const config = getConfig();
    expect(config.authorization).toBe(`Basic ${Buffer.from('user:pass').toString('base64')}`);
  });

  it('rejects invalid JIRA_AUTH_TYPE', () => {
    process.env.JIRA_AUTH_TYPE = 'oauth';
    expect(() => getConfig()).toThrow('must be "pat" or "basic"');
  });
});

describe('parseIssueKey', () => {
  it('accepts a valid issue key', () => {
    expect(parseIssueKey('PROJ-123')).toBe('PROJ-123');
    expect(parseIssueKey('A-1')).toBe('A-1');
    expect(parseIssueKey('MY_PROJ-999')).toBe('MY_PROJ-999');
  });

  it('extracts issue key from a browse URL', () => {
    expect(parseIssueKey('https://jira.example.com/browse/PROJ-456')).toBe('PROJ-456');
    expect(parseIssueKey('https://jira.example.com/browse/PROJ-456?comment=789')).toBe('PROJ-456');
    expect(parseIssueKey('https://jira.example.com/browse/PROJ-456#comment-789')).toBe('PROJ-456');
    expect(parseIssueKey('http://internal/browse/MY-1')).toBe('MY-1');
  });

  it('normalizes lowercase keys and board links', () => {
    expect(parseIssueKey('proj-123')).toBe('PROJ-123');
    expect(parseIssueKey('https://jira.example.com/secure/RapidBoard.jspa?rapidView=1&selectedIssue=PROJ-9')).toBe('PROJ-9');
  });

  it('rejects invalid issue keys', () => {
    expect(() => parseIssueKey('invalid')).toThrow('Issue key is required');
    expect(() => parseIssueKey('')).toThrow('Issue key is required');
    expect(() => parseIssueKey('123-PROJ')).toThrow('Issue key is required');
  });
});

describe('request', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('sends a JSON request with Authorization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify({ key: 'PROJ-1' })),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await request('GET', '/rest/api/2/issue/PROJ-1');

    expect(fetchMock).toHaveBeenCalledWith('https://jira.example.com/rest/api/2/issue/PROJ-1', expect.objectContaining({
      method: 'GET',
      headers: expect.objectContaining({
        Authorization: 'Bearer test-pat',
        'X-Atlassian-Token': 'no-check',
      }),
    }));
  });

  it('throws when Jira is unreachable', async () => {
    const networkError = new Error('Network error');
    (networkError as any).cause = new Error('Connection refused');
    const fetchMock = vi.fn().mockRejectedValue(networkError);
    vi.stubGlobal('fetch', fetchMock);

    await expect(request('GET', '/rest/api/2/issue/PROJ-1')).rejects.toThrow('unreachable at JIRA_BASE_URL');
  });

  it('retries on 429 (rate limit)', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: { get: () => '0' },
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(JSON.stringify({ key: 'PROJ-1' })),
      } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    const result = await request<{ key: string }>('GET', '/rest/api/2/issue/PROJ-1');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.key).toBe('PROJ-1');
  });

  it('throws on non-OK response after exhausting retries', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValue({
        ok: false,
        status: 404,
        headers: { get: () => null },
        json: () => Promise.resolve({ errorMessages: ['Not found'] }),
      } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(request('GET', '/rest/api/2/issue/PROJ-999')).rejects.toThrow('404');
    await expect(request('GET', '/rest/api/2/issue/PROJ-999')).rejects.toThrow('Not found');
  });

  it('returns empty object on 204 No Content', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      text: () => Promise.resolve(''),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    const result = await request('PUT', '/rest/api/2/issue/PROJ-1', { fields: {} });

    expect(result).toEqual({});
  });

  it('includes request body in state-changing operations', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify({ id: 'comment-123' })),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await request('POST', '/rest/api/2/issue/PROJ-1/comment', { body: 'test comment' });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({ body: 'test comment' }),
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    );
  });
});

describe('download', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('downloads binary content', async () => {
    const buffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // PNG magic
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      arrayBuffer: () => Promise.resolve(buffer),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    const result = await download('/rest/api/2/attachment/12345');

    expect(result).toEqual(buffer);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ headers: expect.objectContaining({ Accept: '*/*' }) }),
    );
  });
});
