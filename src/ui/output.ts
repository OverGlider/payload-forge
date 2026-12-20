import type {
  Template, OutputFormat, EscapeContext, LineEnding, EncoderName, EncoderStep,
} from '../types';
import type { GenerateResult } from '../engine/generate';

// ============================================================================
// Output (T6): copy-paste-ready viewer.
//   - variant tabs (raw/url/base64) from template.outputFormats
//   - per-context quoting (none/shell/sql/url/html)
//   - line endings (LF/CRLF) + trailing newline
//   - ordered encoder chain (add / reorder / remove)
//   - copy button
// Emits onOptions(opts) whenever any control changes; renderer calls generate().
// ============================================================================

export interface OutputOptions {
  variant: OutputFormat;
  quoteContext: EscapeContext;
  lineEnding: LineEnding;
  trailingNewline: boolean;
  encoders: EncoderStep[];
}

export interface OutputHandlers {
  onOptions: (opts: OutputOptions) => void;
}

export interface OutputController {
  update: (result: GenerateResult) => void;
  getOptions: () => OutputOptions;
  setError: (msg: string | null) => void;
}

const QUOTE_CONTEXTS: EscapeContext[] = ['none', 'shell', 'sql', 'url', 'html'];
const LINE_ENDINGS: LineEnding[] = ['LF', 'CRLF'];

