import type { Template, OutputFormat, EscapeContext, LineEnding, EncoderStep } from '../types';
import { fill, escapeForContext } from './fill';
import { runPipeline } from './pipeline';

// ============================================================================
// Generate (T6): the full copy-paste pipeline, run in the MAIN process.
//
// Why main? The renderer is sandboxed (contextIsolation + sandbox:true, no
// nodeIntegration) and encoders.ts uses Buffer, which is not a browser global.
// So fill + encode + variant + quote + line-endings all happen here, behind the
// preload bridge. This module is pure (no Electron imports) so it is unit-testable.
//
// Order of operations (deterministic):
//   1. fill(template, values)            -> filled
//   2. runPipeline(filled, encoders)     -> encoded   (ordered chain; empty = filled)
//   3. variant(encoded)                  -> raw | url | base64
//   4. quote(variant, quoteContext)      -> per-context escaping (none = as-is)
//   5. lineEnding + trailingNewline      -> final (what gets copied)
// ============================================================================

export interface GenerateRequest {
  template: Template;
  values: Record<string, unknown>;
  variant: OutputFormat;
  quoteContext: EscapeContext;
  lineEnding: LineEnding;
  trailingNewline: boolean;
  /** Ordered encoder chain. Empty array = no encoding. */
  encoders: EncoderStep[];
}

export interface GenerateResult {
  /** After fill, before encoders. */
  filled: string;
  /** After fill + ordered encoder chain. */
  encoded: string;
  /** The selected variant (raw/url/base64) of `encoded`. */
  variantOutput: string;
  /** Final copy-paste string: variant + quote + lineEnding + trailingNewline. */
  final: string;
  /** All variants of `encoded`, keyed by format. */
  variants: Record<OutputFormat, string>;
}

function base64Encode(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64');
}

function applyLineEnding(s: string, le: LineEnding): string {
  if (le === 'CRLF') return s.replace(/\r?\n/g, '\r\n');
  return s.replace(/\r\n/g, '\n');
}

export function generate(req: GenerateRequest): GenerateResult {
  const filled = fill(req.template, req.values);
  const encoded = req.encoders.length > 0 ? runPipeline(filled, req.encoders) : filled;

  const variants: Record<OutputFormat, string> = {
    raw: encoded,
    url: encodeURIComponent(encoded),
    base64: base64Encode(encoded),
  };
  const variantOutput = variants[req.variant] ?? encoded;

  // Per-context quoting (independent of variant; default 'none' = as-is).
  const quoted = req.quoteContext === 'none'
    ? variantOutput
    : escapeForContext(variantOutput, req.quoteContext);

  // Line endings + trailing newline (the classic "why doesn't it work").
  let final = applyLineEnding(quoted, req.lineEnding);
  if (req.trailingNewline) {
    final = final.replace(/\r?\n$/, '');
    final += req.lineEnding === 'CRLF' ? '\r\n' : '\n';
  }

  return { filled, encoded, variantOutput, final, variants };
}
