import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encoders, getEncoder, listEncoders } from './encoders';

test('base64 golden vector', () => {
  assert.equal(encoders.base64!('Hello'), 'SGVsbG8=');
});

test('base64 preserves NUL byte', () => {
  assert.equal(encoders.base64!('a\u0000b'), 'YQBi');
});

test('hex golden vectors', () => {
  assert.equal(encoders.hex!('Hello'), '48656c6c6f');
  assert.equal(encoders.hex!('AB'), '4142');
});

test('hex preserves NUL byte', () => {
  assert.equal(encoders.hex!('a\u0000b'), '610062');
});

test('url percent-encodes', () => {
  assert.equal(encoders.url!('a b&c=d'), 'a%20b%26c%3Dd');
});

test('xor with numeric key 0 is identity-as-hex', () => {
  assert.equal(encoders.xor!('Hello', { key: 0 }), '48656c6c6f');
});

test('xor self-key cancels to zero', () => {
  assert.equal(encoders.xor!('A', { key: 65 }), '00');
  assert.equal(encoders.xor!('A', { key: 'A' }), '00');
});

test('xor preserves length / NUL via hex', () => {
  // 'a\u0000b' bytes 61 00 62 XOR 00 -> 61 00 62
  assert.equal(encoders.xor!('a\u0000b', { key: 0 }), '610062');
});

test('case encoders', () => {
  assert.equal(encoders.uppercase!('abc'), 'ABC');
  assert.equal(encoders.lowercase!('ABC'), 'abc');
});

test('comment-insert splits characters', () => {
  assert.equal(encoders['comment-insert']!('AB'), 'A/**/B');
  assert.equal(encoders['comment-insert']!('AB', { comment: '--' }), 'A--B');
});

test('none is identity', () => {
  assert.equal(encoders.none!('x'), 'x');
});

test('registry lists expected encoders', () => {
  const list = listEncoders();
  for (const name of ['none','base64','hex','url','xor','uppercase','lowercase','comment-insert']) {
    assert.ok(list.includes(name as any), `missing ${name}`);
  }
  assert.equal(getEncoder('nope'), undefined);
});
