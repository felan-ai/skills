import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as commands from '../src/commands';
import { handleCommand, parseArgs } from '../src/cli';

beforeEach(() => {
  vi.spyOn(commands, 'createIssue').mockResolvedValue({ key: 'PROJ-1', id: '1' });
  vi.spyOn(commands, 'searchIssues').mockResolvedValue({ issues: [], total: 0, maxResults: 20, startAt: 0 });
});

afterEach(() => vi.restoreAllMocks());

describe('cli', () => {
  it('separates flags from positionals', () => {
    expect(parseArgs(['issue', 'get', '--fields', 'summary', 'PROJ-1'])).toEqual({
      positionals: ['issue', 'get', 'PROJ-1'],
      flags: new Map([['--fields', 'summary']]),
    });
    expect(() => parseArgs(['issue', 'get', '--nope', 'x'])).toThrow('Unknown option');
  });

  it('creates an issue without a description when only --fields follows', async () => {
    await handleCommand(['issue', 'create', 'PROJ', 'Bug', 'Broken', '--fields', '{"labels":["qa"]}']);
    expect(commands.createIssue).toHaveBeenCalledWith({
      project: { key: 'PROJ' }, issuetype: { name: 'Bug' }, summary: 'Broken', labels: ['qa'],
    });
  });

  it('requires summary and a JSON object for --fields', async () => {
    await expect(handleCommand(['issue', 'create', 'PROJ', 'Bug'])).rejects.toThrow('summary is required');
    await expect(handleCommand(['issue', 'create', 'PROJ', 'Bug', 'S', '--fields', '[1]'])).rejects.toThrow('JSON object');
  });

  it('validates numeric paging flags', async () => {
    await expect(handleCommand(['issue', 'search', 'project = P', '--max-results', 'ten'])).rejects.toThrow('non-negative integer');
    await handleCommand(['issue', 'search', 'project = P', '--max-results', '5']);
    expect(commands.searchIssues).toHaveBeenCalledWith('project = P', undefined, 5, 0);
  });
});