/** Copy text to clipboard with an execCommand fallback (file:// safe). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function renderOutput(
  root: HTMLElement,
  template: Template,
  handlers: OutputHandlers
): OutputController {
  root.innerHTML = '';

  const state: OutputOptions = {
    variant: template.outputFormats[0] ?? 'raw',
    quoteContext: 'none',
    lineEnding: template.lineEnding ?? 'LF',
    trailingNewline: template.trailingNewline ?? false,
    encoders: [],
  };

  const emit = (): void => handlers.onOptions({ ...state, encoders: [...state.encoders] });

  // ---- header ----
  const header = document.createElement('div');
  header.className = 'output-header';
  const h2 = document.createElement('h2');
  h2.className = 'form-title';
  h2.textContent = 'Output';
  header.appendChild(h2);

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn btn-primary';
  copyBtn.textContent = 'Copy';
  header.appendChild(copyBtn);
  root.appendChild(header);

  // ---- error line ----
  const errorEl = document.createElement('div');
  errorEl.className = 'output-error';
  errorEl.style.display = 'none';
  root.appendChild(errorEl);

  // ---- output display ----
  const display = document.createElement('textarea');
  display.className = 'output-display';
  display.readOnly = true;
  display.rows = 6;
  display.spellcheck = false;
  root.appendChild(display);

  // ---- variant tabs ----
  const variantRow = document.createElement('div');
  variantRow.className = 'control-row';
  const variantLabel = document.createElement('span');
  variantLabel.className = 'control-label';
  variantLabel.textContent = 'Variant';
  variantRow.appendChild(variantLabel);
  const variantTabs = document.createElement('div');
  variantTabs.className = 'tabs';
  for (const fmt of template.outputFormats) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab' + (fmt === state.variant ? ' active' : '');
    tab.dataset.fmt = fmt;
    tab.textContent = fmt;
    tab.addEventListener('click', () => {
      state.variant = fmt;
      variantTabs.querySelectorAll<HTMLElement>('.tab').forEach((t) =>
        t.classList.toggle('active', t.dataset.fmt === fmt));
      emit();
    });
    variantTabs.appendChild(tab);
  }
  variantRow.appendChild(variantTabs);
  root.appendChild(variantRow);

  // ---- quote context + line ending + trailing newline ----
  const optsRow = document.createElement('div');
  optsRow.className = 'control-row control-row-wrap';

  const quoteSel = document.createElement('select');
  quoteSel.className = 'control-select';
  for (const ctx of QUOTE_CONTEXTS) {
    const o = document.createElement('option');
    o.value = ctx; o.textContent = `quote: ${ctx}`;
    quoteSel.appendChild(o);
  }
  quoteSel.value = state.quoteContext;
  quoteSel.addEventListener('change', () => {
    state.quoteContext = quoteSel.value as EscapeContext;
    emit();
  });
  optsRow.appendChild(quoteSel);

  const leSel = document.createElement('select');
  leSel.className = 'control-select';
  for (const le of LINE_ENDINGS) {
    const o = document.createElement('option');
    o.value = le; o.textContent = le;
    leSel.appendChild(o);
  }
  leSel.value = state.lineEnding;
  leSel.addEventListener('change', () => {
    state.lineEnding = leSel.value as LineEnding;
    emit();
  });
  optsRow.appendChild(leSel);

  const nlLabel = document.createElement('label');
  nlLabel.className = 'inline-check';
  const nlCheck = document.createElement('input');
  nlCheck.type = 'checkbox';
  nlCheck.checked = state.trailingNewline;
  nlCheck.addEventListener('change', () => {
    state.trailingNewline = nlCheck.checked;
    emit();
  });
  nlLabel.appendChild(nlCheck);
  nlLabel.appendChild(document.createTextNode(' trailing newline'));
  optsRow.appendChild(nlLabel);
  root.appendChild(optsRow);

  // ---- encoder chain ----
  const encRow = document.createElement('div');
  encRow.className = 'control-row control-row-wrap';
  const encLabel = document.createElement('span');
  encLabel.className = 'control-label';
  encLabel.textContent = 'Encoder chain';
  encRow.appendChild(encLabel);

  const addSel = document.createElement('select');
  addSel.className = 'control-select encoder-add';
  const placeholder = document.createElement('option');
  placeholder.value = ''; placeholder.textContent = '+ add encoder…';
  addSel.appendChild(placeholder);
  for (const enc of template.encoders) {
    if (enc === 'none') continue;
    const o = document.createElement('option');
    o.value = enc; o.textContent = enc;
    addSel.appendChild(o);
  }
  addSel.addEventListener('change', () => {
    const v = addSel.value;
    if (v) {
      state.encoders.push({ encoder: v as EncoderName });
      addSel.value = '';
      renderChain();
      emit();
    }
  });
  encRow.appendChild(addSel);
  root.appendChild(encRow);

  const chainEl = document.createElement('div');
  chainEl.className = 'encoder-chain';
  root.appendChild(chainEl);

  function renderChain(): void {
    chainEl.innerHTML = '';
    state.encoders.forEach((step, i) => {
      const chip = document.createElement('span');
      chip.className = 'encoder-chip';
      chip.textContent = `${i + 1}. ${step.encoder}`;

      const up = document.createElement('button');
      up.type = 'button'; up.textContent = '↑'; up.title = 'move up';
      up.addEventListener('click', () => {
        if (i > 0) {
          [state.encoders[i - 1], state.encoders[i]] = [state.encoders[i]!, state.encoders[i - 1]!];
          renderChain(); emit();
        }
      });
      const down = document.createElement('button');
      down.type = 'button'; down.textContent = '↓'; down.title = 'move down';
      down.addEventListener('click', () => {
        if (i < state.encoders.length - 1) {
          [state.encoders[i + 1], state.encoders[i]] = [state.encoders[i]!, state.encoders[i + 1]!];
          renderChain(); emit();
        }
      });
      const rm = document.createElement('button');
      rm.type = 'button'; rm.textContent = '×'; rm.title = 'remove';
      rm.addEventListener('click', () => {
        state.encoders.splice(i, 1);
        renderChain(); emit();
      });

      chip.appendChild(up); chip.appendChild(down); chip.appendChild(rm);
      chainEl.appendChild(chip);
    });
    if (state.encoders.length === 0) {
      const none = document.createElement('span');
      none.className = 'muted';
      none.textContent = '(none — raw output)';
      chainEl.appendChild(none);
    }
  }
  renderChain();

  // ---- copy ----
  let lastFinal = '';
  copyBtn.addEventListener('click', () => {
    void copyText(lastFinal).then((ok) => {
      copyBtn.textContent = ok ? 'Copied!' : 'Copy failed';
      window.setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1200);
    });
  });

  return {
    update(result: GenerateResult): void {
      lastFinal = result.final;
      display.value = result.final;
      errorEl.style.display = 'none';
    },
    getOptions(): OutputOptions {
      return { ...state, encoders: [...state.encoders] };
    },
    setError(msg: string | null): void {
      if (msg) {
        errorEl.textContent = msg;
        errorEl.style.display = 'block';
        display.value = '';
      } else {
        errorEl.style.display = 'none';
      }
    },
  };
}
