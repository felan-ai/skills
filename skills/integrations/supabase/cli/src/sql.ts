const MAX_SQL_BYTES = 8 * 1024;
const DEFAULT_ROW_LIMIT = 50;
const MIN_ROW_LIMIT = 1;
const MAX_ROW_LIMIT = 100;
const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_$]*$/;
const DATA_MODIFYING_CTE_PATTERN = /\b(INSERT|UPDATE|DELETE|MERGE)\b/i;

export function validateStatement(sql: string | undefined): string {
  if (sql === undefined || sql.trim() === '') {
    throw new Error('--sql is required');
  }
  if (Buffer.byteLength(sql, 'utf8') > MAX_SQL_BYTES) {
    throw new Error('--sql must be at most 8 KiB');
  }

  let statement = sql.trim();
  if (statement.endsWith(';')) {
    statement = statement.slice(0, -1).trimEnd();
  }
  if (statement.includes(';')) {
    throw new Error('--sql must contain exactly one statement');
  }
  if (!/^(SELECT|WITH)\b/i.test(statement)) {
    throw new Error('--sql must start with SELECT or WITH');
  }
  if (/^WITH\b/i.test(statement) && DATA_MODIFYING_CTE_PATTERN.test(statement)) {
    throw new Error('--sql must not contain a data-modifying CTE');
  }

  return statement;
}

export function parseRowLimit(value: string | undefined): number {
  if (value === undefined) {
    return DEFAULT_ROW_LIMIT;
  }
  if (!/^\d+$/.test(value)) {
    throw new Error('--row-limit must be an integer from 1 to 100');
  }

  const limit = Number(value);
  if (limit < MIN_ROW_LIMIT || limit > MAX_ROW_LIMIT) {
    throw new Error('--row-limit must be an integer from 1 to 100');
  }
  return limit;
}

export function wrapQuery(statement: string, limit: number): string {
  return `SELECT * FROM (${statement}) AS felan_query LIMIT ${limit}`;
}

export function parseSchemas(value: string | undefined): string[] {
  const schemas = (value ?? 'public').split(',').map((schema) => schema.trim());
  if (schemas.length < 1 || schemas.length > 8 || schemas.some((schema) => schema === '')) {
    throw new Error('--schemas must contain 1 to 8 unique SQL identifiers');
  }
  if (schemas.some((schema) => !IDENTIFIER_PATTERN.test(schema))) {
    throw new Error('--schemas must contain 1 to 8 unique SQL identifiers');
  }
  if (new Set(schemas).size !== schemas.length) {
    throw new Error('--schemas must contain 1 to 8 unique SQL identifiers');
  }
  return schemas;
}

export function buildInspectSql(schemas: string[], includeColumns: boolean): string {
  const schemaList = schemas.map((schema) => `'${schema}'`).join(', ');

  if (includeColumns) {
    return [
      'SELECT c.table_schema, c.table_name, c.ordinal_position, c.column_name,',
      '       c.data_type, c.is_nullable, c.column_default',
      'FROM information_schema.columns AS c',
      `WHERE c.table_schema IN (${schemaList})`,
      'ORDER BY c.table_schema, c.table_name, c.ordinal_position',
    ].join('\n');
  }

  return [
    'SELECT t.table_schema, t.table_name, t.table_type',
    'FROM information_schema.tables AS t',
    `WHERE t.table_schema IN (${schemaList})`,
    'ORDER BY t.table_schema, t.table_name',
  ].join('\n');
}
