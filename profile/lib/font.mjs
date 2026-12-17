// Embeds JetBrains Mono as base64 WOFF2, cut down to the letters one card uses.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const dir = path.join(path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json')), 'files');
const sources = {};

async function source(weight) {
  sources[weight] ??= readFile(path.join(dir, `jetbrains-mono-latin-${weight}-normal.woff2`));
  return sources[weight];
}

export async function fontFaceCss(chars) {
  let css = '';
  for (const weight of [400, 700]) {
    const set = chars[weight];
    if (!set || set.size === 0) continue;
    const text = [...set].sort().join('') + ' ';
    const buf = await subsetFont(await source(weight), text, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JBM';font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`;
  }
  return css;
}
