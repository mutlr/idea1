/** Writes docs/sw.js with the current file list and a version made from their contents. Run after any change. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const app = new URL('../docs/', import.meta.url);
const files = readdirSync(app, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js' && !f.parentPath.includes('/vendor') && f.name !== 'LICENSE.txt' && !f.name.startsWith('.'))
  .map((f) => `${f.parentPath}/${f.name}`.replace(/\/+/g, '/').slice(app.pathname.length)).sort();
const template = readFileSync(new URL('sw.template.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(template);
for (const f of files) hash.update(f).update(readFileSync(new URL(f, app)));
const version = hash.digest('hex').slice(0, 12);
writeFileSync(new URL('sw.js', app), template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...files], null, 1)));
console.log(`sw.js ${version}, ${files.length} files`);
