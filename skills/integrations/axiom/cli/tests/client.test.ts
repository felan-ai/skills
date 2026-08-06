import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatOutput,
  getResource,
  listDatasets,
  listResource,
  parseListLimit,
  parseOffset,
  parseQueryResultLimit,
  parseQueryTimeRange,
  runQuery,
  sanitizeError,
} from '../src/client';

const ENV_BACKUP = { ...process.env };
const TOKEN = 'axiom-test-token';
const EDGE = 'us-east-1.aws.edge';

function response(body: string, init: ResponseInit = {}): Response {
  return new Response(body, { status: 200, ...init });
}

beforeEach(() => {
  process.env.CUSTOMER_AXIOM_API_TOKEN = TOKEN;
  process.env.CUSTOMER_AXIOM_EDGE_SUBDOMAIN = EDGE;
});

afterEach(() => {
  process.env = { ...ENV_BACKUP };
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Axiom credentials and fixed endpoints', () => {
  it('requires both customer credentials and rejects arbitrary edge hosts', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    delete process.env.CUSTOMER_AXIOM_API_TOKEN;
    await expect(listDatasets(20, 0)).rejects.toThrow('CUSTOMER_AXIOM_API_TOKEN');

    process.env.CUSTOMER_AXIOM_API_TOKEN = TOKEN;
    process.env.CUSTOMER_AXIOM_EDGE_SUBDOMAIN = 'attacker.example';
    await expect(runQuery('logs', "['logs'] | where level == 'error'")).rejects.toThrow('supported regional edge subdomain');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses fixed control-plane paths, pagination, and Bearer authentication', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response('[{"id":"dashboard-1"}]'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listResource('dashboards', 2, 3)).resolves.toMatchObject({
      resource: 'dashboards',
      items: [{ id: 'dashboard-1' }],
      limit: 2,
      offset: 3,
      truncated: false,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.axiom.co/v2/dashboards?limit=2&offset=3',
      expect.objectContaining({
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${TOKEN}`,
        },
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('keeps non-paginated resource paths explicit and encodes selected identifiers', async () => {
    const fetchMock = vi.fn().mockImplementation(() => response('[{"id":"monitor-1"}]'));
    vi.stubGlobal('fetch', fetchMock);

    await listResource('monitors', 20, 0);
    await getResource('monitors', 'mon/secret');

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.axiom.co/v2/monitors');
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.axiom.co/v2/monitors/mon%2Fsecret');
  });

  it('retrieves dashboards through the provider UID endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response('{"uid":"dashboard-1"}'));
    vi.stubGlobal('fetch', fetchMock);

    await getResource('dashboards', 'dashboard/secret');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.axiom.co/v2/dashboards/uid/dashboard%2Fsecret',
    );
  });

  it.each([
    ['monitors', '/v2/monitors'],
    ['saved-queries', '/v2/apl-starred-queries?limit=2&offset=3'],
    ['views', '/v2/views'],
    ['notifiers', '/v2/notifiers'],
  ] as const)('uses the fixed %s list endpoint', async (resource, expectedPath) => {
    const fetchMock = vi.fn().mockResolvedValue(response('[]'));
    vi.stubGlobal('fetch', fetchMock);

    await listResource(resource, 2, 3);

    expect(fetchMock.mock.calls[0][0]).toBe(`https://api.axiom.co${expectedPath}`);
  });

  it.each([
    ['monitors', '/v2/monitors/monitor-1'],
    ['saved-queries', '/v2/apl-starred-queries/query-1'],
    ['views', '/v2/views/view-1'],
    ['notifiers', '/v2/notifiers/notifier-1'],
  ] as const)('uses the fixed %s detail endpoint', async (resource, expectedPath) => {
    const fetchMock = vi.fn().mockResolvedValue(response('{}'));
    vi.stubGlobal('fetch', fetchMock);

    await getResource(resource, resource === 'monitors' ? 'monitor-1'
      : resource === 'saved-queries' ? 'query-1'
        : resource === 'views' ? 'view-1' : 'notifier-1');

    expect(fetchMock.mock.calls[0][0]).toBe(`https://api.axiom.co${expectedPath}`);
  });
});

describe('bounded APL queries', () => {
  it('uses the configured edge and returns the effective dataset and range', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(JSON.stringify({
      datasetNames: ['customer-logs'],
      matches: [{ _time: '2026-08-05T00:00:00Z' }, { _time: '2026-08-05T00:01:00Z' }],
    })));
    vi.stubGlobal('fetch', fetchMock);

    await expect(runQuery(
      'customer-logs',
      "['customer-logs'] | where status == 'error'",
      'now-1h',
      'now',
      '2',
    )).resolves.toMatchObject({
      dataset: 'customer-logs',
      startTime: 'now-1h',
      endTime: 'now',
      resultLimit: 2,
      truncated: false,
      result: { matches: expect.any(Array) },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://us-east-1.aws.edge.axiom.co/v1/query/_apl?format=tabular',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${TOKEN}`,
          'Content-Type': 'application/json',
        },
      }),
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      apl: "['customer-logs'] | where status == 'error'",
      startTime: 'now-1h',
      endTime: 'now',
      defaultLimit: 2,
    });
  });

  it('enforces query input and result bounds', () => {
    expect(() => parseQueryResultLimit('0')).toThrow('from 1 to 1000');
    expect(() => parseQueryResultLimit('1001')).toThrow('from 1 to 1000');
    expect(() => parseQueryTimeRange('now-8d', 'now')).toThrow('must not exceed 7 days');
    expect(() => parseQueryTimeRange('now', 'now-1m')).toThrow('after the start time');
    expect(() => parseQueryTimeRange('invalid', 'now')).toThrow('RFC3339');
  });

  it('requires the selected dataset as the APL source and verifies the provider result', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(JSON.stringify({
      datasetNames: ['other-logs'],
      matches: [],
    })));
    vi.stubGlobal('fetch', fetchMock);

    await expect(runQuery('customer-logs', "['other-logs']", 'now-1h', 'now', '2'))
      .rejects.toThrow('--apl must start with the selected --dataset');
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(runQuery('customer-logs', "['customer-logs'] | join ['other-logs']", 'now-1h', 'now', '2'))
      .rejects.toThrow('dataset did not match --dataset');
  });

  it('truncates returned rows to the requested result limit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(JSON.stringify({
      datasetNames: ['customer-logs'],
      matches: [{ id: 1 }, { id: 2 }, { id: 3 }],
    }))));

    await expect(runQuery('customer-logs', "['customer-logs']", 'now-1h', 'now', '2'))
      .resolves.toMatchObject({
        resultLimit: 2,
        truncated: true,
        result: { matches: [{ id: 1 }, { id: 2 }] },
      });
  });

  it('truncates tabular columns across tables to the requested result limit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(JSON.stringify({
      datasetNames: ['customer-logs'],
      tables: [
        { columns: [[1, 2, 3], ['a', 'b', 'c']] },
        { columns: [[4, 5], ['d', 'e']] },
      ],
    }))));

    await expect(runQuery('customer-logs', "['customer-logs']", 'now-1h', 'now', '4'))
      .resolves.toMatchObject({
        resultLimit: 4,
        truncated: true,
        result: {
          tables: [
            { columns: [[1, 2, 3], ['a', 'b', 'c']] },
            { columns: [[4], ['d']] },
          ],
        },
      });
  });
});

