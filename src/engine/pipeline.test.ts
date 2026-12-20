import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runPipeline } from './pipeline';

test('empty pipeline returns input', () => {
  assert.equal(runPipeline('hello', []), 'hello');
});

test('single step', () => {
  assert.equal(runPipeline('Hello', [{ encoder: 'base64' }]), 'SGVsbG8=');
});

test('ORDER MATTERS: base64->xor !== xor->base64', () => {
  const a = runPipeline('Hello', [
    { encoder: 'base64' },
    { encoder: 'xor', options: { key: 0 } }
  ]);
  const b = runPipeline('Hello', [
    { encoder: 'xor', options: { key: 0 } },
    { encoder: 'base64' }
  ]);
  assert.equal(a, '534756736247383d'); // base64 then xor(hex)
  assert.equal(b, 'NDg2NTZjNmM2Zg=='); // xor(hex) then base64
  assert.notEqual(a, b);
});

test('multi-step chain is deterministic and ordered', () => {
  const steps = [
    { encoder: 'uppercase' },
    { encoder: 'base64' }
  ] as const;
  const out = runPipeline('hi', [{ encoder: 'uppercase' }, { encoder: 'base64' }]);
  // 'hi' -> 'HI' -> base64('HI')
  assert.equal(out, Buffer.from('HI', 'utf8').toString('base64'));
  // determinism: same input+steps -> same output
  assert.equal(out, runPipeline('hi', [{ encoder: 'uppercase' }, { encoder: 'base64' }]));
  void steps;
});

test('three-step chain url->base64->xor', () => {
  const out = runPipeline('a b', [
    { encoder: 'url' },
    { encoder: 'base64' },
    { encoder: 'xor', options: { key: 0 } }
  ]);
  // 'a b' -> url 'a%20b' -> base64 -> xor(0)=hex
  const expected = Buffer.from(Buffer.from('a%20b', 'utf8').toString('base64'), 'utf8')
    .toString('hex');
  assert.equal(out, expected);
});

test('unknown encoder throws with step index', () => {
  assert.throws(
    () => runPipeline('x', [{ encoder: 'base64' }, { encoder: 'bogus' }]),
    /unknown encoder "bogus" at step 1/
  );
});

test('NUL survives a base64->hex pipeline', () => {
  const out = runPipeline('a\u0000b', [{ encoder: 'base64' }, { encoder: 'hex' }]);
  // base64('a\u0000b')='YQBi', hex('YQBi')
  assert.equal(out, Buffer.from('YQBi', 'utf8').toString('hex'));
});
