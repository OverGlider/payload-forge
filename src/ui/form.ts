import type { Template, Field } from '../types';

// ============================================================================
// Form (T6): renders an input control per schema field, emits values on change.
// Field types: string, number, ip, port, select, textarea, boolean.
// ============================================================================

export interface FormHandlers {
  onValues: (values: Record<string, unknown>) => void;
}

export interface FormController {
  getValues: () => Record<string, unknown>;
}

type AnyInput = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function makeInput(field: Field): AnyInput {
  switch (field.type) {
    case 'select': {
      const sel = document.createElement('select');
      for (const opt of field.options) {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        sel.appendChild(o);
      }
      if (typeof field.default === 'string') sel.value = field.default;
      return sel;
    }
    case 'boolean': {
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = field.default === true || field.default === 'true';
      return cb;
    }
    case 'textarea': {
      const ta = document.createElement('textarea');
      ta.rows = 4;
      if (typeof field.default === 'string') ta.value = field.default;
      return ta;
    }
    case 'number':
    case 'port': {
      const inp = document.createElement('input');
      inp.type = 'number';
      if (field.type === 'port') { inp.min = '1'; inp.max = '65535'; }
      if (field.default !== undefined) inp.value = String(field.default);
      return inp;
    }
    case 'ip': {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.placeholder = 'IPv4 or IPv6';
      if (typeof field.default === 'string') inp.value = field.default;
      return inp;
    }
    case 'string':
    default: {
      const inp = document.createElement('input');
      inp.type = 'text';
      if (typeof field.default === 'string') inp.value = field.default;
      return inp;
    }
  }
}

function readValue(field: Field, el: AnyInput): unknown {
  if (field.type === 'boolean') return (el as HTMLInputElement).checked;
  if (field.type === 'number' || field.type === 'port') {
    const v = (el as HTMLInputElement).value;
    return v === '' ? undefined : Number(v);
  }
  return (el as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
}

export function renderForm(
  root: HTMLElement,
  template: Template,
  handlers: FormHandlers
): FormController {
  root.innerHTML = '';

  const title = document.createElement('h2');
  title.className = 'form-title';
  title.textContent = template.name;
  root.appendChild(title);

  const desc = document.createElement('p');
  desc.className = 'muted form-desc';
  desc.textContent = template.description;
  root.appendChild(desc);

  const fieldsWrap = document.createElement('div');
  fieldsWrap.className = 'form-fields';
  root.appendChild(fieldsWrap);

  const inputs = new Map<string, { field: Field; el: AnyInput }>();

  const emit = (): void => handlers.onValues(getValues());

  for (const field of template.fields) {
    const el = makeInput(field);
    el.id = `field-${field.name}`;
    inputs.set(field.name, { field, el });

    const wrap = document.createElement('div');
    wrap.className = 'field' + (field.type === 'boolean' ? ' field-boolean' : '');

    const label = document.createElement('label');
    label.className = 'field-label';
    label.setAttribute('for', el.id);
    label.textContent = field.label + (field.required ? ' *' : '');

    if (field.type === 'boolean') {
      // checkbox + inline label
      el.addEventListener('change', emit);
      wrap.appendChild(el);
      wrap.appendChild(label);
    } else {
      wrap.appendChild(label);
      wrap.appendChild(el);
      el.addEventListener('input', emit);
      if (el instanceof HTMLSelectElement) el.addEventListener('change', emit);
    }

    if (field.description) {
      const d = document.createElement('small');
      d.className = 'field-desc';
      d.textContent = field.description;
      wrap.appendChild(d);
    }
    fieldsWrap.appendChild(wrap);
  }

  function getValues(): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    for (const [name, { field, el }] of inputs) {
      values[name] = readValue(field, el);
    }
    return values;
  }

  // Seed the output with defaults immediately.
  emit();
  return { getValues };
}
