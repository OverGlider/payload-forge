import { contextBridge, ipcRenderer } from 'electron';
import type { BridgeApi, GenerateRequestIPC, GenerateResponseIPC, CatalogSummary, Template } from '../src/types';

// Minimal, typed bridge. v1 = templating only; NO shelling to system tools.
// The renderer is sandboxed; it can ONLY reach main through these functions.
const ALLOWED_SEND = ['app:version'] as const;

const api: BridgeApi = {
  version: (): Promise<string> => ipcRenderer.invoke('app:version'),
  listCatalog: (): Promise<CatalogSummary[]> => ipcRenderer.invoke('catalog:list'),
  getTemplate: (id: string): Promise<Template | null> => ipcRenderer.invoke('catalog:get', id),
  generate: (req: GenerateRequestIPC): Promise<GenerateResponseIPC> =>
    ipcRenderer.invoke('catalog:generate', req),
  send: (channel: string, ...args: unknown[]): void => {
    if ((ALLOWED_SEND as readonly string[]).includes(channel)) {
      ipcRenderer.send(channel, ...args);
    }
  },
};

contextBridge.exposeInMainWorld('payloadForge', api);
