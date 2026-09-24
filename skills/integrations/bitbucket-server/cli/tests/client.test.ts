import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getConfig, request, requestText, validateProjectKey, validateRepoSlug } from '../src/client';

const OLD_ENV = { ...process.env };

function response(init: { ok: boolean; status: number; text?: string; json?: unknown; retryAfter?: string }): Response {
  return {
    ok: init.ok,
    status: init.status,
    headers: { get: () => init.retryAfter ?? null },
    text: () => Promise.resolve(init.text ?? ''),
    json: () => Promise.resolve(init.json ?? {}),
  } as unknown as Response;
}

beforeEach(() => {
  process.env.BITBUCKET_SERVER_API_BASE_URL = 'https://bitbucket.example.com/context/rest/api/1.0/';
  process.env.BITBUCKET_SERVER_TOKEN = 'test-token';
});

afterEach(() => {
  process.env = { ...OLD_ENV };
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('getConfig', () => {
  it('requires the API base URL and token', () => {
    delete process.env.BITBUCKET_SERVER_API_BASE_URL;
    expect(() => getConfig()).toThrow('BITBUCKET_SERVER_API_BASE_URL');
    process.env.BITBUCKET_SERVER_API_BASE_URL = 'https://bitbucket.example.com/rest/api/1.0';
    delete process.env.BITBUCKET_SERVER_TOKEN;
    expect(() => getConfig()).toThrow('BITBUCKET_SERVER_TOKEN');
  });

  it('rejects non-http base URLs and trims trailing slashes', () => {
    process.env.BITBUCKET_SERVER_API_BASE_URL = 'file:///etc';
    expect(() => getConfig()).toThrow('absolute http(s) URL');
    process.env.BITBUCKET_SERVER_API_BASE_URL = 'https://bitbucket.example.com/context/rest/api/1.0/';
    expect(getConfig().apiBaseUrl).toBe('https://bitbucket.example.com/context/rest/api/1.0');
  });
});

describe('request', () => {
  it('sends Bearer auth to the configured base URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ ok: true, status: 200, text: '{"size":0}' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(request('GET', '/repos?limit=1')).resolves.toEqual({ size: 0 });
    expect(fetchMock).toHaveBeenCalledWith('https://bitbucket.example.com/context/rest/api/1.0/repos?limit=1', expect.objectContaining({
      method: 'GET',
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
    }));
  });

  it('retries 429 responses', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ ok: false, status: 429, retryAfter: '0' }))
      .mockResolvedValueOnce(response({ ok: true, status: 200, text: '{}' }));
    vi.stubGlobal('fetch', fetchMock);
    await request('GET', '/repos');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('surfaces Bitbucket error messages without the token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      ok: false, status: 409, json: { errors: [{ message: 'You are attempting to modify a pull request based on out-of-date information.' }] },
    })));
    const error = await request('PUT', '/x', {}).catch((e: Error) => e);
    expect(String(error)).toContain('409');
    expect(String(error)).toContain('out-of-date');
    expect(String(error)).not.toContain('test-token');
  });

  it('reports an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(request('GET', '/repos')).rejects.toThrow('unreachable');
  });

  it('reads text endpoints', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ ok: true, status: 200, text: 'diff --git a b' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(requestText('/p.diff')).resolves.toBe('diff --git a b');
    expect(fetchMock.mock.calls[0][1].headers.Accept).toBe('text/plain');
  });
});

describe('validation', () => {
  it('accepts Bitbucket repository slugs and project keys', () => {
    expect(validateRepoSlug(' my.repo-name_2 ')).toBe('my.repo-name_2');
    expect(validateProjectKey('PROJ')).toBe('PROJ');
    expect(validateProjectKey('~jdoe')).toBe('~jdoe');
  });

  it('rejects path-like values', () => {
    expect(() => validateRepoSlug('')).toThrow('Repository slug');
    expect(() => validateRepoSlug('repo/../x')).toThrow('Repository slug');
    expect(() => validateProjectKey('PROJ/repos')).toThrow('Project key');
  });
});
