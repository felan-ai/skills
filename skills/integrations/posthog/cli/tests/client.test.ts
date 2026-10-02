import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatOutput,
  getErrorEvents,
  getResource,
  listResource,
  parseListLimit,
  parseOffset,
  parseTimeRange,
  queryHogQL,
  queryLogs,
  sanitizeError,
} from '../src/client';

const OLD_ENV = { ...process.env };
const TOKEN = 'customer-posthog-test-token';

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), { status: 200, ...init });
}

beforeEach(() => {
  process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN = TOKEN;
  process.env.CUSTOMER_POSTHOG_SUBDOMAIN = 'eu.i';
  process.env.CUSTOMER_POSTHOG_PROJECT_ID = '42';
});

afterEach(() => {
  process.env = { ...OLD_ENV };
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('credentials and endpoint boundary', () => {
  it('requires customer OAuth, an allowlisted Cloud subdomain, and a selected numeric project', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    delete process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN;
    await expect(listResource('dashboards', 10, 0)).rejects.toThrow('CUSTOMER_POSTHOG_ACCESS_TOKEN');
    process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN = TOKEN;
    process.env.CUSTOMER_POSTHOG_SUBDOMAIN = 'attacker.example';
    await expect(listResource('dashboards', 10, 0)).rejects.toThrow('us, us.i, eu, or eu.i');
    process.env.CUSTOMER_POSTHOG_SUBDOMAIN = 'eu';
    process.env.CUSTOMER_POSTHOG_PROJECT_ID = '42?next=1';
    await expect(listResource('dashboards', 10, 0)).rejects.toThrow('numeric project ID');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the configured selected project, fixed resource paths, and Bearer token', async () => {
    const fetchMock = vi.fn().mockImplementation(() => json({ results: [{ id: 'd/1' }], next: 'next-page' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(listResource('dashboards', 10, 3)).resolves.toMatchObject({ truncated: true });
    await getResource('insights', 'insight with spaces');
    expect(fetchMock.mock.calls[0][0]).toBe('https://eu.i.posthog.com/api/projects/42/dashboards/?limit=10&offset=3');
    expect(fetchMock.mock.calls[1][0]).toBe('https://eu.i.posthog.com/api/projects/42/insights/insight%20with%20spaces/');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ headers: { Authorization: `Bearer ${TOKEN}` } });
    expect(fetchMock.mock.calls[0][1]).not.toHaveProperty('method');
  });

  it('keeps alert endpoints fixed and encodes opaque identifiers', async () => {
    const fetchMock = vi.fn().mockImplementation(() => json({ results: [] }));
    vi.stubGlobal('fetch', fetchMock);
    await listResource('alerts', 20, 0);
    await getResource('alerts', 'alert/name');
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://eu.i.posthog.com/api/projects/42/logs/alerts/?limit=20&offset=0',
      'https://eu.i.posthog.com/api/projects/42/logs/alerts/alert%2Fname/',
    ]);
  });

  it('accepts non-UUID opaque identifiers while rejecting control characters and excessive length', async () => {
    const fetchMock = vi.fn().mockImplementation(() => json({ id: 'opaque' }));
    vi.stubGlobal('fetch', fetchMock);
    await getResource('insights', '--external-id/one');
    expect(fetchMock.mock.calls[0][0]).toBe('https://eu.i.posthog.com/api/projects/42/insights/--external-id%2Fone/');
    await expect(getResource('insights', `x${'a'.repeat(512)}`)).rejects.toThrow('size limit');
    await expect(getResource('insights', 'bad\nidentifier')).rejects.toThrow('size limit');
  });
});

