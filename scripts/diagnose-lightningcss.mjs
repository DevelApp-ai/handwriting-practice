// TEMPORARY diagnostic (remove before merge): find the exact CSS construct
// that vite 8's default lightningcss minifier chokes on.
// Builds with cssMinify disabled, then runs lightningcss over the produced
// CSS and prints the failing region with line context.
import { build } from 'vite';
import * as lc from 'lightningcss';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir) => {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
};

console.log('[diag] building with cssMinify=false ...');
await build({ build: { cssMinify: false, outDir: 'dist-diag', emptyOutDir: true } });
console.log('[diag] build done, scanning dist-diag for css ...');

const root = join(process.cwd(), 'dist-diag');
const cssFiles = walk(root).filter((f) => f.endsWith('.css'));
console.log('[diag] found ' + cssFiles.length + ' css file(s)');

for (const file of cssFiles) {
  const code = readFileSync(file);
  console.log('[diag] minify-parsing ' + file.slice(root.length) + ' (' + code.length + ' bytes) ...');
  try {
    lc.transform({ filename: file, code, minify: true, sourceMap: false });
    console.log('[diag] OK: ' + file.slice(root.length) + ' minified without error');
  } catch (e) {
    console.log('[diag] LIGHTNINGCSS ERROR in ' + file.slice(root.length) + ': ' + (e && e.message ? e.message : String(e)));
    try { console.log('[diag] error detail: ' + JSON.stringify(e).slice(0, 600)); } catch (e2) {}
    const loc = (e && e.loc) || (e && e.source && e.source.loc) || null;
    const lines = code.toString('utf8').split('\n');
    if (loc && loc.line) {
      console.log('[diag] failing at line ' + loc.line + ' column ' + (loc.column || '?'));
      const from = Math.max(0, loc.line - 5);
      const to = Math.min(lines.length, loc.line + 3);
      for (let i = from; i < to; i++) {
        const marker = (i + 1 === loc.line) ? ' >>> ' : '     ';
        console.log('[diag] ' + (i + 1) + marker + lines[i].slice(0, 400));
      }
    } else {
      console.log('[diag] no location in error; dumping all at-rule lines:');
      lines.forEach((l, idx) => { if (l.startsWith('@')) console.log('[diag] ' + (idx + 1) + ': ' + l.slice(0, 300)); });
    }
  }
}
console.log('[diag] done');
