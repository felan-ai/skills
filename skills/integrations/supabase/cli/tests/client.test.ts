import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { executeReadOnlyQuery } from '../src/client';

const ENV_BACKUP = { ...process.env };
const PROJECT_REF = 'abcdefghijklmnopqrst';
const ACCESS_TOKEN = 'test-access-token';

function response(body: string, init: ResponseInit = {}): Response {
  return new Response(body, { status: 200, ...init });
}

beforeEach(() => {
  process.env.CUSTOMER_SUPABASE_ACCESS_TOKEN = ACCESS_TOKEN;
  process.env.CUSTOMER_SUPABASE_PROJECT_REF = PROJECT_REF;
});

afterEach(() => {
  process.env = { ...ENV_BACKUP };
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('credentials and request format', () => {
  it('requires the access token without exposing other credentials', async () => {
    delete process.env.CUSTOMER_SUPABASE_ACCESS_TOKEN;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(executeReadOnlyQuery('SELECT 1')).rejects.toThrow(
      'CUSTOMER_SUPABASE_ACCESS_TOKEN is required',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires a valid 20-character lowercase alphanumeric project ref', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    for (const projectRef of ['', 'short', 'ABCDEFGHIJKLMNOPQRST', 'abcdefghijklmnopqrs-']) {
      process.env.CUSTOMER_SUPABASE_PROJECT_REF = projectRef;
      await expect(executeReadOnlyQuery('SELECT 1')).rejects.toThrow(
        projectRef === ''
          ? 'CUSTOMER_SUPABASE_PROJECT_REF is required'
          : 'CUSTOMER_SUPABASE_PROJECT_REF must be 20 lowercase alphanumeric characters',
      );
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts only to the fixed read-only endpoint with Bearer auth and JSON query body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response('{"rows":[{"id":1}]}'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(executeReadOnlyQuery('SELECT id FROM users')).resolves.toEqual({
      rows: [{ id: 1 }],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query/read-only`,
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: 'SELECT id FROM users' }),
        signal: expect.any(AbortSignal),
      }),
    );
  });
});

describe('response bounds and sanitized errors', () => {
  it('rejects a declared response above 32 KiB', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response('{}', { headers: { 'content-length': String(32 * 1024 + 1) } }),
      ),
    );

    await expect(executeReadOnlyQuery('SELECT 1')).rejects.toThrow(
      'Supabase response exceeds 32 KiB',
    );
  });

  it('rejects an actual response above 32 KiB', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response('x'.repeat(32 * 1024 + 1))));

    await expect(executeReadOnlyQuery('SELECT 1')).rejects.toThrow(
      'Supabase response exceeds 32 KiB',
    );
  });

  it('does not include provider bodies in HTTP errors', async () => {
    const providerBody = `provider detail containing ${ACCESS_TOKEN}`;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(response(providerBody, { status: 403 })),
    );

    let message = '';
    try {
      await executeReadOnlyQuery('SELECT 1');
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toBe('Supabase API request failed (HTTP 403)');
    expect(message).not.toContain(providerBody);
    expect(message).not.toContain(ACCESS_TOKEN);
  });

  it('returns stable errors for invalid JSON and network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response('not-json')));
    await expect(executeReadOnlyQuery('SELECT 1')).rejects.toThrow(
      'Supabase returned invalid JSON',
    );

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('socket secret detail')));
    await expect(executeReadOnlyQuery('SELECT 1')).rejects.toThrow(
      'Supabase request failed',
    );
  });

  it('aborts the request after eight seconds', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => Promise.resolve(new Response(
        new ReadableStream({
          start(controller) {
            init?.signal?.addEventListener('abort', () => {
              controller.error(new DOMException('aborted', 'AbortError'));
            });
          },
        }),
      ))),
    );

    const request = executeReadOnlyQuery('SELECT 1');
    const rejection = expect(request).rejects.toThrow(
      'Supabase request timed out after 8 seconds',
    );
    await vi.advanceTimersByTimeAsync(8_000);
    await rejection;
  });
});
