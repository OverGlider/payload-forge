// ============================================================================
// UI smoke test (T6): a minimal DOM shim exercises the render functions headlessly.
// Not a faithful browser — just enough DOM to prove sidebar/form/output build the
// right structure, wire events, and expose the right controllers.
// ============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Template, CatalogSummary } from '../types';
// Static imports are fine: sidebar/form/output never touch `document` at module
// load (only inside the render functions), so the shim globals installed below
// are in place before any render call. (No top-level await: tsconfig is CommonJS.)
import { renderSidebar, setActive } from './sidebar';
import { renderForm } from './form';
import { renderOutput } from './output';

// ---- minimal DOM shim ----
class El {
  tagName: string;
  children: El[] = [];
  parentNode: El | null = null;
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  _attrs: Record<string, string> = {};
  _listeners: Record<string, Array<(e?: unknown) => void>> = {};
  _text = '';
  value = '';
  checked = false;
  type = '';
  className = '';
  id = '';
  title = '';
  placeholder = '';
  rows = 0;
  min = '';
  max = '';
  readOnly = false;
  spellcheck = false;

  constructor(tag: string) { this.tagName = tag.toUpperCase(); }

  get textContent(): string {
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v: string) { this._text = v; this.children = []; }
  set innerHTML(_v: string) { this.children = []; this._text = ''; }
  get innerHTML(): string { return ''; }

  appendChild(c: El): El { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c: El): El { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; }
  remove(): void { this.parentNode?.removeChild(this); }

  setAttribute(n: string, v: string): void {
    this._attrs[n] = v;
    if (n === 'id') this.id = v;
    if (n === 'class') this.className = v;
    if (n === 'type') this.type = v;
  }
  getAttribute(n: string): string | null { return this._attrs[n] ?? null; }

  addEventListener(t: string, fn: (e?: unknown) => void): void {
    (this._listeners[t] ||= []).push(fn);
  }
  dispatch(t: string): void {
    for (const fn of this._listeners[t] ?? []) fn({ type: t, target: this });
  }
  click(): void { this.dispatch('click'); }
  focus(): void { /* noop */ }
  select(): void { /* noop */ }

  querySelectorAll(sel: string): El[] {
    const out: El[] = [];
    const walk = (el: El): void => {
      for (const c of el.children) { if (matches(c, sel)) out.push(c); walk(c); }
    };
    walk(this);
    return out;
  }

  get classList() {
    const self = this;
    const set = (): Set<string> => new Set(self.className.split(/\s+/).filter(Boolean));
    const write = (s: Set<string>): void => { self.className = [...s].join(' '); };
    return {
      add: (c: string): void => { const s = set(); s.add(c); write(s); },
      remove: (c: string): void => { const s = set(); s.delete(c); write(s); },
      contains: (c: string): boolean => set().has(c),
      toggle: (c: string, force?: boolean): boolean => {
        const s = set();
        const want = force ?? !s.has(c);
        if (want) s.add(c); else s.delete(c);
        write(s);
        return want;
      },
    };
  }
}
class HTMLInputElement extends El {}
class HTMLSelectElement extends El {}
class HTMLTextAreaElement extends El {}

function matches(el: El, sel: string): boolean {
  if (sel.startsWith('.')) return el.className.split(/\s+/).includes(sel.slice(1));
  return el.tagName === sel.toUpperCase();
}
function findById(root: El, id: string): El | null {
  if (root.id === id) return root;
  for (const c of root.children) { const f = findById(c, id); if (f) return f; }
  return null;
}

const bodyEl = new El('body');
const documentShim = {
  createElement(tag: string): El {
    if (tag === 'select') return new HTMLSelectElement('select');
    if (tag === 'input') return new HTMLInputElement('input');
    if (tag === 'textarea') return new HTMLTextAreaElement('textarea');
    return new El(tag);
  },
  createTextNode(text: string): El { const e = new El('#text'); e._text = text; return e; },
  getElementById(id: string): El | null { return findById(bodyEl, id); },
  body: bodyEl,
  execCommand(): boolean { return true; },
};

// Install globals BEFORE importing the UI modules (they read these at call time).
const g = globalThis as Record<string, unknown>;
g.document = documentShim;
g.window = { isSecureContext: false, setTimeout: (fn: () => void): unknown => setTimeout(fn, 0) };
g.navigator = { clipboard: { writeText: async (): Promise<void> => { /* noop */ } } };
g.HTMLInputElement = HTMLInputElement;
g.HTMLSelectElement = HTMLSelectElement;
g.HTMLTextAreaElement = HTMLTextAreaElement;

