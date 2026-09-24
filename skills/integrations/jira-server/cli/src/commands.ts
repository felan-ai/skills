/**
 * Command handlers for Jira Server REST API v2.
 * All return JSON for structured output and error messages.
 */

import { request, download, parseIssueKey } from './client';

export interface IssueFieldValue {
  fields: Record<string, unknown>;
  key?: string;
  id?: string;
}

export interface SearchResult {
  issues: IssueFieldValue[];
  total: number;
  maxResults: number;
  startAt: number;
}

export interface ProjectSummary {
  key: string;
  name: string;
  type: string;
}

export interface FieldDefinition {
  id: string;
  name: string;
  schema: { type: string };
}

export interface VersionInfo {
  id: string;
  name: string;
  archived: boolean;
  released: boolean;
}

/**
 * Issue search by JQL with optional field selector.
 * Returns paginated results; set `maxResults` (default 20, max 100) for pagination control.
 */
export async function searchIssues(
  jql: string,
  fields?: string,
  maxResults: number = 20,
  startAt: number = 0,
): Promise<SearchResult> {
  const params = new URLSearchParams({ jql, startAt: String(startAt), maxResults: String(Math.min(maxResults, 100)) });
  if (fields) params.append('fields', fields);
  const result = await request<SearchResult>('GET', `/rest/api/2/search?${params}`);
  return result;
}

/**
 * Fetch a single issue by key, returning all fields unless a selector is provided.
 */
export async function getIssue(
  issueKeyOrUrl: string,
  fields?: string,
): Promise<IssueFieldValue> {
  const key = parseIssueKey(issueKeyOrUrl);
  const params = new URLSearchParams();
  if (fields) params.append('fields', fields);
  const queryStr = params.toString();
  const path = `/rest/api/2/issue/${encodeURIComponent(key)}${queryStr ? '?' + queryStr : ''}`;
  const issue = await request<IssueFieldValue>('GET', path);
  return issue;
}

/**
 * Create an issue. Required fields: project (key), summary, description, and issuetype (name).
 */
export async function createIssue(fields: Record<string, unknown>): Promise<{ key: string; id: string }> {
  const result = await request<{ key: string; id: string }>('POST', '/rest/api/2/issue', { fields });
  return result;
}

/**
 * Update an issue by key. Provide a `fields` object with the fields to update.
 */
export async function updateIssue(
  issueKeyOrUrl: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const key = parseIssueKey(issueKeyOrUrl);
  await request<void>('PUT', `/rest/api/2/issue/${encodeURIComponent(key)}`, { fields });
}

/**
 * Add a comment to an issue. Provide the comment text.
 */
export async function addComment(
  issueKeyOrUrl: string,
  body: string,
): Promise<{ id: string; author: Record<string, unknown>; created: string; updated: string }> {
  const key = parseIssueKey(issueKeyOrUrl);
  if (!body || typeof body !== 'string') throw new Error('Comment body is required');
  const result = await request<{ id: string; author: Record<string, unknown>; created: string; updated: string }>(
    'POST',
    `/rest/api/2/issue/${encodeURIComponent(key)}/comment`,
    { body },
  );
  return result;
}

/**
 * Get available transitions (state changes) for an issue.
 */
export async function getTransitions(
  issueKeyOrUrl: string,
): Promise<{ transitions: Array<{ id: string; name: string; to: Record<string, unknown> }> }> {
  const key = parseIssueKey(issueKeyOrUrl);
  const result = await request<{ transitions: Array<{ id: string; name: string; to: Record<string, unknown> }> }>(
    'GET',
    `/rest/api/2/issue/${encodeURIComponent(key)}/transitions`,
  );
  return result;
}

/**
 * Perform a state transition on an issue by transition ID or name.
 */
export async function transitionIssue(
  issueKeyOrUrl: string,
  transitionIdOrName: string,
  fields?: Record<string, unknown>,
): Promise<void> {
  const key = parseIssueKey(issueKeyOrUrl);
  if (!transitionIdOrName) throw new Error('Transition ID or name is required');
  const transitions = await getTransitions(key);
  let transitionId = transitionIdOrName;
  if (!/^\d+$/.test(transitionIdOrName)) {
    const match = transitions.transitions.find((t) => t.name.toLowerCase() === transitionIdOrName.toLowerCase());
    if (!match) {
      throw new Error(`Transition "${transitionIdOrName}" not found. Available: ${transitions.transitions.map((t) => t.name).join(', ')}`);
    }
    transitionId = match.id;
  }
  await request<void>('POST', `/rest/api/2/issue/${encodeURIComponent(key)}/transitions`, {
    transition: { id: transitionId },
    ...(fields ? { fields } : {}),
  });
}

/**
 * List all projects (or those matching optional key filter).
 */
export async function listProjects(): Promise<ProjectSummary[]> {
  const result = await request<ProjectSummary[]>('GET', '/rest/api/2/project');
  return result;
}

/**
 * List all custom fields and system fields.
 */
export async function listFields(): Promise<FieldDefinition[]> {
  const result = await request<FieldDefinition[]>('GET', '/rest/api/2/field');
  return result;
}

/**
 * List versions for a project.
 */
export async function listVersions(projectKey: string): Promise<VersionInfo[]> {
  if (!projectKey) throw new Error('Project key is required');
  const result = await request<VersionInfo[]>('GET', `/rest/api/2/project/${encodeURIComponent(projectKey)}/versions`);
  return result;
}

/**
 * Download an attachment. Accepts the attachment `content` URL returned by Jira
 * (which may name the public host) or a path; the request always goes to JIRA_BASE_URL.
 */
export async function downloadAttachment(urlOrPath: string): Promise<Buffer> {
  return download(attachmentPath(urlOrPath));
}

export function attachmentPath(urlOrPath: string): string {
  const input = urlOrPath?.trim();
  if (!input) throw new Error('Attachment path is required');
  const rawPath = /^https?:\/\//i.test(input) ? new URL(input).pathname : input.split(/[?#]/)[0];
  if (rawPath.split('/').some((segment) => segment === '..' || segment === '.' || /%2e/i.test(segment))) {
    throw new Error('Attachment path must not contain dot segments');
  }
  // Keep only the attachment suffix: the public URL may carry a context path that JIRA_BASE_URL already includes.
  const match = /\/(?:secure\/attachment|rest\/api\/2\/attachment)\/.+$/.exec(rawPath);
  if (!match) {
    throw new Error('Attachment path must be a Jira attachment URL (/secure/attachment/... or /rest/api/2/attachment/...)');
  }
  return match[0];
}
