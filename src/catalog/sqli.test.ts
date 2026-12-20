import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getTemplateById } from './index';
import { fill } from '../engine/fill';
import { validateTemplate } from '../engine/validate';
import type { Field, Template } from '../types';

function sampleValues(t: Template): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const f of t.fields) {
    switch (f.type) {
      case 'select': values[f.name] = f.options[0] ?? ''; break;
      case 'boolean': values[f.name] = true; break;
      case 'number': values[f.name] = 1; break;
      default: values[f.name] = typeof f.default === 'string' ? f.default : 'sample';
    }
  }
  return values;
}

function render(id: string): string {
  const t = getTemplateById(id);
  assert.ok(t, `template ${id} not found`);
  return fill(t!, sampleValues(t!));
}

test('all 10 SQLi templates are schema-valid', () => {
  const ids = [
    'sqli.mysql.union','sqli.mysql.error','sqli.mysql.blind',
    'sqli.mssql.union','sqli.mssql.error','sqli.mssql.blind',
    'sqli.postgres.union','sqli.postgres.error',
    'sqli.sqlite.union','sqli.oracle.union',
  ];
  for (const id of ids) {
    const t = getTemplateById(id);
    assert.ok(t, `${id} missing`);
    const v = validateTemplate(t!);
    assert.equal(v.ok, true, `${id}: ${v.errors.join('; ')}`);
  }
});

test('MySQL union renders UNION ALL SELECT with -- - comment', () => {
  const out = render('sqli.mysql.union');
  assert.ok(out.startsWith("' UNION ALL SELECT"), out);
  assert.ok(out.includes('group_concat(table_name)'), out);
  assert.ok(out.includes('information_schema.tables'), out);
  assert.ok(out.endsWith('-- -'), out);
});

test('MySQL error uses extractvalue + concat(0x7e,...)', () => {
  const out = render('sqli.mysql.error');
  assert.ok(out.includes('extractvalue(1,'), out);
  assert.ok(out.includes('concat(0x7e,'), out);
  assert.ok(out.includes('-- -'), out);
});

test('MySQL blind wraps a boolean condition', () => {
  const out = render('sqli.mysql.blind');
  assert.ok(out.includes("' AND ("), out);
  assert.ok(out.includes('SUBSTRING((SELECT database())'), out);
});

test('MSSQL union uses INFORMATION_SCHEMA + varchar cast', () => {
  const out = render('sqli.mssql.union');
  assert.ok(out.includes('INFORMATION_SCHEMA.TABLES'), out);
  assert.ok(out.includes('CAST(TABLE_NAME AS varchar(max))'), out);
  assert.ok(out.endsWith('-- -'), out);
});

test('MSSQL error uses CONVERT(int,...)', () => {
  const out = render('sqli.mssql.error');
  assert.ok(out.includes('CONVERT(int,'), out);
  assert.ok(out.includes('-- -'), out);
});

test('PostgreSQL union uses pg_catalog + string_agg', () => {
  const out = render('sqli.postgres.union');
  assert.ok(out.includes('pg_catalog'), out);
  assert.ok(out.includes('string_agg'), out);
  assert.ok(out.endsWith('-- -'), out);
});

test('PostgreSQL error uses CAST(... AS int)', () => {
  const out = render('sqli.postgres.error');
  assert.ok(out.includes('CAST(('), out);
  assert.ok(out.includes('AS int)'), out);
});

test('SQLite union targets sqlite_master', () => {
  const out = render('sqli.sqlite.union');
  assert.ok(out.includes('sqlite_master'), out);
  assert.ok(out.includes('group_concat(name)'), out);
});

test('Oracle union targets all_tables', () => {
  const out = render('sqli.oracle.union');
  assert.ok(out.includes('all_tables'), out);
  assert.ok(out.includes('UNION ALL SELECT'), out);
});

test('SQLi outputs contain no unresolved placeholders', () => {
  const ids = [
    'sqli.mysql.union','sqli.mysql.error','sqli.mysql.blind',
    'sqli.mssql.union','sqli.mssql.error','sqli.mssql.blind',
    'sqli.postgres.union','sqli.postgres.error',
    'sqli.sqlite.union','sqli.oracle.union',
  ];
  for (const id of ids) {
    const out = render(id);
    assert.ok(!out.includes('{{') && !out.includes('}}'), `${id}: ${out}`);
  }
});
