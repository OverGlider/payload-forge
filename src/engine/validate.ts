import * as net from 'net';
import type { Template, Field, FieldType, EscapeContext, OutputFormat } from '../types';

// Schema-level validation (structure) + value-level validation (T7).
// Value-level checks (IPv4/IPv6, port range, per-type) run BEFORE interpolation
// so bad input never reaches fill().
const FIELD_TYPES: readonly FieldType[] =
  ['string', 'number', 'ip', 'port', 'select', 'textarea', 'boolean'];
const OUTPUT_FORMATS: readonly OutputFormat[] = ['raw', 'url', 'base64'];
const ESCAPE_CONTEXTS: readonly EscapeContext[] = ['shell', 'sql', 'url', 'html', 'none'];

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

export function validateTemplate(t: unknown): ValidationResult {
  const errors: string[] = [];
  if (typeof t !== 'object' || t === null || Array.isArray(t)) {
    return { ok: false, errors: ['template must be a non-array object'] };
  }
  const tpl = t as Record<string, unknown>;

  for (const key of ['id', 'category', 'name', 'description', 'template'] as const) {
    const v = tpl[key];
    if (typeof v !== 'string' || v.trim().length === 0) {
      errors.push(`"${key}" must be a non-empty string`);
    }
  }

  if (!Array.isArray(tpl.fields)) {
    errors.push('"fields" must be an array');
  } else {
    tpl.fields.forEach((f, i) => errors.push(...validateField(f, `fields[${i}]`)));
  }

  if (!Array.isArray(tpl.outputFormats)) {
    errors.push('"outputFormats" must be an array');
  } else {
    tpl.outputFormats.forEach((f, i) => {
      if (!OUTPUT_FORMATS.includes(f as OutputFormat)) {
        errors.push(`outputFormats[${i}] invalid: ${String(f)}`);
      }
    });
  }

  if (!Array.isArray(tpl.encoders)) {
    errors.push('"encoders" must be an array');
  }

  if (tpl.escapeContext !== undefined &&
      !ESCAPE_CONTEXTS.includes(tpl.escapeContext as EscapeContext)) {
    errors.push(`escapeContext invalid: ${String(tpl.escapeContext)}`);
  }

  return { ok: errors.length === 0, errors };
}

export function validateField(f: unknown, path: string): string[] {
  const errors: string[] = [];
  if (typeof f !== 'object' || f === null || Array.isArray(f)) {
    errors.push(`${path} must be a non-array object`);
    return errors;
  }
  const field = f as Record<string, unknown>;

  if (typeof field.name !== 'string' || field.name.trim().length === 0) {
    errors.push(`${path}.name must be a non-empty string`);
  }
  if (typeof field.label !== 'string') {
    errors.push(`${path}.label must be a string`);
  }
  if (!FIELD_TYPES.includes(field.type as FieldType)) {
    errors.push(`${path}.type invalid: ${String(field.type)}`);
  }
  if (field.type === 'select') {
    if (!Array.isArray(field.options) || field.options.length === 0) {
      errors.push(`${path}.options must be a non-empty array for select`);
    }
  }
  if (field.default !== undefined) {
    const d = field.default;
    if (typeof d !== 'string' && typeof d !== 'number' && typeof d !== 'boolean') {
      errors.push(`${path}.default must be string|number|boolean`);
    }
  }
  return errors;
}

// Convenience: validate a value already narrowed to Template.
export function assertTemplate(t: Template): void {
  const r = validateTemplate(t);
  if (!r.ok) throw new Error(`Invalid template: ${r.errors.join('; ')}`);
}

// ============================================================================
// Value-level validation (T7): catch bad input BEFORE interpolation.
// ============================================================================

/** IPv4 or IPv6. Uses Node's authoritative net.isIP (0 = not an IP). */
export function validateIp(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (v.length === 0) return false;
  return net.isIP(v) !== 0;
}

/** Integer port in [1, 65535]. Accepts a number or numeric string. */
export function validatePort(value: unknown): boolean {
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(n)) return false;
  return n >= 1 && n <= 65535;
}

/** Finite number. Accepts a number or numeric string. */
export function validateNumber(value: unknown): boolean {
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isFinite(n);
}

/**
 * Validate one field value against its schema. Returns error strings
 * (empty array = valid). `required` is only enforced when explicitly true;
 * otherwise a missing value is skipped (defaults fill in at fill time).
 */
export function validateFieldValue(field: Field, value: unknown): string[] {
  const errors: string[] = [];
  const label = field.label || field.name;
  const missing =
    value === undefined || value === null ||
    (typeof value === 'string' && value.trim().length === 0);

  if (field.required === true && missing) {
    errors.push(`${label}: is required`);
    return errors;
  }
  if (missing) return errors; // optional + absent -> nothing to validate

  switch (field.type) {
    case 'ip':
      if (!validateIp(value)) errors.push(`${label}: not a valid IPv4/IPv6 address`);
      break;
    case 'port':
      if (!validatePort(value)) errors.push(`${label}: port must be an integer 1-65535`);
      break;
    case 'number':
      if (!validateNumber(value)) errors.push(`${label}: must be a number`);
      break;
    case 'select':
      if (!field.options.includes(String(value))) {
        errors.push(`${label}: must be one of [${field.options.join(', ')}]`);
      }
      break;
    case 'boolean': {
      const truthy = value === true || value === 'true' || value === 1 || value === '1';
      const falsy = value === false || value === 'false' || value === 0 || value === '0';
      if (!truthy && !falsy) errors.push(`${label}: must be a boolean`);
      break;
    }
    case 'string':
    case 'textarea':
      if (typeof value !== 'string') errors.push(`${label}: must be a string`);
      break;
  }
  return errors;
}

/** Validate every field value for a template. Returns combined errors. */
export function validateValues(
  template: Template,
  values: Record<string, unknown>
): ValidationResult {
  const errors: string[] = [];
  for (const field of template.fields) {
    errors.push(...validateFieldValue(field, values[field.name]));
  }
  return { ok: errors.length === 0, errors };
}