describe('bounded and sanitized failures', () => {
  it('does not expose provider bodies or credentials in HTTP errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      response(`provider body ${TOKEN}`, { status: 403 }),
    ));

    await expect(listDatasets(20, 0)).rejects.toThrow('Axiom API request failed (HTTP 403)');
    await expect(listDatasets(20, 0)).rejects.not.toThrow(TOKEN);
  });

  it('rejects oversized responses and removes credential-shaped output fields', () => {
    expect(formatOutput({ apiKey: TOKEN, value: 'safe' })).toBe('{\n  "value": "safe"\n}\n');
    expect(formatOutput({ secretHeaders: { Authorization: TOKEN }, message: `value ${TOKEN}` })).toBe(
      '{\n  "message": "value [redacted]"\n}\n',
    );
    const output = formatOutput({ data: 'x'.repeat(200_000) });
    expect(output).toBe('{"error":"Axiom response exceeded the output limit"}\n');
  });

  it('never includes raw arguments in sanitized errors', () => {
    expect(sanitizeError(new Error('failure'), TOKEN)).toEqual({
      error: 'Axiom command failed',
    });
  });

  it('aborts hanging requests after eight seconds', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    })));

    const request = listDatasets(20, 0);
    const rejection = expect(request).rejects.toThrow('timed out after 8 seconds');
    await vi.advanceTimersByTimeAsync(8_000);
    await rejection;
  });
});

describe('option bounds', () => {
  it('validates pagination limits', () => {
    expect(parseListLimit(undefined)).toBe(20);
    expect(parseListLimit('100')).toBe(100);
    expect(parseOffset('0')).toBe(0);
    expect(() => parseListLimit('101')).toThrow('from 1 to 100');
    expect(() => parseListLimit('1.5')).toThrow('from 1 to 100');
    expect(() => parseOffset('-1')).toThrow('non-negative integer');
  });
});
