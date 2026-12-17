// Checks every card: well-formed XML, no scripts or outside files, font embedded.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cards');

// Small well-formedness check: tags balance, attributes are quoted.
function wellFormed(xml) {
  const stack = [];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|<|&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-fA-F]+;)/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[0].startsWith('<!--') || m[0].startsWith('<?')) continue;
    if (m[0] === '<') return `stray "<" at ${m.index}`;
    if (m[0].startsWith('&')) return `bad "&" at ${m.index}`;
    const [, close, name, , self] = m;
    if (self) continue;
    if (close) { if (stack.pop() !== name) return `mismatched </${name}> at ${m.index}`; }
    else stack.push(name);
  }
  return stack.length ? `unclosed <${stack.pop()}>` : null;
}

let failed = 0;
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
for (const f of files) {
  const svg = await readFile(path.join(dir, f), 'utf8');
  const problems = [];
  const wf = wellFormed(svg);
  if (wf) problems.push(wf);
  if (/<script|on\w+="/i.test(svg)) problems.push('has script');
  if (/(href|src)="(?!#|data:)/.test(svg) || /url\((?!#|data:)/.test(svg)) problems.push('loads an outside file');
  if (!svg.includes("font-family:'JBM'")) problems.push('no embedded font');
  if (!svg.includes('prefers-reduced-motion')) problems.push('no reduced-motion rule');
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${f} ${(svg.length / 1024).toFixed(0)} KB${problems.length ? ' - ' + problems.join(', ') : ''}`);
  if (problems.length) failed++;
}
console.log(failed ? `${failed} card(s) failed` : `all ${files.length} cards passed`);
process.exit(failed ? 1 : 0);
