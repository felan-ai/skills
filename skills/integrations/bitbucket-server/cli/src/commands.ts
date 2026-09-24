/**
 * Bitbucket Server / Data Center REST API 1.0 commands.
 */

import { request, requestText, validateProjectKey, validateRepoSlug } from './client';

type PullRequestState = 'OPEN' | 'DECLINED' | 'MERGED' | 'ALL';
const PR_STATES: readonly PullRequestState[] = ['OPEN', 'DECLINED', 'MERGED', 'ALL'];

export interface Page<T> {
  values: T[];
  isLastPage: boolean;
  nextPageStart?: number;
}

export interface PullRequest {
  id: number;
  version: number;
  title: string;
  description?: string;
  state: string;
  reviewers?: Array<{ user: { name: string } }>;
}

function pageParams(limit: number, start: number): URLSearchParams {
  return new URLSearchParams({ limit: String(Math.min(Math.max(limit, 1), 100)), start: String(Math.max(start, 0)) });
}

function repoPath(projectKey: string, repoSlug: string): string {
  return `/projects/${encodeURIComponent(validateProjectKey(projectKey))}/repos/${encodeURIComponent(validateRepoSlug(repoSlug))}`;
}

function pullRequestPath(projectKey: string, repoSlug: string, prId: string | number): string {
  const id = String(prId ?? '').trim();
  if (!/^\d+$/.test(id)) throw new Error('Pull request ID must be a positive integer');
  return `${repoPath(projectKey, repoSlug)}/pull-requests/${id}`;
}

function branchRef(branch: string, label: string): string {
  const name = branch?.trim();
  if (!name) throw new Error(`${label} branch is required`);
  return name.startsWith('refs/') ? name : `refs/heads/${name}`;
}

function reviewerList(reviewers: readonly string[]): Array<{ user: { name: string } }> {
  return reviewers.filter(Boolean).map((name) => ({ user: { name } }));
}

export async function listRepositories(limit = 25, start = 0, projectKey?: string): Promise<Page<unknown>> {
  if (projectKey) {
    return request('GET', `/projects/${encodeURIComponent(validateProjectKey(projectKey))}/repos?${pageParams(limit, start)}`);
  }
  return request('GET', `/repos?${pageParams(limit, start)}`);
}

export async function listBranches(projectKey: string, repoSlug: string, limit = 25, start = 0, filter?: string): Promise<Page<unknown>> {
  const params = pageParams(limit, start);
  if (filter) params.set('filterText', filter);
  return request('GET', `${repoPath(projectKey, repoSlug)}/branches?${params}`);
}

export async function listPullRequests(
  projectKey: string,
  repoSlug: string,
  state: string = 'OPEN',
  limit = 25,
  start = 0,
): Promise<Page<PullRequest>> {
  const normalized = state.toUpperCase() as PullRequestState;
  if (!PR_STATES.includes(normalized)) throw new Error(`--state must be one of ${PR_STATES.join(', ')}`);
  const params = pageParams(limit, start);
  params.set('state', normalized);
  return request('GET', `${repoPath(projectKey, repoSlug)}/pull-requests?${params}`);
}

export async function getPullRequest(projectKey: string, repoSlug: string, prId: string | number): Promise<PullRequest> {
  return request('GET', pullRequestPath(projectKey, repoSlug, prId));
}

export async function createPullRequest(input: {
  projectKey: string;
  repoSlug: string;
  sourceBranch: string;
  targetBranch: string;
  title: string;
  description?: string;
  reviewers?: readonly string[];
}): Promise<PullRequest> {
  if (!input.title?.trim()) throw new Error('Pull request title is required');
  const repository = { slug: validateRepoSlug(input.repoSlug), project: { key: validateProjectKey(input.projectKey) } };
  return request('POST', `${repoPath(input.projectKey, input.repoSlug)}/pull-requests`, {
    title: input.title,
    description: input.description ?? '',
    fromRef: { id: branchRef(input.sourceBranch, 'Source'), repository },
    toRef: { id: branchRef(input.targetBranch, 'Target'), repository },
    ...(input.reviewers?.length ? { reviewers: reviewerList(input.reviewers) } : {}),
  });
}

/**
 * Update title, description, or reviewers. Bitbucket rejects stale versions, so the
 * current version is read first unless the caller supplies the version it last observed.
 */
export async function updatePullRequest(
  projectKey: string,
  repoSlug: string,
  prId: string | number,
  updates: { title?: string; description?: string; reviewers?: readonly string[]; version?: number },
): Promise<PullRequest> {
  if (updates.title === undefined && updates.description === undefined && updates.reviewers === undefined) {
    throw new Error('Provide at least one of --title, --description, or --reviewers');
  }
  const path = pullRequestPath(projectKey, repoSlug, prId);
  const current = await request<PullRequest>('GET', path);
  const version = updates.version ?? current.version;
  return request('PUT', path, {
    version,
    title: updates.title ?? current.title,
    ...(updates.description !== undefined ? { description: updates.description } : current.description !== undefined ? { description: current.description } : {}),
    // PUT replaces the reviewer set, so omitting reviewers would remove them.
    reviewers: updates.reviewers !== undefined
      ? reviewerList(updates.reviewers)
      : (current.reviewers ?? []).map((reviewer) => ({ user: { name: reviewer.user.name } })),
  });
}

export async function addPullRequestComment(projectKey: string, repoSlug: string, prId: string | number, text: string): Promise<unknown> {
  if (!text?.trim()) throw new Error('Comment text is required');
  return request('POST', `${pullRequestPath(projectKey, repoSlug, prId)}/comments`, { text });
}

export async function getPullRequestDiff(projectKey: string, repoSlug: string, prId: string | number): Promise<string> {
  return requestText(`${pullRequestPath(projectKey, repoSlug, prId)}.diff`);
}

export async function getPullRequestActivities(projectKey: string, repoSlug: string, prId: string | number, limit = 25, start = 0): Promise<Page<unknown>> {
  return request('GET', `${pullRequestPath(projectKey, repoSlug, prId)}/activities?${pageParams(limit, start)}`);
}
