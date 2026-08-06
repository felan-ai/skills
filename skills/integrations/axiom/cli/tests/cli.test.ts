import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HELP, runCommand } from '../src/cli';

beforeEach(() => {
  process.env.CUSTOMER_AXIOM_API_TOKEN = 'axiom-test-token';
  process.env.CUSTOMER_AXIOM_EDGE_SUBDOMAIN = 'us-east-1.aws.edge';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Axiom command allowlist', () => {
  it('documents only the fixed read surface', () => {
    expect(HELP).toContain('datasets list');
    expect(HELP).toContain('dashboards get');
    expect(HELP).toContain('returned name');
    expect(HELP).toContain('no arbitrary URL');
    expect(HELP).not.toContain('delete');
    expect(HELP).not.toContain('create');
  });

  it('rejects mutations, generic request options, and positional identifiers', async () => {
    await expect(runCommand(['dashboards', 'delete', '--id', 'dash-1'])).rejects.toThrow('Unknown dashboards operation');
    await expect(runCommand(['dashboards', 'list', '--url', 'https://attacker.example'])).rejects.toThrow('Unknown option');
    await expect(runCommand(['dashboards', 'get', 'dash-1'])).rejects.toThrow('A resource and list/get operation');
  });
});
