import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as commands from '../src/commands';
import * as client from '../src/client';

const OLD_ENV = { ...process.env };

beforeEach(() => {
  process.env.JIRA_BASE_URL = 'https://jira.example.com';
  process.env.JIRA_AUTH_TYPE = 'pat';
  process.env.JIRA_PAT = 'test-pat';
  vi.spyOn(client, 'request').mockResolvedValue({});
  vi.spyOn(client, 'download').mockResolvedValue(Buffer.from(''));
});

afterEach(() => {
  process.env = { ...OLD_ENV };
  vi.restoreAllMocks();
});

describe('searchIssues', () => {
  it('calls the search endpoint with JQL', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({
      issues: [{ key: 'PROJ-1', fields: {} }],
      total: 1,
      maxResults: 20,
      startAt: 0,
    });

    const result = await commands.searchIssues('status = Open', undefined, 20, 0);

    const [method, path] = mockRequest.mock.calls[0];
    expect(method).toBe('GET');
    expect(path).toContain('/rest/api/2/search');
    expect(result.issues).toHaveLength(1);
  });

  it('includes field selector in search', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({ issues: [], total: 0, maxResults: 20, startAt: 0 });

    await commands.searchIssues('status = Open', 'key,summary,status', 20, 0);

    const [, path] = mockRequest.mock.calls[0];
    expect(path).toContain('fields');
  });

  it('limits maxResults to 100', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({ issues: [], total: 0, maxResults: 100, startAt: 0 });

    await commands.searchIssues('status = Open', undefined, 200, 0);

    const [, path] = mockRequest.mock.calls[0];
    expect(path).toContain('maxResults=100');
  });
});

describe('getIssue', () => {
  it('fetches an issue by key', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({ key: 'PROJ-123', fields: { summary: 'Test issue' } });

    const result = await commands.getIssue('PROJ-123');

    const [method, path] = mockRequest.mock.calls[0];
    expect(method).toBe('GET');
    expect(path).toMatch(/\/rest\/api\/2\/issue\/PROJ-123/);
    expect(result.key).toBe('PROJ-123');
  });

  it('extracts key from browse URL', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({ key: 'PROJ-123', fields: {} });

    await commands.getIssue('https://jira.example.com/browse/PROJ-123');

    const [method, path] = mockRequest.mock.calls[0];
    expect(method).toBe('GET');
    expect(path).toMatch(/\/rest\/api\/2\/issue\/PROJ-123/);
  });
});

describe('createIssue', () => {
  it('creates an issue with project, type, summary, and description', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({ key: 'PROJ-124', id: '10000' });

    const result = await commands.createIssue({
      project: { key: 'PROJ' },
      issuetype: { name: 'Bug' },
      summary: 'Test bug',
      description: 'A test bug',
    });

    const call = mockRequest.mock.calls[0];
    expect(call[0]).toBe('POST');
    expect(call[1]).toBe('/rest/api/2/issue');
    expect(call[2]).toHaveProperty('fields');
    const fields = (call[2] as any).fields;
    expect(fields.project).toEqual({ key: 'PROJ' });
    expect(fields.issuetype).toEqual({ name: 'Bug' });
    expect(fields.summary).toBe('Test bug');
    expect(fields.description).toBe('A test bug');
    expect(result.key).toBe('PROJ-124');
  });
});

describe('updateIssue', () => {
  it('updates issue fields', async () => {
    const mockRequest = vi.mocked(client.request);

    await commands.updateIssue('PROJ-123', { summary: 'Updated summary' });

    expect(mockRequest.mock.calls[0]).toEqual(['PUT', '/rest/api/2/issue/PROJ-123', { fields: { summary: 'Updated summary' } }]);
  });
});

describe('addComment', () => {
  it('adds a comment to an issue', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({ id: '10000', author: { name: 'agent' }, created: '2026-01-01T00:00:00Z', updated: '2026-01-01T00:00:00Z' });

    const result = await commands.addComment('PROJ-123', 'Test comment');

    expect(mockRequest.mock.calls[0]).toEqual(['POST', '/rest/api/2/issue/PROJ-123/comment', { body: 'Test comment' }]);
    expect(result.id).toBe('10000');
  });

  it('requires a non-empty comment body', async () => {
    await expect(commands.addComment('PROJ-123', '')).rejects.toThrow('required');
  });
});

describe('getTransitions', () => {
  it('fetches available transitions for an issue', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({
      transitions: [
        { id: '1', name: 'Open', to: { name: 'Open', id: '1' } },
        { id: '3', name: 'In Progress', to: { name: 'In Progress', id: '3' } },
      ],
    });

    const result = await commands.getTransitions('PROJ-123');

    expect(mockRequest.mock.calls[0]).toEqual(['GET', '/rest/api/2/issue/PROJ-123/transitions']);
    expect(result.transitions).toHaveLength(2);
  });
});

