import { describe, expect, it } from 'vitest';
import {
  buildInspectSql,
  parseRowLimit,
  parseSchemas,
  validateStatement,
  wrapQuery,
} from '../src/sql';

describe('query validation', () => {
  it('accepts SELECT and removes one optional trailing semicolon', () => {
    expect(validateStatement('  SELECT id FROM users;  ')).toBe('SELECT id FROM users');
  });

  it('accepts a WITH statement', () => {
    expect(validateStatement('WITH active AS (SELECT 1) SELECT * FROM active')).toBe(
      'WITH active AS (SELECT 1) SELECT * FROM active',
    );
  });

  it('rejects data-modifying CTEs', () => {
    for (const keyword of ['INSERT', 'UPDATE', 'DELETE', 'MERGE']) {
      expect(() => validateStatement(
        `WITH changed AS (${keyword} sample_table RETURNING *) SELECT * FROM changed`,
      )).toThrow('data-modifying CTE');
    }
  });

  it('rejects missing, non-read statements, and remaining semicolons', () => {
    expect(() => validateStatement(undefined)).toThrow('--sql is required');
    expect(() => validateStatement('DELETE FROM users')).toThrow('SELECT or WITH');
    expect(() => validateStatement('SELECT 1; SELECT 2')).toThrow('exactly one statement');
    expect(() => validateStatement("SELECT ';' AS value")).toThrow('exactly one statement');
  });

  it('enforces the 8 KiB UTF-8 limit', () => {
    const oversized = `SELECT '${'é'.repeat(4_093)}'`;
    expect(Buffer.byteLength(oversized, 'utf8')).toBeGreaterThan(8 * 1024);
    expect(() => validateStatement(oversized)).toThrow('at most 8 KiB');
  });

  it('wraps the statement with the requested row limit', () => {
    expect(wrapQuery('SELECT id FROM users', 25)).toBe(
      'SELECT * FROM (SELECT id FROM users) AS felan_query LIMIT 25',
    );
  });

  it('validates row limits', () => {
    expect(parseRowLimit(undefined)).toBe(50);
    expect(parseRowLimit('1')).toBe(1);
    expect(parseRowLimit('100')).toBe(100);
    for (const invalid of ['0', '101', '1.5', '-1', 'abc', '']) {
      expect(() => parseRowLimit(invalid)).toThrow('integer from 1 to 100');
    }
  });
});

describe('inspect validation and SQL', () => {
  it('defaults to public and accepts up to eight unique identifiers', () => {
    expect(parseSchemas(undefined)).toEqual(['public']);
    expect(parseSchemas('public, reporting_2,Customer$Data')).toEqual([
      'public',
      'reporting_2',
      'Customer$Data',
    ]);
    expect(parseSchemas('a,b,c,d,e,f,g,h')).toHaveLength(8);
  });

  it('rejects empty, duplicate, excessive, or unsafe schema lists', () => {
    for (const invalid of [
      '',
      'public,public',
      'a,b,c,d,e,f,g,h,i',
      '9schema',
      'public,other-name',
      "public,x' OR 1=1--",
    ]) {
      expect(() => parseSchemas(invalid)).toThrow('unique SQL identifiers');
    }
  });

  it('generates deterministic table inspection SQL', () => {
    expect(buildInspectSql(['public', 'other'], false)).toBe(
      [
        'SELECT t.table_schema, t.table_name, t.table_type',
        'FROM information_schema.tables AS t',
        "WHERE t.table_schema IN ('public', 'other')",
        'ORDER BY t.table_schema, t.table_name',
      ].join('\n'),
    );
  });

  it('generates deterministic column inspection SQL', () => {
    expect(buildInspectSql(['public'], true)).toBe(
      [
        'SELECT c.table_schema, c.table_name, c.ordinal_position, c.column_name,',
        '       c.data_type, c.is_nullable, c.column_default',
        'FROM information_schema.columns AS c',
        "WHERE c.table_schema IN ('public')",
        'ORDER BY c.table_schema, c.table_name, c.ordinal_position',
      ].join('\n'),
    );
  });
});
