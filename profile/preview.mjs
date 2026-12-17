// Local preview: README.md shown in light and dark, side by side, at GitHub's
// README width (about 838px). Run: npm run preview, then open the printed link.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4173;

// Builds the page from README.md, forcing one colour scheme per column.
export async function previewHtml() {
  const readme = await readFile(path.join(root, 'README.md'), 'utf8');
  const body = readme.replace(/<!--[\s\S]*?-->/g, '');
  const light = body.replace(/<source[^>]*>/g, '');
  const dark = light.replace(/-light\.svg/g, '-dark.svg');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Profile README preview</title>
<style>
  body{margin:0;font-family:system-ui,sans-serif;background:#e9e9e9}
  header{padding:12px 20px;font-size:14px;color:#333}
  .cols{display:flex;gap:20px;padding:0 20px 40px;flex-wrap:wrap;justify-content:center}
  .col{width:838px;padding:24px 32px;border-radius:8px;box-sizing:content-box}
  .col h2{font-size:13px;font-weight:600;margin:0 0 12px;opacity:.6}
  .light{background:#ffffff;color:#1f2328}
  .dark{background:#0d1117;color:#e6edf3}
  p{margin:0 0 16px} img{vertical-align:middle;max-width:100%}
</style></head><body>
<header>GitHub README preview: each column is 838px wide, the width of a profile README.</header>
<div class="cols">
  <div class="col light"><h2>LIGHT</h2>${light}</div>
  <div class="col dark"><h2>DARK</h2>${dark}</div>
</div></body></html>`;
}

const types = { '.svg': 'image/svg+xml', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg' };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(await previewHtml());
      }
      const file = path.join(root, path.normalize(url));
      if (!file.startsWith(root)) throw new Error('outside');
      const buf = await readFile(file);
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' });
      res.end(buf);
    } catch {
      res.writeHead(404).end('not found');
    }
  }).listen(port, () => console.log(`preview: http://localhost:${port}`));
}
