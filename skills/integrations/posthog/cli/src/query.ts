export const MAX_HOGQL_BYTES = 16 * 1024;
export const DEFAULT_ROW_LIMIT = 50;
export const MAX_ROW_LIMIT = 100;

export function validateHogQL(query: string | undefined): string {
  if (query === undefined || query.trim() === '') throw new Error('--hogql is required');
  if (Buffer.byteLength(query, 'utf8') > MAX_HOGQL_BYTES) throw new Error('--hogql must be at most 16 KiB');
  let statement = query.trim();
  if (statement.endsWith(';')) statement = statement.slice(0, -1).trimEnd();
  if (statement.includes(';')) throw new Error('--hogql must contain exactly one statement');
  if (!/^(SELECT|WITH)\b/i.test(statement)) throw new Error('--hogql must start with SELECT or WITH');
  if (/^WITH\b/i.test(statement) && /\b(INSERT|UPDATE|DELETE|MERGE)\b/i.test(statement)) {
    throw new Error('--hogql must not contain a data-modifying CTE');
  }
  return statement;
}

export function parseRowLimit(value?: string): number {
  if (value === undefined) return DEFAULT_ROW_LIMIT;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > MAX_ROW_LIMIT) {
    throw new Error('--row-limit must be an integer from 1 to 100');
  }
  return Number(value);
}

export function wrapHogQL(query: string, limit: number): string {
  return `SELECT * FROM (${query}) AS felan_query LIMIT ${limit}`;
}
