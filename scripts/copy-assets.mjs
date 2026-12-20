// Copies non-TS runtime assets (html/css/json) from src/ into dist/src/,
// preserving structure, so the compiled app can load them at runtime (and in asar).
import { readdir, readFile, writeFile, mkdir } from 'fs/promises';
import { join, relative, extname, dirname } from 'path';

const SRC = 'src';
const DEST = 'dist/src';
const ASSET_EXTS = new Set(['.html', '.css', '.json']);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      await walk(full);
    } else if (ASSET_EXTS.has(extname(e.name))) {
      const rel = relative(SRC, full);
      const out = join(DEST, rel);
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, await readFile(full));
      console.log('  copied', rel);
    }
  }
}

await walk(SRC);
console.log('copy-assets: done');
