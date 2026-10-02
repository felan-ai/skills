import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HELP, runCommand } from '../src/cli';

beforeEach(() => {
  process.env.CUSTOMER_POSTHOG_ACCESS_TOKEN = 'test-token';
  process.env.CUSTOMER_POSTHOG_SUBDOMAIN = 'us';
  process.env.CUSTOMER_POSTHOG_PROJECT_ID = '42';
});

afterEach(() => vi.restoreAllMocks());

describe('command allowlist', () => {
  it('documents only bounded reads and customer environment values', () => {
    expect(HELP).toContain('errors events');
    expect(HELP).toContain('CUSTOMER_POSTHOG_PROJECT_ID');
    expect(HELP).toContain('fixed read operations');
    expect(HELP).not.toContain('delete');
    expect(HELP).not.toContain('request --');
  });

  it('rejects mutations, arbitrary request options, and unexpected command arguments', async () => {
    await expect(runCommand(['dashboards', 'delete', '--id', 'x'])).rejects.toThrow('Unknown dashboards operation');
    await expect(runCommand(['dashboards', 'list', '--url', 'https://evil.example'])).rejects.toThrow('Unknown option');
    await expect(runCommand(['query', '--hogql', 'SELECT 1', '--method', 'DELETE'])).rejects.toThrow('Unknown option');
    await expect(runCommand(['errors', 'list', 'unexpected'])).rejects.toThrow('Unknown command');
    await expect(runCommand(['logs', 'query', '--logql', '{x="y"}', '--project', '99'])).rejects.toThrow('Unknown option');
    await expect(runCommand(['dashboards', 'list', '--__proto__', 'ignored'])).rejects.toThrow('Unknown option');
  });

  it('routes structured log options and rejects obsolete LogQL', async () => {
    const fetchMock = vi.fn().mockImplementation(() => new Response('{"results":[]}'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(runCommand(['logs', 'query', '--logql', '{service_name="api"}'])).rejects.toThrow('Unknown option');
    await expect(runCommand(['logs', 'query'])).rejects.toThrow('--service');
    expect(fetchMock).not.toHaveBeenCalled();
    await runCommand(['logs', 'query', '--service', 'api', '--severity', 'error,fatal', '--search', 'checkout', '--limit', '20']);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).query).toMatchObject({
      serviceNames: ['api'], severityLevels: ['error', 'fatal'], searchTerm: 'checkout', limit: 20,
    });
    expect(HELP).not.toContain('--logql');
    expect(HELP).toContain('--service');
  });

  it('supports opaque IDs beginning with dashes without allowing extra options', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"id":"ok"}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await runCommand(['insights', 'get', '--id=--opaque-id']);
    expect(fetchMock.mock.calls[0][0]).toBe('https://us.posthog.com/api/projects/42/insights/--opaque-id/');
  });

  it('validates HogQL before the provider request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(runCommand(['query', '--hogql', 'DROP TABLE events'])).rejects.toThrow('SELECT or WITH');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
