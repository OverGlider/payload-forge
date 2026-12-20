import type { EncoderName } from '../types';

// ============================================================================
// Encoder registry (T3). Every encoder is a deterministic string -> string
// transform operating on UTF-8. Binary encoders (base64/hex/xor) go through
// Buffer so NUL bytes and arbitrary bytes survive intact.
//
// NOTE on XOR: it XORs the UTF-8 bytes with a key and emits HEX, so the result
// is always text-safe and composable in a chain (no binary-string corruption).
// ============================================================================

export interface EncoderOptions {
  /** XOR key: a string (bytes cycled) or a number (single byte 0-255). */
  key?: string | number;
  // comment-insert: comment token inserted between characters (default '/**/').
  comment?: string;
}

export type EncoderFn = (input: string, options?: EncoderOptions) => string;

function xorBytes(input: string, key: string | number | undefined): Buffer {
  const buf = Buffer.from(input, 'utf8');
  const k = key ?? 'key';
  const keyBuf =
    typeof k === 'number' ? Buffer.from([k & 0xff]) : Buffer.from(String(k), 'utf8');
  const out = Buffer.alloc(buf.length);
  if (keyBuf.length === 0) {
    buf.copy(out);
    return out;
  }
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i]!;
    const kb = keyBuf[i % keyBuf.length]!;
    out[i] = b ^ kb;
  }
  return out;
}

export const encoders: Record<string, EncoderFn> = {
  none: (s) => s,
  base64: (s) => Buffer.from(s, 'utf8').toString('base64'),
  hex: (s) => Buffer.from(s, 'utf8').toString('hex'),
  url: (s) => encodeURIComponent(s),
  xor: (s, opts) => xorBytes(s, opts?.key).toString('hex'),
  uppercase: (s) => s.toUpperCase(),
  lowercase: (s) => s.toLowerCase(),
  'comment-insert': (s, opts) => {
    const comment = opts?.comment ?? '/**/';
    // Insert the comment between every character (deterministic SQLi-style split).
    return s.split('').join(comment);
  }
};

export function listEncoders(): EncoderName[] {
  return Object.keys(encoders) as EncoderName[];
}

export function getEncoder(name: string): EncoderFn | undefined {
  return encoders[name];
}
