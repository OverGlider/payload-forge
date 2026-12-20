import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateTemplate, validateField } from './validate';
import bashTemplate from '../catalog/templates/revshell/bash.json';

test('example bash template validates', () => {
  const r = validateTemplate(bashTemplate);
  assert.equal(r.ok, true, r.errors.join('; '));
});

test('missing required keys fail', () => {
  const r = validateTemplate({ id: 'x', category: 'c', name: 'n', description: 'd' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some(e => e.includes('template')));
  assert.ok(r.errors.some(e => e.includes('fields')));
  assert.ok(r.errors.some(e => e.includes('outputFormats')));
});

test('non-object template fails', () => {
  const r = validateTemplate('nope');
  assert.equal(r.ok, false);
});

test('invalid field type fails', () => {
  const errs = validateField({ name: 'a', label: 'A', type: 'bogus' }, 'fields[0]');
  assert.ok(errs.some(e => e.includes('type invalid')));
});

test('select without options fails', () => {
  const errs = validateField({ name: 'a', label: 'A', type: 'select' }, 'fields[0]');
  assert.ok(errs.some(e => e.includes('options')));
});

test('valid select field passes', () => {
  const errs = validateField({ name: 'shell', label: 'Shell', type: 'select', options: ['sh', 'bash'] }, 'fields[0]');
  assert.equal(errs.length, 0);
});
