// Turns the photo into a 40x40 grid: -1 = background (empty square),
// 0..6 = brightness level (0 darkest). If there is no photo, a plain head-and-
// shoulders placeholder goes through the same steps.
import { access } from 'node:fs/promises';
import sharp from 'sharp';

export const GRID = 40;

const PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
<defs>
<radialGradient id="h" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#d9d9d9"/><stop offset=".6" stop-color="#8a8a8a"/><stop offset="1" stop-color="#3a3a3a"/></radialGradient>
<radialGradient id="b" cx="45%" cy="10%" r="90%"><stop offset="0" stop-color="#9a9a9a"/><stop offset="1" stop-color="#202020"/></radialGradient>
</defs>
<rect width="400" height="400" fill="#f4f4f4"/>
<path d="M40 400c0-90 70-135 160-135s160 45 160 135z" fill="url(#b)"/>
<rect x="168" y="220" width="64" height="60" fill="#5a5a5a"/>
<ellipse cx="200" cy="165" rx="82" ry="98" fill="url(#h)"/>
<path d="M118 150c0-60 36-92 82-92s82 32 82 92c-14-30-40-44-82-44s-68 14-82 44z" fill="#262626"/>
</svg>`;

export async function photoGrid(config, root) {
  let input = null;
  let placeholder = false;
  if (config.photo) {
    try { await access(`${root}/${config.photo}`); input = `${root}/${config.photo}`; } catch { /* missing */ }
  }
  if (!input) { input = Buffer.from(PLACEHOLDER); placeholder = true; }

  let img = sharp(input).rotate().flatten({ background: '#ffffff' });
  const c = config.photoCrop;
  if (c && !placeholder) {
    img = sharp(await img.extract({ left: c.left, top: c.top, width: c.size, height: c.size }).toBuffer());
  }
  const { data } = await img
    .resize(GRID, GRID, { fit: 'cover', position: c ? 'centre' : sharp.strategy.attention })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // Background colour = median of the border pixels.
  const border = [];
  for (let i = 0; i < GRID; i++) border.push(i, (GRID - 1) * GRID + i, i * GRID, i * GRID + GRID - 1);
  const med = [0, 1, 2].map((k) => {
    const v = border.map((i) => px(i)[k]).sort((a, b) => a - b);
    return v[v.length >> 1];
  });

  // Flood fill from the border through pixels close to the background colour.
  const bg = new Uint8Array(GRID * GRID);
  const queue = border.filter((i) => dist(px(i), med) < 38);
  for (const i of queue) bg[i] = 1;
  while (queue.length) {
    const i = queue.pop();
    const x = i % GRID, y = (i / GRID) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
      const j = ny * GRID + nx;
      if (!bg[j] && dist(px(j), med) < 38) { bg[j] = 1; queue.push(j); }
    }
  }

  // Optional oval mask (fractions of the grid): squares outside it become empty.
  const m = config.photoMask;
  if (m && !placeholder) {
    for (let i = 0; i < GRID * GRID; i++) {
      const x = (i % GRID) + 0.5, y = ((i / GRID) | 0) + 0.5;
      const dx = (x / GRID - m.cx) / m.rx, dy = (y / GRID - m.cy) / m.ry;
      if (dx * dx + dy * dy > 1) bg[i] = 1;
    }
  }

  // Brightness of the foreground, spread evenly over 7 levels (histogram equalisation).
  const lum = (i) => { const [r, g, b] = px(i); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const fg = [];
  for (let i = 0; i < GRID * GRID; i++) if (!bg[i]) fg.push(i);
  const sorted = fg.map(lum).sort((a, b) => a - b);
  const levels = new Array(GRID * GRID).fill(-1);
  for (const i of fg) {
    const l = lum(i);
    let lo = 0, hi = sorted.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < l) lo = m + 1; else hi = m; }
    levels[i] = Math.min(6, Math.floor((lo / Math.max(1, sorted.length)) * 7));
  }
  return { levels, placeholder };
}
