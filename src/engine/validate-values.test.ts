import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateIp, validatePort, validateNumber,
  validateFieldValue, validateValues,
} from './validate';
import type { Field, Template } from '../types';

// ---- validateIp ----
test('validateIp accepts IPv4', () => {
  assert.equal(validateIp('10.0.0.1'), true);
  assert.equal(validateIp('255.255.255.255'), true);
  assert.equal(validateIp('0.0.0.0'), true);
});
test('validateIp accepts IPv6', () => {
  assert.equal(validateIp('::1'), true);
  assert.equal(validateIp('2001:db8::ff00:42:8329'), true);
  assert.equal(validateIp('fe80::1%eth0'), true); // net.isIP tolerates zone ids
});
test('validateIp rejects bad input', () => {
  assert.equal(validateIp(''), false);
  assert.equal(validateIp('999.1.1.1'), false);
  assert.equal(validateIp('1.2.3'), false);
  assert.equal(validateIp('not-an-ip'), false);
  assert.equal(validateIp(12345 as unknown), false);
  assert.equal(validateIp(null as unknown), false);
});

// ---- validatePort ----
test('validatePort accepts 1-65535', () => {
  assert.equal(validatePort(1), true);
  assert.equal(validatePort(4444), true);
  assert.equal(validatePort(65535), true);
  assert.equal(validatePort('4444'), true); // numeric string
});
test('validatePort rejects out-of-range / non-integer', () => {
  assert.equal(validatePort(0), false);
  assert.equal(validatePort(65536), false);
  assert.equal(validatePort(-1), false);
  assert.equal(validatePort(4444.5), false);
  assert.equal(validatePort('abc'), false);
  assert.equal(validatePort(''), false);
});

// ---- validateNumber ----
test('validateNumber accepts finite numbers', () => {
  assert.equal(validateNumber(3.14), true);
  assert.equal(validateNumber('42'), true);
  assert.equal(validateNumber(-7), true);
});
test('validateNumber rejects non-finite', () => {
  assert.equal(validateNumber('abc'), false);
  assert.equal(validateNumber(Infinity), false);
  assert.equal(validateNumber(NaN), false);
});

// ---- validateFieldValue (per-type) ----
const ipField: Field = { name: 'lhost', type: 'ip', label: 'LHOST' };
const portField: Field = { name: 'lport', type: 'port', label: 'LPORT' };
const selField: Field = { name: 'shell', type: 'select', label: 'Shell', options: ['sh', 'bash'] };
const boolField: Field = { name: 'flag', type: 'boolean', label: 'Flag' };
const strField: Field = { name: 'note', type: 'string', label: 'Note' };

test('validateFieldValue: ip type', () => {
  assert.deepEqual(validateFieldValue(ipField, '10.0.0.1'), []);
  assert.ok(validateFieldValue(ipField, 'bogus').length > 0);
});
test('validateFieldValue: port type', () => {
  assert.deepEqual(validateFieldValue(portField, 4444), []);
  assert.ok(validateFieldValue(portField, 99999).length > 0);
});
test('validateFieldValue: select must be in options', () => {
  assert.deepEqual(validateFieldValue(selField, 'bash'), []);
  assert.ok(validateFieldValue(selField, 'zsh').length > 0);
});
test('validateFieldValue: boolean accepts true/false/strings', () => {
  assert.deepEqual(validateFieldValue(boolField, true), []);
  assert.deepEqual(validateFieldValue(boolField, false), []);
  assert.deepEqual(validateFieldValue(boolField, 'true'), []);
  assert.ok(validateFieldValue(boolField, 'maybe').length > 0);
});
test('validateFieldValue: string type', () => {
  assert.deepEqual(validateFieldValue(strField, 'hello'), []);
  assert.ok(validateFieldValue(strField, 42 as unknown).length > 0);
});
test('validateFieldValue: required field missing -> error', () => {
  const req: Field = { name: 'x', type: 'string', label: 'X', required: true };
  assert.ok(validateFieldValue(req, '').length > 0);
  assert.ok(validateFieldValue(req, undefined).length > 0);
});
test('validateFieldValue: optional field missing -> no error', () => {
  assert.deepEqual(validateFieldValue(strField, undefined), []);
});

// ---- validateValues (combined) ----
const tpl: Template = {
  id: 't', category: 'c', name: 'T', description: 'd',
  fields: [ipField, portField, selField],
  template: '{{lhost}}:{{lport}}',
  outputFormats: ['raw'], encoders: [], escapeContext: 'none',
};
test('validateValues: all valid -> ok', () => {
  const r = validateValues(tpl, { lhost: '10.0.0.1', lport: 4444, shell: 'bash' });
  assert.equal(r.ok, true);
  assert.equal(r.errors.length, 0);
});
test('validateValues: collects multiple errors', () => {
  const r = validateValues(tpl, { lhost: 'bad', lport: 99999, shell: 'nope' });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 3);
});
test('validateValues: numeric-string port is coerced and valid', () => {
  const r = validateValues(tpl, { lhost: '10.0.0.1', lport: '4444', shell: 'sh' });
  assert.equal(r.ok, true);
});