describe('fixed query surfaces and bounds', () => {
  it('posts a limited HogQL query only to the project query endpoint', async () => {
    const fetchMock = vi.fn().mockImplementation(() => json({ results: [{ event: 'checkout' }, { event: 'done' }] }));
    vi.stubGlobal('fetch', fetchMock);
    await queryHogQL('SELECT event FROM events', '1');
    expect(fetchMock.mock.calls[0][0]).toBe('https://eu.i.posthog.com/api/projects/42/query/');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      query: { kind: 'HogQLQuery', query: 'SELECT * FROM (SELECT event FROM events) AS felan_query LIMIT 1' },
    });
    await expect(queryHogQL('SELECT event FROM events', '1')).resolves.toMatchObject({ result: { results: [{ event: 'checkout' }] } });
  });

  it('posts scoped native log queries and bounds returned entries', async () => {
    const fetchMock = vi.fn().mockImplementation(() => json({ results: [{ body: 'a' }, { body: 'b' }, { body: 'c' }] }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await queryLogs('api', '2026-09-22T00:00:00Z', '2026-09-22T00:05:00Z', '2', 'error,fatal,error', 'checkout') as any;
    expect(fetchMock.mock.calls[0][0]).toBe('https://eu.i.posthog.com/api/projects/42/logs/query/');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` } });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ query: {
      serviceNames: ['api'], severityLevels: ['error', 'fatal'], searchTerm: 'checkout', limit: 2,
      dateRange: { date_from: '2026-09-22T00:00:00.000Z', date_to: '2026-09-22T00:05:00.000Z' },
    } });
    expect(result.result.results).toEqual([{ body: 'a' }, { body: 'b' }]);
  });

  it('rejects invalid log filters and bounds before requesting', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    for (const service of ['', '  ', 'bad\nservice', 'x'.repeat(513)]) {
      await expect(queryLogs(service)).rejects.toThrow('--service');
    }
    for (const severity of ['', 'ERROR', 'error,', 'unknown']) {
      await expect(queryLogs('api', undefined, undefined, undefined, severity)).rejects.toThrow('--severity');
    }
    await expect(queryLogs('api', 'now-8d', 'now')).rejects.toThrow('not exceed 7 days');
    await expect(queryLogs('api', 'now', 'now-1h')).rejects.toThrow('after start');
    await expect(queryLogs('api', 'invalid')).rejects.toThrow('timestamps');
    await expect(queryLogs('api', undefined, undefined, '1001')).rejects.toThrow('--limit');
    await expect(queryLogs('api', undefined, undefined, '0')).rejects.toThrow('--limit');
    await expect(queryLogs('api', undefined, undefined, undefined, undefined, '')).rejects.toThrow('--search');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses bounded defaults without adding optional log filters', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-22T00:15:00Z'));
    const fetchMock = vi.fn().mockImplementation(() => json({ results: [] }));
    vi.stubGlobal('fetch', fetchMock);
    await queryLogs('api');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ query: {
      serviceNames: ['api'], limit: 100,
      dateRange: { date_from: '2026-09-22T00:00:00.000Z', date_to: '2026-09-22T00:15:00.000Z' },
    } });
  });

  it('limits error sample count and permits only known context groups', async () => {
    const fetchMock = vi.fn().mockImplementation(() => json({ results: Array.from({ length: 25 }, (_, id) => ({ id })) }));
    vi.stubGlobal('fetch', fetchMock);
    await getErrorEvents('issue-not-a-uuid', undefined, undefined, 'exception,stacktrace', '20');
    expect(fetchMock.mock.calls[0][0]).toBe('https://eu.i.posthog.com/api/projects/42/error_tracking/query/issue_events/');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      issueId: 'issue-not-a-uuid', limit: 20, include: ['exception', 'stacktrace'], filterTestAccounts: true,
    });
    const boundedEvents = await getErrorEvents('issue-not-a-uuid', undefined, undefined, 'exception', '20') as any;
    expect(boundedEvents.results).toHaveLength(20);
    await expect(getErrorEvents('issue', undefined, undefined, 'secret')).rejects.toThrow('unsupported context group');
    await expect(getErrorEvents('issue', undefined, undefined, undefined, '21')).rejects.toThrow('--limit');
  });

  it('validates list pagination', () => {
    expect(parseListLimit()).toBe(20);
    expect(parseListLimit('100')).toBe(100);
    expect(parseOffset('0')).toBe(0);
    expect(() => parseListLimit('101')).toThrow('--limit');
    expect(() => parseOffset('-1')).toThrow('--offset');
  });
});

describe('safe errors, output and request boundaries', () => {
  it('sanitizes HTTP failures and bounds rate-limit retry context', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Response(`provider body ${TOKEN}`, {
      status: 429, headers: { 'retry-after': '999' },
    })));
    await expect(listResource('dashboards', 10, 0)).rejects.toThrow('HTTP 429');
    await expect(listResource('dashboards', 10, 0)).rejects.not.toThrow(TOKEN);
    await expect(listResource('dashboards', 10, 0)).rejects.toMatchObject({ retryAfter: 300 });
  });

  it('retains only bounded sanitized provider error fields', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => json({
      code: 'feature_flag_required', detail: `denied ${TOKEN} Bearer another-secret`,
      error: 'x'.repeat(1000), headers: { Authorization: TOKEN }, credentials: TOKEN, arbitrary: 'private',
    }, { status: 403 })));
    try {
      await queryLogs('api');
      expect.fail('Expected denial');
    } catch (error) {
      const output = sanitizeError(error, 'logs') as any;
      expect(output).toMatchObject({ error: 'PostHog logs failed', statusCode: 403,
        providerError: { code: 'feature_flag_required', detail: 'denied [redacted] Bearer [redacted]' } });
      expect(output.providerError.error).toHaveLength(512);
      expect(JSON.stringify(output)).not.toMatch(/customer-posthog-test-token|another-secret|arbitrary|credentials|Authorization/);
    }
  });

  it('rejects oversized responses and removes credential-shaped fields and exact token values', () => {
    expect(formatOutput({ accessToken: TOKEN, safe: `saw ${TOKEN}` })).toBe('{\n  "safe": "saw [redacted]"\n}\n');
    const tabular = formatOutput({
      columns: ['event', 'password'],
      results: [['checkout', 'secret-result']],
      rows: [['checkout', 'secret-row']],
      matches: [['checkout', 'secret-match']],
    });
    expect(tabular)
      .toContain('[redacted]');
    expect(tabular).not.toMatch(/secret-(result|row|match)/u);
    const oversized = formatOutput({ data: 'x'.repeat(140_000) });
    expect(oversized).toContain('output limit');
  });

  it('rejects oversized declared and streamed provider responses', async () => {
    const declared = new Response('ignored', { headers: { 'content-length': String(128 * 1024 + 1) } });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(declared));
    await expect(listResource('dashboards', 10, 0)).rejects.toThrow('response exceeds 128 KiB');

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(128 * 1024));
        controller.enqueue(new Uint8Array(1));
        controller.close();
      },
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(stream)));
    await expect(listResource('dashboards', 10, 0)).rejects.toThrow('response exceeds 128 KiB');
  });

  it('returns stable errors without provider response bodies or raw arguments', () => {
    expect(sanitizeError(new Error('provider response with secret'), '--hogql')).toEqual({ error: 'PostHog command failed' });
    expect(sanitizeError({ statusCode: 429 }, 'query')).toEqual({ error: 'PostHog query failed' });
  });

  it('times out after eight seconds', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    })));
    const pending = listResource('dashboards', 10, 0);
    const rejection = expect(pending).rejects.toThrow('timed out after 8 seconds');
    await vi.advanceTimersByTimeAsync(8_000);
    await rejection;
  });
});