describe('transitionIssue', () => {
  it('transitions an issue by ID', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest
      .mockResolvedValueOnce({ transitions: [{ id: '3', name: 'Transition', to: {} }] })
      .mockResolvedValueOnce({});

    await commands.transitionIssue('PROJ-123', '3');

    const call = mockRequest.mock.calls[1];
    expect(call[0]).toBe('POST');
    expect(call[1]).toBe('/rest/api/2/issue/PROJ-123/transitions');
    expect(call[2]).toEqual({ transition: { id: '3' } });
  });

  it('transitions an issue by name (case-insensitive)', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest
      .mockResolvedValueOnce({ transitions: [{ id: '3', name: 'In Progress', to: {} }] })
      .mockResolvedValueOnce({});

    await commands.transitionIssue('PROJ-123', 'in progress');

    const calls = mockRequest.mock.calls;
    expect(calls[1]).toEqual(['POST', '/rest/api/2/issue/PROJ-123/transitions', { transition: { id: '3' } }]);
  });

  it('includes fields in transition request when provided', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest
      .mockResolvedValueOnce({ transitions: [{ id: '3', name: 'Transition', to: {} }] })
      .mockResolvedValueOnce({});

    await commands.transitionIssue('PROJ-123', '3', { resolution: { name: 'Fixed' } });

    const call = mockRequest.mock.calls[1];
    expect(call[0]).toBe('POST');
    expect(call[1]).toBe('/rest/api/2/issue/PROJ-123/transitions');
    expect(call[2]).toMatchObject({
      transition: { id: '3' },
      fields: { resolution: { name: 'Fixed' } },
    });
  });

  it('throws when transition name is not found', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce({
      transitions: [{ id: '3', name: 'In Progress', to: {} }],
    });

    await expect(commands.transitionIssue('PROJ-123', 'Archived')).rejects.toThrow('Archived');
  });
});

describe('listProjects', () => {
  it('lists all projects', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce([
      { key: 'PROJ', name: 'Project', type: 'software' },
      { key: 'TEST', name: 'Test', type: 'service_desk' },
    ]);

    const result = await commands.listProjects();

    const [method, path] = mockRequest.mock.calls[0];
    expect(method).toBe('GET');
    expect(path).toBe('/rest/api/2/project');
    expect(result).toHaveLength(2);
  });
});

describe('listFields', () => {
  it('lists all fields', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce([
      { id: 'summary', name: 'Summary', schema: { type: 'string' } },
      { id: 'assignee', name: 'Assignee', schema: { type: 'user' } },
    ]);

    const result = await commands.listFields();

    const [method, path] = mockRequest.mock.calls[0];
    expect(method).toBe('GET');
    expect(path).toBe('/rest/api/2/field');
    expect(result).toHaveLength(2);
  });
});

describe('listVersions', () => {
  it('lists versions for a project', async () => {
    const mockRequest = vi.mocked(client.request);
    mockRequest.mockResolvedValueOnce([
      { id: '1', name: '1.0', archived: false, released: true },
      { id: '2', name: '2.0', archived: false, released: false },
    ]);

    const result = await commands.listVersions('PROJ');

    const [method, path] = mockRequest.mock.calls[0];
    expect(method).toBe('GET');
    expect(path).toBe('/rest/api/2/project/PROJ/versions');
    expect(result).toHaveLength(2);
  });

  it('requires a project key', async () => {
    await expect(commands.listVersions('')).rejects.toThrow('required');
  });
});

describe('downloadAttachment', () => {
  it('downloads an attachment', async () => {
    const mockDownload = vi.mocked(client.download);
    const buffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    mockDownload.mockResolvedValueOnce(buffer);

    const result = await commands.downloadAttachment('/rest/api/2/attachment/12345');

    const [path] = mockDownload.mock.calls[0];
    expect(path).toBe('/rest/api/2/attachment/12345');
    expect(result).toEqual(buffer);
  });

  it('maps a public attachment URL to a path under JIRA_BASE_URL', () => {
    expect(commands.attachmentPath('https://jira.public.example/secure/attachment/42/shot.png')).toBe('/secure/attachment/42/shot.png');
    expect(commands.attachmentPath('https://jira.example.com/jira/secure/attachment/42/shot.png')).toBe('/secure/attachment/42/shot.png');
    expect(commands.attachmentPath('/rest/api/2/attachment/content/42')).toBe('/rest/api/2/attachment/content/42');
    expect(() => commands.attachmentPath('/secure/attachment/../../rest/api/2/myself')).toThrow('dot segments');
    expect(() => commands.attachmentPath('/secure/attachment/%2e%2e/x')).toThrow('dot segments');
    expect(() => commands.attachmentPath('/rest/api/2/myself')).toThrow('Jira attachment URL');
  });

  it('requires an attachment path', async () => {
    await expect(commands.downloadAttachment('')).rejects.toThrow('path');
  });
});
