import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import * as client from '../src/client';
import * as commands from '../src/commands';
import { handleCommand, parseArgs } from '../src/cli';

let requestMock: MockInstance<typeof client.request>;

beforeEach(() => {
  requestMock = vi.spyOn(client, 'request').mockResolvedValue({});
  vi.spyOn(client, 'requestText').mockResolvedValue('diff');
});

afterEach(() => vi.restoreAllMocks());

describe('read commands', () => {
  it('lists repositories globally or per project', async () => {
    await commands.listRepositories(500, 0);
    await commands.listRepositories(10, 5, 'PROJ');
    expect(requestMock.mock.calls[0]).toEqual(['GET', '/repos?limit=100&start=0']);
    expect(requestMock.mock.calls[1]).toEqual(['GET', '/projects/PROJ/repos?limit=10&start=5']);
  });

  it('uses the Server pull-requests path', async () => {
    await commands.listPullRequests('PROJ', 'app', 'merged');
    await commands.getPullRequest('PROJ', 'app', '7');
    await commands.getPullRequestActivities('PROJ', 'app', 7);
    expect(requestMock.mock.calls[0]).toEqual(['GET', '/projects/PROJ/repos/app/pull-requests?limit=25&start=0&state=MERGED']);
    expect(requestMock.mock.calls[1]).toEqual(['GET', '/projects/PROJ/repos/app/pull-requests/7']);
    expect(requestMock.mock.calls[2]).toEqual(['GET', '/projects/PROJ/repos/app/pull-requests/7/activities?limit=25&start=0']);
  });

  it('fetches the raw diff', async () => {
    await expect(commands.getPullRequestDiff('PROJ', 'app', 7)).resolves.toBe('diff');
    expect(client.requestText).toHaveBeenCalledWith('/projects/PROJ/repos/app/pull-requests/7.diff');
  });

  it('rejects invalid states and PR IDs', async () => {
    await expect(commands.listPullRequests('PROJ', 'app', 'CLOSED')).rejects.toThrow('--state');
    await expect(commands.getPullRequest('PROJ', 'app', '7/../../x')).rejects.toThrow('positive integer');
  });
});

describe('createPullRequest', () => {
  it('sends refs with repository slug and project key', async () => {
    await commands.createPullRequest({
      projectKey: 'PROJ', repoSlug: 'app', sourceBranch: 'felan/fix', targetBranch: 'refs/heads/main',
      title: 'Fix login', reviewers: ['alice', 'bob'],
    });
    const repository = { slug: 'app', project: { key: 'PROJ' } };
    expect(requestMock.mock.calls[0]).toEqual(['POST', '/projects/PROJ/repos/app/pull-requests', {
      title: 'Fix login',
      description: '',
      fromRef: { id: 'refs/heads/felan/fix', repository },
      toRef: { id: 'refs/heads/main', repository },
      reviewers: [{ user: { name: 'alice' } }, { user: { name: 'bob' } }],
    }]);
  });

  it('requires a title', async () => {
    await expect(commands.createPullRequest({ projectKey: 'PROJ', repoSlug: 'app', sourceBranch: 'a', targetBranch: 'b', title: ' ' }))
      .rejects.toThrow('title');
  });
});

describe('updatePullRequest', () => {
  it('reads the current version and preserves unchanged fields', async () => {
    requestMock.mockResolvedValueOnce({
      id: 7, version: 3, title: 'Old', description: 'Keep me', state: 'OPEN',
      reviewers: [{ user: { name: 'alice', displayName: 'Alice' }, approved: true }],
    });
    await commands.updatePullRequest('PROJ', 'app', 7, { title: 'New' });
    expect(requestMock.mock.calls[1]).toEqual(['PUT', '/projects/PROJ/repos/app/pull-requests/7', {
      version: 3, title: 'New', description: 'Keep me', reviewers: [{ user: { name: 'alice' } }],
    }]);
  });

  it('uses an explicitly observed version', async () => {
    requestMock.mockResolvedValueOnce({ id: 7, version: 5, title: 'Old', state: 'OPEN' });
    await commands.updatePullRequest('PROJ', 'app', 7, { description: 'd', reviewers: ['alice'], version: 4 });
    expect(requestMock.mock.calls[1][2]).toEqual({ version: 4, title: 'Old', description: 'd', reviewers: [{ user: { name: 'alice' } }] });
  });

  it('requires at least one change', async () => {
    await expect(commands.updatePullRequest('PROJ', 'app', 7, {})).rejects.toThrow('at least one');
    expect(requestMock).not.toHaveBeenCalled();
  });
});

describe('addPullRequestComment', () => {
  it('posts comment text', async () => {
    await commands.addPullRequestComment('PROJ', 'app', 7, 'LGTM');
    expect(requestMock.mock.calls[0]).toEqual(['POST', '/projects/PROJ/repos/app/pull-requests/7/comments', { text: 'LGTM' }]);
    await expect(commands.addPullRequestComment('PROJ', 'app', 7, '')).rejects.toThrow('Comment text');
  });
});

describe('cli', () => {
  it('parses flags regardless of position and rejects unknown options', () => {
    expect(parseArgs(['pr', 'list', '--state', 'ALL', 'PROJ', 'app']).positionals).toEqual(['pr', 'list', 'PROJ', 'app']);
    expect(() => parseArgs(['repo', 'list', '--bogus', 'x'])).toThrow('Unknown option');
    expect(() => parseArgs(['repo', 'list', '--limit'])).toThrow('requires a value');
  });

  it('routes pr create with named branches', async () => {
    await handleCommand(['pr', 'create', 'PROJ', 'app', '--from', 'feature', '--to', 'main', '--title', 'T']);
    expect(requestMock.mock.calls[0][1]).toBe('/projects/PROJ/repos/app/pull-requests');
  });

  it('rejects non-numeric limits', async () => {
    await expect(handleCommand(['repo', 'list', '--limit', 'ten'])).rejects.toThrow('non-negative integer');
  });
});
