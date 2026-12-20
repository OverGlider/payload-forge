import { ipcMain, app } from 'electron';
import { listCatalog, getTemplateById } from '../src/catalog';
import { generate, type GenerateRequest } from '../src/engine/generate';
import { validateValues } from '../src/engine/validate';
import type { GenerateRequestIPC, GenerateResponseIPC } from '../src/types';

// v1: catalog bundled at build-time (NO fetch/HTTP at runtime).
// Handlers only ever return local data. fill/encode run HERE (main) because the
// renderer is sandboxed and encoders need Buffer.
export function registerIpc(): void {
  ipcMain.handle('app:version', () => app.getVersion());

  ipcMain.handle('catalog:list', () => listCatalog());

  ipcMain.handle('catalog:get', (_e, id: string) => getTemplateById(id) ?? null);

  ipcMain.handle('catalog:generate', (_e, req: GenerateRequestIPC): GenerateResponseIPC => {
    const template = getTemplateById(req.templateId);
    if (!template) return { ok: false, error: `unknown template: ${req.templateId}` };
    try {
      // T7: validate field VALUES before interpolation so bad input never
      // reaches fill()/encoders (e.g. malformed IP, out-of-range port).
      const values = req.values ?? {};
      const vv = validateValues(template, values);
      if (!vv.ok) return { ok: false, error: `invalid input: ${vv.errors.join('; ')}` };

      const payload: GenerateRequest = {
        template,
        values,
        variant: req.variant ?? 'raw',
        quoteContext: req.quoteContext ?? 'none',
        lineEnding: req.lineEnding ?? 'LF',
        trailingNewline: Boolean(req.trailingNewline),
        encoders: Array.isArray(req.encoders) ? req.encoders : [],
      };
      return { ok: true, result: generate(payload) };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  });
}
