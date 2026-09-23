import { describe, expect, it } from 'vitest';
import { parseRowLimit, validateHogQL, wrapHogQL } from '../src/query';

describe('HogQL read boundary', () => {
  it('accepts one SELECT or WITH statement and removes one trailing semicolon', () => {
    expect(validateHogQL(' SELECT event FROM events; ')).toBe('SELECT event FROM events');
    expect(validateHogQL('WITH recent AS (SELECT event FROM events) SELECT * FROM recent')).toBe(
      'WITH recent AS (SELECT event FROM events) SELECT * FROM recent',
    );
  });

  it('rejects mutations, data-modifying CTEs, and multiple statements', () => {
    expect(() => validateHogQL('DELETE FROM events')).toThrow('SELECT or WITH');
    expect(() => validateHogQL('SELECT 1; SELECT 2')).toThrow('exactly one statement');
    for (const keyword of ['INSERT', 'UPDATE', 'DELETE', 'MERGE']) {
      expect(() => validateHogQL(
        `WITH changed AS (${keyword} events RETURNING *) SELECT * FROM changed`,
      )).toThrow('data-modifying CTE');
    }
  });

  it('enforces the 16 KiB UTF-8 input limit', () => {
    const oversized = `SELECT '${'é'.repeat(8_190)}'`;
    expect(Buffer.byteLength(oversized, 'utf8')).toBeGreaterThan(16 * 1024);
    expect(() => validateHogQL(oversized)).toThrow('at most 16 KiB');
  });

  it('wraps the statement and validates the 1 to 100 row limit', () => {
    expect(parseRowLimit(undefined)).toBe(50);
    expect(parseRowLimit('100')).toBe(100);
    expect(wrapHogQL('SELECT event FROM events', 25)).toBe(
      'SELECT * FROM (SELECT event FROM events) AS felan_query LIMIT 25',
    );
    for (const value of ['0', '101', '-1', '1.5', 'abc', '']) {
      expect(() => parseRowLimit(value)).toThrow('integer from 1 to 100');
    }
  });
});
