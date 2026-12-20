// ============================================================================
// Renderer (T6): orchestrates sidebar -> form -> output -> generate.
//
// The renderer is sandboxed: it NEVER runs fill/encode itself. It collects form
// values + output options and asks MAIN (via the preload bridge) to generate the
// copy-paste result. This keeps Buffer/Node out of the renderer entirely.
// ============================================================================
import type { Template, GenerateRequestIPC } from '../types';
import { renderSidebar, setActive } from './sidebar';
import { renderForm, type FormController } from './form';
import { renderOutput, type OutputController, type OutputOptions } from './output';

let currentTemplate: Template | null = null;
let formCtrl: FormController | null = null;
let outputCtrl: OutputController | null = null;
let currentValues: Record<string, unknown> = {};

function setStatus(text: string): void {
  const el = document.getElementById('bridge-status');
  if (el) el.textContent = text;
}

async function regenerate(): Promise<void> {
  const bridge = window.payloadForge;
  if (!bridge || !currentTemplate || !outputCtrl) return;
  const opts = outputCtrl.getOptions();
  const req: GenerateRequestIPC = {
    templateId: currentTemplate.id,
    values: currentValues,
    variant: opts.variant,
    quoteContext: opts.quoteContext,
    lineEnding: opts.lineEnding,
    trailingNewline: opts.trailingNewline,
    encoders: opts.encoders,
  };
  const res = await bridge.generate(req);
  if (res.ok) outputCtrl.update(res.result);
  else outputCtrl.setError(res.error);
}

function onValues(values: Record<string, unknown>): void {
  currentValues = values;
  void regenerate();
}

function onOptions(_opts: OutputOptions): void {
  void regenerate();
}

async function selectTemplate(id: string): Promise<void> {
  const bridge = window.payloadForge;
  if (!bridge) return;
  const template = await bridge.getTemplate(id);
  if (!template) return;
  currentTemplate = template;

  const sidebar = document.getElementById('sidebar');
  if (sidebar) setActive(sidebar, id);

  const formPanel = document.getElementById('form-panel');
  const outputPanel = document.getElementById('output-panel');
  if (!formPanel || !outputPanel) return;

  // Form first (its initial emit is a no-op until outputCtrl exists), then output.
  formCtrl = renderForm(formPanel, template, { onValues });
  currentValues = formCtrl.getValues();
  outputCtrl = renderOutput(outputPanel, template, { onOptions });

  await regenerate();
}

async function init(): Promise<void> {
  const bridge = window.payloadForge;
  if (!bridge) { setStatus('bridge NOT exposed'); return; }
  try {
    const v = await bridge.version();
    setStatus(`v${v}`);
  } catch { setStatus('bridge error'); }

  try {
    const summaries = await bridge.listCatalog();
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
      renderSidebar(sidebar, summaries, { onSelect: (id) => void selectTemplate(id) });
      const first = summaries[0];
      if (first) await selectTemplate(first.id);
    }
  } catch (e) {
    setStatus('catalog error');
    console.error(e);
  }
}

void init();
