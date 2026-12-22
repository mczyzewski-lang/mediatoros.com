// Builds dist/MediatorOS.html: one file with JS and CSS inlined, so it runs
// offline from file:// and inside a sandboxed iframe.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
let html = readFileSync(join(dist, 'index.html'), 'utf8');
let script = '';

html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_m, file) => {
  return `<style>${readFileSync(join(dist, file), 'utf8')}</style>`;
});
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_m, file) => {
  script = readFileSync(join(dist, file), 'utf8').replace(/<\/script/gi, '<\\/script');
  return '';
});
if (!script) throw new Error('make-portable: no script found in dist/index.html');
html = html.replace('</body>', () => `<script type="module">${script}</script>\n</body>`);
if (/(src|href)="(\.\/|https?:)/.test(html)) throw new Error('make-portable: external reference left in portable file');
writeFileSync(join(dist, 'MediatorOS.html'), html);
console.log(`dist/MediatorOS.html ${(html.length / 1024).toFixed(0)} kB`);
