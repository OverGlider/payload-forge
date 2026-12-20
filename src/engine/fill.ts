import type { Template, Field, EscapeContext } from '../types';

// ============================================================================
// Fill engine (T2): {{field}} interpolation with per-context escaping.
//
// Per-context escaping is bug #1: shell vs SQL vs URL escape differently.
// These rules transform a raw field VALUE so it is represented correctly in the
// target context. Structured/validated fields (ip/port/number/select/boolean)
// default to raw insertion; free-text fields (string/textarea) are escaped per
// the template's escapeContext (or a per-field `escape` override).
// ============================================================================

export function shellEscape(value: string): string {
  // POSIX: wrap in single quotes; escape embedded single quotes as '\''.
  // Control chars (incl. NUL) are preserved as-is at the engine level.
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

export function sqlEscape(value: string): string {
  // Standard SQL: double single-quotes; escape backslash (MySQL-style).
  return value.replace(/'/g, "''").replace(/\\/g, '\\\\');
}

export function urlEscape(value: string): string {
  // Percent-encode. NUL -> %00, space -> %20, quotes -> %27/%22.
  return encodeURIComponent(value);
}

export function htmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeForContext(value: string, context: EscapeContext): string {
  switch (context) {
    case 'shell': return shellEscape(value);
    case 'sql': return sqlEscape(value);
    case 'url': return urlEscape(value);
    case 'html': return htmlEscape(value);
    case 'none':
    default: return value;
  }
}

// ---- Inverse rules (best-effort; for round-trip / decoding) ----

export function shellUnescape(value: string): string {
  // Undo single-quote wrapping produced by shellEscape.
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/'\\''/g, "'");
  }
  return value;
}

export function sqlUnescape(value: string): string {
  return value.replace(/''/g, "'").replace(/\\\\/g, '\\');
}

export function urlUnescape(value: string): string {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function htmlUnescape(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

export function unescapeForContext(value: string, context: EscapeContext): string {
  switch (context) {
    case 'shell': return shellUnescape(value);
    case 'sql': return sqlUnescape(value);
    case 'url': return urlUnescape(value);
    case 'html': return htmlUnescape(value);
    case 'none':
    default: return value;
  }
}

/** Structured/validated fields are inserted raw unless a per-field override says otherwise. */
function isStructured(field: Field): boolean {
  return field.type !== 'string' && field.type !== 'textarea';
}

function effectiveContext(field: Field, templateCtx: EscapeContext): EscapeContext {
  if (field.escape !== undefined) return field.escape;
  if (isStructured(field)) return 'none';
  return templateCtx;
}

function fieldValueToString(field: Field, values: Record<string, unknown>): string {
  const raw = values[field.name];
  if (raw !== undefined && raw !== null) return String(raw);
  if (field.default !== undefined) return String(field.default);
  return '';
}

/**
 * Interpolate {{field}} placeholders in template.template using values.
 * - Free-text fields (string/textarea) are escaped per their effective context.
 * - Structured fields (ip/port/number/select/boolean) are inserted raw by default.
 * - Unknown placeholders throw (catches template typos early, no silent output).
 */
export function fill(
  template: Template,
  values: Record<string, unknown>,
  context?: EscapeContext
): string {
  const templateCtx: EscapeContext = context ?? template.escapeContext ?? 'none';
  const fieldByName = new Map<string, Field>();
  for (const f of template.fields) fieldByName.set(f.name, f);

  return template.template.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_m: string, name: string) => {
    const field = fieldByName.get(name);
    if (!field) {
      throw new Error(`fill: unknown placeholder {{${name}}} in template "${template.id}"`);
    }
    const value = fieldValueToString(field, values);
    return escapeForContext(value, effectiveContext(field, templateCtx));
  });
}
