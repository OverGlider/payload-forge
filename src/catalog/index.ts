import * as fs from 'fs';
import * as path from 'path';
import type { Template, CatalogSummary } from '../types';
import { validateTemplate } from '../engine/validate';

// Catalog is bundled at build time (no fetch/HTTP at runtime). We read the local
// JSON tree relative to this module, which works in dev (tsx, src/), in the compiled
// app (dist/), and inside an asar archive (Electron patches fs for asar).
const TEMPLATES_DIR = path.join(__dirname, 'templates');

function walkJsonFiles(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJsonFiles(full));
    else if (entry.name.endsWith('.json')) out.push(full);
  }
  return out;
}

function loadAll(): Template[] {
  const templates: Template[] = [];
  for (const file of walkJsonFiles(TEMPLATES_DIR)) {
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      console.warn(`[catalog] failed to parse ${file}: ${e}`);
      continue;
    }
    const result = validateTemplate(raw);
    if (!result.ok) {
      // Anti-loop rule 6: mark TODO and move on; never crash the whole catalog.
      console.warn(`[catalog] skipping invalid ${path.basename(file)}: ${result.errors.join('; ')}`);
      continue;
    }
    templates.push(raw as Template);
  }
  return templates;
}

let cache: Template[] | null = null;

export function getCatalog(): Template[] {
  if (cache === null) cache = loadAll();
  return cache;
}

export function getTemplateById(id: string): Template | undefined {
  return getCatalog().find((t) => t.id === id);
}

export function listCatalog(): CatalogSummary[] {
  return getCatalog().map((t) => ({
    id: t.id,
    category: t.category,
    name: t.name,
    description: t.description,
  }));
}

export function listCategories(): string[] {
  const cats = new Set(getCatalog().map((t) => t.category));
  return Array.from(cats).sort();
}
