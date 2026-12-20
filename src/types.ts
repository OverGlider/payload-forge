// ============================================================================
// PayloadForge — core schema types (T1)
// ============================================================================

// ---------- Field schema ----------
export type FieldType =
  | 'string' | 'number' | 'ip' | 'port'
  | 'select' | 'textarea' | 'boolean';

interface FieldCommon {
  name: string;
  label: string;
  description?: string;
  required?: boolean;
  default?: string | number | boolean;
  /**
   * Per-field override of the escaping context. When set, it wins over the
   * template's escapeContext for this field. Use 'none' to force raw insertion
   * (e.g. a SQLi value that must keep its quotes for the injection to work).
   */
  escape?: EscapeContext;
}

export interface StringField extends FieldCommon { type: 'string'; }
export interface NumberField extends FieldCommon { type: 'number'; }
export interface IpField extends FieldCommon { type: 'ip'; }
export interface PortField extends FieldCommon { type: 'port'; }
export interface TextareaField extends FieldCommon { type: 'textarea'; }
export interface BooleanField extends FieldCommon { type: 'boolean'; }
export interface SelectField extends FieldCommon { type: 'select'; options: string[]; }

export type Field =
  | StringField | NumberField | IpField | PortField
  | SelectField | TextareaField | BooleanField;

// ---------- Contexts / output / encoders ----------
export type EscapeContext = 'shell' | 'sql' | 'url' | 'html' | 'none';
export type OutputFormat = 'raw' | 'url' | 'base64';
export type LineEnding = 'LF' | 'CRLF';

export type EncoderName =
  | 'none' | 'base64' | 'hex' | 'url'
  | 'xor' | 'uppercase' | 'lowercase' | 'comment-insert';

export interface EncoderStep {
  encoder: EncoderName;
  options?: Record<string, unknown>;
}

// ---------- Template contract ----------
export interface Template {
  id: string;
  category: string;
  name: string;
  description: string;
  fields: Field[];
  template: string;
  outputFormats: OutputFormat[];
  encoders: EncoderName[];
  /** Default per-context escaping applied to free-text fields during fill. */
  escapeContext?: EscapeContext;
  lineEnding?: LineEnding;
  trailingNewline?: boolean;
}

// ---------- Catalog summary (sidebar) ----------
export interface CatalogSummary {
  id: string;
  category: string;
  name: string;
  description: string;
}

// ---------- Preload bridge API ----------

/** Serializable request sent from renderer -> main for fill+encode+output. */
export interface GenerateRequestIPC {
  templateId: string;
  values: Record<string, unknown>;
  variant: OutputFormat;
  quoteContext: EscapeContext;
  lineEnding: LineEnding;
  trailingNewline: boolean;
  encoders: EncoderStep[];
}

/** Result returned from main (ok) or an error string (not ok). */
export type GenerateResponseIPC =
  | { ok: true; result: import('./engine/generate').GenerateResult }
  | { ok: false; error: string };

export interface BridgeApi {
  version(): Promise<string>;
  listCatalog(): Promise<CatalogSummary[]>;
  getTemplate(id: string): Promise<Template | null>;
  generate(req: GenerateRequestIPC): Promise<GenerateResponseIPC>;
  send(channel: string, ...args: unknown[]): void;
}

declare global {
  interface Window {
    payloadForge?: BridgeApi;
  }
}
