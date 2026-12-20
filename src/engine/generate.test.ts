import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from './generate';
import type { Template } from '../types';

const tmpl: Template = {
  id: 'test.echo', category: 'test', name: 'Echo', description: 'd',
  fields: [
    { name: 'host', type: 'string', label: 'Host', default: 'example' },
    { name: 'port', type: 'port', label: 'Port', default: '4444' },
  ],
  template: 'connect {{host}} {{port}}',
  outputFormats: ['raw', 'url', 'base64'],
  encoders: ['none', 'base64', 'hex', 'url'],
  escapeContext: 'none',
};

const base = {
  template: tmpl,
  values: { host: 'example', port: 4444 },
  variant: 'raw' as const,
  quoteContext: 'none' as const,
  lineEnding: 'LF' as const,
  trailingNewline: false,
  encoders: [],
};

test('raw variant of filled output', () => {
  const r = generate(base);
  assert.equal(r.filled, 'connect example 4444');
  assert.equal(r.encoded, 'connect example 4444');
  assert.equal(r.variantOutput, 'connect example 4444');
  assert.equal(r.final, 'connect example 4444');
});

test('url variant percent-encodes', () => {
  const r = generate({ ...base, variant: 'url' });
  assert.equal(r.variantOutput, 'connect%20example%204444');
  assert.equal(r.variants.raw, 'connect example 4444');
});

test('base64 variant encodes', () => {
  const r = generate({ ...base, variant: 'base64' });
  assert.equal(r.variantOutput, Buffer.from('connect example 4444', 'utf8').toString('base64'));
});

test('empty encoder chain = filled (no-op)', () => {
  const r = generate(base);
  assert.equal(r.encoded, r.filled);
});

test('ordered encoder chain applies base64 then hex', () => {
  const r = generate({ ...base, encoders: [{ encoder: 'base64' }, { encoder: 'hex' }] });
  const b64 = Buffer.from('connect example 4444', 'utf8').toString('base64');
  const expected = Buffer.from(b64, 'utf8').toString('hex');
  assert.equal(r.encoded, expected);
});

test('quote context shell wraps in single quotes', () => {
  const r = generate({ ...base, quoteContext: 'shell' });
  assert.equal(r.final, "'connect example 4444'");
});

test('quote context sql doubles quotes', () => {
  const t2: Template = { ...tmpl, template: "it's {{host}}" };
  const r = generate({ ...base, template: t2, quoteContext: 'sql' });
  assert.equal(r.final, "it''s example");
});

test('CRLF line ending normalizes newlines', () => {
  const t3: Template = { ...tmpl, template: 'line1\nline2' };
  const r = generate({ ...base, template: t3, lineEnding: 'CRLF' });
  assert.equal(r.final, 'line1\r\nline2');
});

test('trailing newline appends LF (and not double)', () => {
  const r = generate({ ...base, trailingNewline: true });
  assert.equal(r.final, 'connect example 4444\n');
});

test('trailing newline with CRLF appends CRLF', () => {
  const r = generate({ ...base, trailingNewline: true, lineEnding: 'CRLF' });
  assert.equal(r.final, 'connect example 4444\r\n');
});

test('quote + variant compose (url variant then shell quote)', () => {
  const r = generate({ ...base, variant: 'url', quoteContext: 'shell' });
  assert.equal(r.final, "'connect%20example%204444'");
});

test('all three variants present in result', () => {
  const r = generate(base);
  assert.ok(r.variants.raw && r.variants.url && r.variants.base64);
  assert.equal(r.variants.url, 'connect%20example%204444');
});