const sampleTemplate: Template = {
  id: 'test.demo', category: 'demo', name: 'Demo template', description: 'demo desc',
  fields: [
    { name: 'lhost', type: 'ip', label: 'LHOST', default: '127.0.0.1' },
    { name: 'lport', type: 'port', label: 'LPORT', default: '4444' },
    { name: 'shell', type: 'select', label: 'Shell', options: ['sh', 'bash'], default: 'bash' },
    { name: 'note', type: 'string', label: 'Note', default: 'hello' },
    { name: 'flag', type: 'boolean', label: 'Flag', default: true },
  ],
  template: 'x {{lhost}} {{lport}}',
  outputFormats: ['raw', 'url', 'base64'],
  encoders: ['none', 'base64', 'hex'],
  escapeContext: 'none',
};

test('renderSidebar builds category headers + items and fires onSelect', () => {
  const root = new El('div');
  const summaries: CatalogSummary[] = [
    { id: 'revshell.bash', category: 'revshell', name: 'Bash', description: 'd' },
    { id: 'sqli.mysql.union', category: 'sqli', name: 'MySQL', description: 'd' },
  ];
  let selected = '';
  renderSidebar(root, summaries, { onSelect: (id) => { selected = id; } });
  const cats = root.querySelectorAll('.sidebar-category');
  assert.equal(cats.length, 2, 'two category headers');
  const items = root.querySelectorAll('.sidebar-item');
  assert.equal(items.length, 2, 'two items');
  items[0]!.click();
  assert.equal(selected, 'revshell.bash');
  setActive(root, 'sqli.mysql.union');
  assert.ok(items[1]!.classList.contains('active'));
  assert.ok(!items[0]!.classList.contains('active'));
});

test('renderForm builds a control per field and emits default values', () => {
  const root = new El('div');
  let emitted: Record<string, unknown> | null = null;
  const ctrl = renderForm(root, sampleTemplate, { onValues: (v) => { emitted = v; } });
  const fields = root.querySelectorAll('.field');
  assert.equal(fields.length, 5, 'five field wrappers');
  // initial emit happened with defaults
  assert.ok(emitted, 'onValues emitted on render');
  assert.equal(emitted!['lhost'], '127.0.0.1');
  assert.equal(emitted!['shell'], 'bash');
  assert.equal(emitted!['flag'], true);
  const vals = ctrl.getValues();
  assert.equal(vals['note'], 'hello');
  assert.equal(vals['lport'], 4444);
});

test('renderForm re-emits when an input changes', () => {
  const root = new El('div');
  const seen: Record<string, unknown>[] = [];
  renderForm(root, sampleTemplate, { onValues: (v) => seen.push(v) });
  // find the lhost text input and change it
  const inputs = root.querySelectorAll('input');
  const lhostInput = inputs.find((i) => i.id === 'field-lhost');
  assert.ok(lhostInput, 'lhost input exists');
  lhostInput!.value = '10.0.0.1';
  lhostInput!.dispatch('input');
  const last = seen[seen.length - 1];
  assert.equal(last!['lhost'], '10.0.0.1');
});

test('renderOutput builds variant tabs, quote select, encoder chain, copy button', () => {
  const root = new El('div');
  let opts: unknown = null;
  const ctrl = renderOutput(root, sampleTemplate, { onOptions: (o) => { opts = o; } });
  const tabs = root.querySelectorAll('.tab');
  assert.equal(tabs.length, 3, 'three variant tabs (raw/url/base64)');
  assert.ok(tabs[0]!.classList.contains('active'), 'first tab active by default');
  // default options
  const o = ctrl.getOptions();
  assert.equal(o.variant, 'raw');
  assert.equal(o.quoteContext, 'none');
  assert.equal(o.lineEnding, 'LF');
  assert.equal(o.encoders.length, 0);
  // switching variant tab updates state + emits
  tabs[1]!.click();
  assert.equal(ctrl.getOptions().variant, 'url');
  assert.ok(opts, 'onOptions fired');
  // update() sets the display
  ctrl.update({ filled: 'f', encoded: 'e', variantOutput: 'v', final: 'FINAL', variants: { raw: 'r', url: 'u', base64: 'b' } });
  const display = root.querySelectorAll('.output-display');
  assert.equal(display.length, 1);
  assert.equal((display[0] as unknown as { value: string }).value, 'FINAL');
});

test('renderOutput encoder chain add/remove works', () => {
  const root = new El('div');
  const ctrl = renderOutput(root, sampleTemplate, { onOptions: () => { /* noop */ } });
  // add an encoder via the add-select (uniquely classed .encoder-add)
  const addSel = root.querySelectorAll('.encoder-add')[0];
  assert.ok(addSel, 'add-encoder select exists');
  addSel!.value = 'base64';
  addSel!.dispatch('change');
  assert.equal(ctrl.getOptions().encoders.length, 1);
  assert.equal(ctrl.getOptions().encoders[0]!.encoder, 'base64');
});


