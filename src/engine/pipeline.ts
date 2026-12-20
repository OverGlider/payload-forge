import { getEncoder, type EncoderOptions } from './encoders';

// ============================================================================
// Ordered encoder pipeline (T3). Steps apply left-to-right, deterministically.
// Order matters: base64 -> xor  !==  xor -> base64.
// ============================================================================

export interface PipelineStep {
  encoder: string;
  options?: EncoderOptions;
}

export function runPipeline(input: string, steps: PipelineStep[]): string {
  let out = input;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!step) continue;
    const fn = getEncoder(step.encoder);
    if (!fn) {
      throw new Error(`pipeline: unknown encoder "${step.encoder}" at step ${i}`);
    }
    out = fn(out, step.options);
  }
  return out;
}
