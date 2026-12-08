import { randomUUID } from 'node:crypto';
import { db } from './db.js';

export function genId(prefix: string): string {
  return `${prefix}_${randomUUID()}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** snake_case -> camelCase for one key. */
function toCamel(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}

/** camelCase -> snake_case for one key. */
export function toSnake(key: string): string {
  return key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

/**
 * Converts one DB row (snake_case columns, 0/1 booleans) into a plain
 * camelCase object. `refFields` lists columns whose `<name>_id` column
 * should come back as the C3-style `{ id }` reference stub (e.g.
 * `student` for a `student_id` column), and `boolFields` lists columns
 * that are logically booleans (SQLite has no real boolean type).
 */
export function mapRow(
  row: Record<string, unknown> | undefined,
  opts: { refFields?: string[]; boolFields?: string[] } = {}
): Record<string, unknown> | null {
  if (!row) return null;
  const out: Record<string, unknown> = {};
  const refSet = new Set(opts.refFields || []);
  const boolSet = new Set(opts.boolFields || []);
  for (const [snakeKey, value] of Object.entries(row)) {
    if (snakeKey.endsWith('_id') && refSet.has(snakeKey.slice(0, -3))) {
      const refName = toCamel(snakeKey.slice(0, -3));
      out[refName] = value == null ? null : { id: value };
      continue;
    }
    const camelKey = toCamel(snakeKey);
    if (boolSet.has(camelKey)) {
      out[camelKey] = !!value;
    } else {
      out[camelKey] = value;
    }
  }
  return out;
}

export function mapRows(
  rows: Record<string, unknown>[],
  opts: { refFields?: string[]; boolFields?: string[] } = {}
): Record<string, unknown>[] {
  return rows.map((r) => mapRow(r, opts) as Record<string, unknown>);
}

/**
 * Parses the handful of filter-string shapes the original frontend actually
 * sends (always a single `field == "value"` clause, occasionally with
 * `descending(field)` as a separate `order` value). This is NOT a general
 * expression parser — it intentionally supports only what `c3Call('...',
 * 'fetch', ...)` call sites in `web/src/pages/**` use.
 */
export function parseSimpleEqFilter(filter?: string): { field: string; value: string } | null {
  if (!filter) return null;
  const m = filter.match(/^\s*(\w+)\s*==\s*"([^"]*)"\s*$/);
  if (!m) return null;
  return { field: m[1], value: m[2] };
}

export interface FetchSpec {
  filter?: string;
  order?: string;
  limit?: number;
  offset?: number;
  include?: string;
}

/**
 * Generic bounded SELECT for the simple entity tables (no nested joins).
 * `fieldMap` maps the FetchSpec filter/order field name (camelCase, as the
 * frontend writes it) to the real snake_case column.
 */
export function genericFetch(
  table: string,
  spec: FetchSpec,
  fieldMap: Record<string, string>,
  mapOpts: { refFields?: string[]; boolFields?: string[] } = {}
): { objs: Record<string, unknown>[]; count: number } {
  const whereParts: string[] = [];
  const params: unknown[] = [];

  const eq = parseSimpleEqFilter(spec.filter);
  if (eq) {
    const col = fieldMap[eq.field] || toSnake(eq.field);
    whereParts.push(`${col} = ?`);
    params.push(eq.value);
  }

  const where = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

  const countRow = db.prepare(`SELECT COUNT(*) as c FROM ${table} ${where}`).get(...params) as { c: number };

  let orderSql = '';
  if (spec.order) {
    const descMatch = spec.order.match(/^descending\((\w+)\)$/);
    if (descMatch) {
      const col = fieldMap[descMatch[1]] || toSnake(descMatch[1]);
      orderSql = `ORDER BY ${col} DESC`;
    } else {
      const col = fieldMap[spec.order] || toSnake(spec.order);
      orderSql = `ORDER BY ${col} ASC`;
    }
  }

  const limit = spec.limit && spec.limit > 0 ? spec.limit : 50;
  const offset = spec.offset || 0;

  const rows = db
    .prepare(`SELECT * FROM ${table} ${where} ${orderSql} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as Record<string, unknown>[];

  return { objs: mapRows(rows, mapOpts), count: countRow.c };
}

export function boolToInt(v: unknown): number {
  return v ? 1 : 0;
}
