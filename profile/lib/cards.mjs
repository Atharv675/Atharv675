// The cards. Each function gets the shared context and one theme (light or dark)
// and returns a Card. Every card loops: build, hold, clear, build again.
import { Card, charW, rng, shortHash, fit, wrap } from './svg.mjs';
import { pixelWord } from './pixelfont.mjs';
import { iconSvg } from './icons.mjs';
import { GRID } from './photo.mjs';
import { streaks, fmtDate, monthName, fmtNum } from './data.mjs';

const sq = (x, y, s, fill, cls = '', rx = 2.5) =>
  `<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${s}" height="${s}" rx="${rx}"${fill ? ` fill="${fill}"` : ''}${cls ? ` class="${cls}"` : ''}/>`;

// "$ command" prompt line used as the heading of most cards.
function prompt(c, x, y, cmd, size = 20) {
  const t = c.theme;
  c.add(
    c.text(x, y, '$', { size, fill: t.accent, weight: 700, cls: `fade ${c.d(0)}` }),
    c.text(x + charW(size) * 2, y, cmd, { size, fill: t.muted, cls: `fade ${c.d(0.05)}` }),
  );
}

// 1. Header: name in a 5x7 pixel font on a contribution-graph grid. With a
// photo in config.json, the photo is drawn on the left as a 40x40 square grid.
export function headerCard({ config, photo }, t) {
  const T = 13;
  const showPhoto = Boolean(config.photo);
  const r = rng(`${config.username}-header`);
  const word = pixelWord(config.name);

  // Grid geometry: next to the photo, or across the whole card.
  const ROWS = 11, C0 = 2, R0 = 2;
  let gx, gy, PITCH, COLS, textW;
  if (showPhoto) {
    gx = 420; gy = 56; PITCH = 15; COLS = 52; textW = 820;
  } else {
    COLS = Math.max(52, word.width + 2 * C0);
    PITCH = Math.min(22, Math.floor((1200 / COLS) * 10) / 10);
    gx = 40 + (1200 - COLS * PITCH) / 2; gy = 48; textW = 1200;
  }
  const SQ = Math.round(PITCH * 0.8 * 10) / 10;
  const RX = Math.round(SQ * 0.21 * 10) / 10;
  const roleLines = config.role ? wrap(config.role, Math.floor(textW / charW(24)), 2) : [];
  const roleY = gy + ROWS * PITCH + 62;
  const ly = roleLines.length ? roleY + (roleLines.length - 1) * 32 + 48 : roleY - 8;
  const height = showPhoto ? 420 : Math.ceil(ly + 34 + 36);
  const tx = showPhoto ? gx : 40;

  const c = new Card({
    width: 1280, height, theme: t, period: T,
    title: [config.name, config.role, config.location].filter(Boolean).join('. ') + '.',
  });

  if (showPhoto) {
    // Photo: 40x40 rounded squares, background as empty squares.
    const P = 8, S = 7, ox = 50, oy = 50;
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const lv = photo.levels[y * GRID + x];
        const fill = lv < 0 ? t.L[0] : t.photo[t.mode === 'light' ? 6 - lv : lv];
        const delay = (Math.hypot(x - 19.5, y - 19.5) / 28) * 1.6 + r() * 0.2;
        c.add(sq(ox + x * P, oy + y * P, S, fill, `pop ${c.d(delay)}`, 1.6));
      }
    }
    if (photo.placeholder) {
      c.add(c.text(ox + 160, 398, 'add profile/photo.jpg', { size: 15, fill: t.muted, anchor: 'middle', cls: `fade ${c.d(1.8)}` }));
    }
  }

  // Name grid: starts as a random contribution graph, then the name lights up left to right.
  const used = new Set();
  const clip = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const v = r();
      const lvl = v < 0.4 ? 0 : v < 0.65 ? 1 : v < 0.83 ? 2 : v < 0.94 ? 3 : 4;
      const isName = word.cells.has(`${col - C0},${row - R0}`);
      const fin = lvl >= 3 ? 1 : 0;
      const kf = isName ? `hn${lvl}` : `hb${lvl}${fin}`;
      used.add(kf);
      const x = +(gx + col * PITCH).toFixed(2), y = +(gy + row * PITCH).toFixed(2);
      if (isName) clip.push(`<rect x="${x}" y="${y}" width="${SQ}" height="${SQ}" rx="${RX}"/>`);
      const popDelay = (col / COLS) * 1.15 + row * 0.04 + r() * 0.08;
      c.add(`<g class="${kf} ${c.d((col / COLS) * 1.8)}" fill="${isName ? t.accent : t.L[fin]}">${sq(x, y, SQ, null, `pop ${c.d(popDelay)}`, RX)}</g>`);
    }
  }
  for (const kf of used) {
    const from = t.L[+kf[2]];
    const to = kf[1] === 'n' ? t.accent : t.L[+kf[3]];
    c.css.push(`.${kf}{animation:${kf} ${T}s ease infinite backwards}@keyframes ${kf}{0%,13%{fill:${from}}16%,84%{fill:${to}}88%,100%{fill:${from}}}`);
  }

  // Soft light sweeping across the lit name squares.
  const dist = Math.round((word.width + 2 * C0) * PITCH + 260);
  c.defs.push(
    `<clipPath id="name">${clip.join('')}</clipPath>`,
    `<linearGradient id="sweep" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity=".65"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>`,
  );
  c.css.push(`.sweep{opacity:0;animation:sweep ${T}s ease-in-out infinite backwards}@keyframes sweep{0%,27%{opacity:0;transform:translateX(0)}29%{opacity:1}42%{opacity:1;transform:translateX(${dist}px)}44%,100%{opacity:0;transform:translateX(${dist}px)}}`);
  c.add(`<g clip-path="url(#name)"><rect class="sweep" x="${+(gx - 200).toFixed(2)}" y="${gy}" width="200" height="${+(ROWS * PITCH).toFixed(2)}" fill="url(#sweep)"/></g>`);

  // Role, location, username.
  roleLines.forEach((l, i) => c.add(c.text(tx, roleY + i * 32, l, { size: 24, cls: `fade ${c.d(1.6 + i * 0.15)}` })));
  c.add(
    sq(tx, ly - 13, 13, t.accent, `pop ${c.d(1.9)}`, 2.5),
    c.text(tx + 24, ly, config.location, { size: 20, fill: t.muted, cls: `fade ${c.d(1.95)}` }),
    c.text(tx, ly + 34, `github.com/${config.username}`, { size: 18, fill: t.muted, cls: `fade ${c.d(2.1)}` }),
  );
  return c;
}

// 2. About: git log --graph.
export function aboutCard({ config }, t) {
  const items = config.about;
  const n = items.length;
  const LINE = 62, Y0 = 122;
  const c = new Card({
    width: 1280, height: Y0 + (n - 1) * LINE + 46, theme: t, period: 12,
    title: `About ${config.name}: ` + items.map((i) => `${i.message} (${i.date})`).join('; '),
  });
  prompt(c, 40, 56, 'git log --graph --oneline');

  const bx = 62, size = 21, cw = charW(size);
  const cy = (i) => Y0 + i * LINE - 7;
  const step = 12;
  const reach = (y) => 0.3 + ((y - cy(0)) / step) * 0.06;
  for (let y = cy(0); y <= cy(n - 1); y += step) c.add(sq(bx - 4, y - 4, 8, t.L[2], `pop ${c.d(reach(y))}`, 2));
  items.forEach((it, i) => {
    const y = Y0 + i * LINE;
    const d0 = reach(cy(i));
    c.add(sq(bx - 11, cy(i) - 11, 22, t.accent, `pop ${c.d(d0)}`, 4));
    const hash = shortHash(`${it.message}|${it.date}`);
    let x = 100;
    c.add(c.text(x, y, hash, { size, fill: t.accent, weight: 700, cls: `fade ${c.d(d0 + 0.1)}` }));
    x += (hash.length + 1) * cw;
    if (i === 0) {
      const head = '(HEAD -> main)';
      c.add(c.text(x, y, head, { size, weight: 700, cls: `fade ${c.d(d0 + 0.15)}` }));
      x += (head.length + 1) * cw;
    }
    const date = String(it.date);
    const room = Math.floor((1240 - date.length * cw - 32 - x) / cw);
    c.add(
      c.text(x, y, fit(it.message, room), { size, cls: `fade ${c.d(d0 + 0.2)}` }),
      c.text(1240, y, date, { size, fill: t.muted, anchor: 'end', cls: `fade ${c.d(d0 + 0.25)}` }),
    );
  });
  return c;
}

// 3. Stack: 8 tiles per row, flipping in one by one.
export function stackCard({ config }, t) {
  const items = config.stack.slice(0, 16);
  const TILE = 136, GAP = 16, X0 = 40, Y0 = 92;
  const rows = Math.ceil(items.length / 8);
  const c = new Card({
    width: 1280, height: Y0 + rows * (TILE + GAP) - GAP + 40, theme: t, period: 12,
    title: `Tech stack: ${items.map((i) => i.name).join(', ')}`,
  });
  prompt(c, 40, 56, 'ls ~/stack');
  items.forEach((it, i) => {
    const x = X0 + (i % 8) * (TILE + GAP);
    const y = Y0 + Math.floor(i / 8) * (TILE + GAP);
    c.add(
      `<g class="flip ${c.d(0.25 + i * 0.12)}">`,
      `<rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="12" fill="${t.L[0]}" stroke="${t.border}"/>`,
      iconSvg(it, x + TILE / 2 - 26, y + 24, 52, t.accent),
      c.text(x + TILE / 2, y + 112, fit(it.name, 12), { size: 17, anchor: 'middle' }),
      `</g>`,
    );
  });
  return c;
}

// 4. Stats: towers of blocks on a log scale.
export function statsCard({ data }, t) {
  const metrics = [
    ['commits', data.commits], ['PRs', data.pullRequests], ['issues', data.issues],
    ['stars', data.stars], ['repos', data.repos],
  ];
  const c = new Card({
    width: 630, height: 360, theme: t, period: 12,
    title: `GitHub stats${data.sample ? ' (sample data)' : ''}: ` + metrics.map(([k, v]) => `${v} ${k}`).join(', '),
  });
  prompt(c, 32, 48, 'git stats');
  if (data.sample) c.samplePill();
  const maxV = Math.max(1, ...metrics.map((m) => m[1]));
  const MAXB = 9, COLW = 112, X0 = 35, BW = 48, BH = 16, PITCH = 20, BASE = 300;
  metrics.forEach(([label, v], i) => {
    const cx = X0 + i * COLW + COLW / 2;
    const nb = v > 0 ? Math.max(1, Math.round((Math.log10(v + 1) / Math.log10(maxV + 1)) * MAXB)) : 0;
    const d0 = 0.3 + i * 0.35;
    if (nb === 0) {
      c.add(`<rect x="${cx - BW / 2}" y="${BASE - BH}" width="${BW}" height="${BH}" rx="3" fill="${t.L[0]}" stroke="${t.border}" class="pop ${c.d(d0)}"/>`);
    }
    for (let k = 0; k < nb; k++) {
      const fill = t.L[1 + Math.min(3, Math.floor((k * 4) / MAXB))];
      c.add(`<rect x="${cx - BW / 2}" y="${BASE - (k + 1) * PITCH + (PITCH - BH)}" width="${BW}" height="${BH}" rx="3" fill="${fill}" class="drop ${c.d(d0 + k * 0.08)}"/>`);
    }
    const top = BASE - Math.max(nb, 1) * PITCH;
    c.add(
      c.text(cx, top - 12, fmtNum(v), { size: 24, weight: 700, anchor: 'middle', cls: `fade ${c.d(d0 + nb * 0.08 + 0.75)}` }),
      c.text(cx, 330, label, { size: 16, fill: t.muted, anchor: 'middle', cls: `fade ${c.d(d0 + 0.1)}` }),
    );
  });
  return c;
}

// Share of 100 squares per language (largest remainder), top 5 + Other.
export function languageShares(langs) {
  const total = langs.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  let list = langs.slice(0, 5).map((l) => ({ name: l.name, size: l.size }));
  const rest = langs.slice(5).reduce((s, l) => s + l.size, 0);
  if (rest > 0) list.push({ name: 'Other', size: rest });
  list = list.map((l) => ({ ...l, exact: (l.size / total) * 100 }));
  list.forEach((l) => { l.squares = Math.floor(l.exact); });
  let left = 100 - list.reduce((s, l) => s + l.squares, 0);
  [...list].sort((a, b) => (b.exact - b.squares) - (a.exact - a.squares)).forEach((l) => { if (left > 0) { l.squares++; left--; } });
  return list.filter((l) => l.squares > 0 || l.name === 'Other');
}

// 5. Languages: 10x10 grid, one square = 1%.
export function languagesCard({ data }, t) {
  const shares = languageShares(data.languages ?? []);
  const c = new Card({
    width: 630, height: 360, theme: t, period: 12,
    title: `Languages by code size${data.sample ? ' (sample data)' : ''}: ` + (shares.length ? shares.map((s) => `${s.name} ${s.squares}%`).join(', ') : 'no data'),
  });
  prompt(c, 32, 48, 'git languages');
  if (data.sample) c.samplePill();
  const X0 = 40, Y0 = 84, PITCH = 24, S = 20;
  const order = shares.flatMap((s, k) => Array(s.squares).fill(k));
  for (let i = 0; i < 100; i++) {
    const x = X0 + (i % 10) * PITCH, y = Y0 + Math.floor(i / 10) * PITCH;
    c.add(sq(x, y, S, t.L[0], '', 3));
    if (i < order.length) c.add(sq(x, y, S, t.lang[order[i]], `pop ${c.d(0.3 + i * 0.025)}`, 3));
  }
  if (!shares.length) c.add(c.text(450, 190, 'No language data yet', { size: 18, fill: t.muted, anchor: 'middle' }));
  shares.forEach((s, k) => {
    const y = 110 + k * 38;
    const d0 = 0.4 + k * 0.15;
    c.add(
      sq(316, y - 14, 16, t.lang[k], `pop ${c.d(d0)}`, 3),
      c.text(344, y, fit(s.name, 16), { size: 18, cls: `fade ${c.d(d0 + 0.05)}` }),
      c.text(594, y, `${s.squares}%`, { size: 18, fill: t.muted, anchor: 'end', cls: `fade ${c.d(d0 + 0.1)}` }),
    );
  });
  return c;
}

// 6. Streak: year graph, then the longest streak lights up day by day.
export function streakCard({ data }, t) {
  const T = 14;
  const days = data.calendar.days;
  const { current, longest } = streaks(days);
  const total = data.calendar.total;
  const range = days.length ? `${fmtDate(days[0].date)} – ${fmtDate(days[days.length - 1].date)}` : '';
  const span = (s) => (s.length ? `${fmtDate(days[s.start].date)} – ${fmtDate(days[s.end].date)}` : '');
  const c = new Card({
    width: 1280, height: 330, theme: t, period: T,
    title: `Contributions${data.sample ? ' (sample data)' : ''}: ${total} in the last year. Current streak ${current.length} days${current.length ? ` (${span(current)})` : ''}. Longest streak ${longest.length} days${longest.length ? ` (${span(longest)})` : ''}.`,
  });
  prompt(c, 40, 50, 'git streak');
  if (data.sample) c.samplePill();

  const GX = 86, GY = 104, PITCH = 15, S = 12;
  const max = Math.max(1, ...days.map((d) => d.count));
  const level = (n) => (n === 0 ? 0 : n / max <= 0.25 ? 1 : n / max <= 0.5 ? 2 : n / max <= 0.75 ? 3 : 4);
  const first = days.length ? new Date(`${days[0].date}T00:00:00Z`).getUTCDay() : 0;
  const pos = (i) => ({ col: Math.floor((i + first) / 7), row: (i + first) % 7 });

  let lastLabelCol = -10, lastMonth = null;
  days.forEach((d, i) => {
    const { col, row } = pos(i);
    const x = GX + col * PITCH, y = GY + row * PITCH;
    c.add(sq(x, y, S, t.L[level(d.count)], `pop ${c.d(col * 0.03 + row * 0.02)}`));
    const m = monthName(d.date);
    if (m !== lastMonth && (row === 0 || i === 0)) {
      if (col - lastLabelCol >= 3) {
        c.add(c.text(x, GY - 12, m, { size: 13, fill: t.muted, cls: `fade ${c.d(col * 0.03)}` }));
        lastLabelCol = col;
      }
      lastMonth = m;
    }
  });
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([l, row]) => {
    c.add(c.text(GX - 10, GY + row * PITCH + 10, l, { size: 12, fill: t.muted, anchor: 'end', cls: `fade ${c.d(0.1)}` }));
  });

  // Legend under the graph.
  const right = GX + 53 * PITCH - (PITCH - S);
  const ly = GY + 7 * PITCH + 22;
  c.add(c.text(right - 5 * PITCH - 8, ly + 10, 'Less', { size: 13, fill: t.muted, anchor: 'end', cls: `fade ${c.d(1.2)}` }));
  for (let k = 0; k < 5; k++) c.add(sq(right - (5 - k) * PITCH + (PITCH - S), ly, S, t.L[k], `pop ${c.d(1.2 + k * 0.05)}`));
  c.add(c.text(right + 8, ly + 10, 'More', { size: 13, fill: t.muted, cls: `fade ${c.d(1.5)}` }));
  if (longest.length) {
    c.add(
      sq(GX, ly, S, t.accent, `pop ${c.d(2)}`),
      c.text(GX + S + 10, ly + 10, 'longest streak', { size: 13, fill: t.muted, cls: `fade ${c.d(2)}` }),
    );
  }

  // Longest streak lights up one day at a time.
  if (longest.length) {
    c.css.push(`.lit{transform-box:fill-box;transform-origin:center;animation:lit ${T}s ease-out infinite backwards}@keyframes lit{0%{opacity:0;transform:scale(1.6)}2%{opacity:1;transform:scale(1)}60%{opacity:1;transform:scale(1)}64%,100%{opacity:0;transform:scale(1)}}`);
    const stepD = Math.min(0.12, 3 / longest.length);
    for (let i = longest.start, j = 0; i <= longest.end; i++, j++) {
      const { col, row } = pos(i);
      const x = GX + col * PITCH, y = GY + row * PITCH;
      c.add(`<g class="lit ${c.d(2.1 + j * stepD)}"><rect x="${x - 2}" y="${y - 2}" width="${S + 4}" height="${S + 4}" rx="4" fill="${t.accent}" opacity=".28"/>${sq(x, y, S, t.accent)}</g>`);
    }
  }

  // Divider of small squares, then the numbers.
  for (let y = 74; y <= 304; y += 10) c.add(sq(906, y, 4, t.border, `pop ${c.d(0.4 + (y - 74) * 0.004)}`, 1));
  const px = 934;
  const blocks = [
    [total.toLocaleString('en-US'), t.text, 'contributions in the last year', range],
    [`${current.length} day${current.length === 1 ? '' : 's'}`, t.accent, 'current streak', current.length ? span(current) : 'no contributions in the last day'],
    [`${longest.length} day${longest.length === 1 ? '' : 's'}`, t.accent, 'longest streak', longest.length ? span(longest) : 'no streak yet'],
  ];
  blocks.forEach(([num, color, label, dates], k) => {
    const top = 66 + k * 86;
    const d0 = 0.8 + k * 0.3;
    c.add(
      c.text(px, top + 34, num, { size: 34, weight: 700, fill: color, cls: `fade ${c.d(d0)}` }),
      c.text(px, top + 57, label, { size: 16, cls: `fade ${c.d(d0 + 0.1)}` }),
      c.text(px, top + 77, fit(dates, 32), { size: 14, fill: t.muted, cls: `fade ${c.d(d0 + 0.15)}` }),
    );
  });
  return c;
}

// 7a. Projects heading.
export function projectsHeadingCard({ config }, t) {
  const n = config.projects.length;
  const c = new Card({ width: 1280, height: 96, theme: t, period: 11, title: `Projects: ${config.projects.map((p) => p.name).join(', ')}` });
  c.add(c.text(40, 60, 'projects/', { size: 30, weight: 700, cls: `fade ${c.d(0)}` }));
  c.add(c.text(40 + charW(30) * 10 + 8, 60, `${n} repositories · click a card to open it`, { size: 18, fill: t.muted, cls: `fade ${c.d(0.15)}` }));
  const r = rng(`${config.username}-projects`);
  for (let i = 0; i < 16; i++) {
    const lvl = 1 + Math.floor(r() * 4);
    c.add(sq(1240 - (16 - i) * 20 + 6, 36, 14, t.L[lvl], `pop ${c.d(0.2 + i * 0.06)}`));
  }
  return c;
}

// 7b. One project.
export function projectCard({ config }, t, p) {
  const c = new Card({ width: 630, height: 220, theme: t, period: 11, title: `${p.name} (${p.language}): ${p.description}` });
  // Repo glyph: 2x2 squares.
  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j], k) => {
    c.add(sq(34 + i * 13, 38 + j * 13, 10, k === 3 ? t.L[2] : t.accent, `pop ${c.d(0.1 + k * 0.06)}`, 2));
  });
  c.add(c.text(76, 60, fit(p.name, Math.floor((630 - 76 - 110) / charW(24))), { size: 24, weight: 700, cls: `fade ${c.d(0.35)}` }));
  const r = rng(`${p.name}-mini`);
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 6; i++) {
      const v = r();
      const lvl = v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.8 ? 2 : v < 0.93 ? 3 : 4;
      c.add(sq(630 - 34 - (6 - i) * 13 + 3, 34 + j * 13, 10, t.L[lvl], `pop ${c.d(0.4 + i * 0.05 + j * 0.05)}`, 2));
    }
  }
  wrap(p.description, Math.floor((630 - 68) / charW(18)), 3).forEach((l, i) => {
    c.add(c.text(34, 102 + i * 27, l, { size: 18, fill: t.muted, cls: `fade ${c.d(0.6 + i * 0.1)}` }));
  });
  const by = 190;
  c.add(
    sq(34, by - 13, 14, t.accent, `pop ${c.d(1.0)}`, 3),
    c.text(56, by, p.language, { size: 16, cls: `fade ${c.d(1.05)}` }),
  );
  let x = 56 + p.language.length * charW(16) + 22;
  (p.tags ?? []).slice(0, 3).forEach((tag, k) => {
    const w = tag.length * charW(15) + 20;
    if (x + w > 600) return;
    c.add(
      `<g class="pop ${c.d(1.15 + k * 0.1)}"><rect x="${x}" y="${by - 20}" width="${w}" height="28" rx="6" fill="${t.L[0]}" stroke="${t.border}"/>`,
      c.text(x + w / 2, by - 1, tag, { size: 15, fill: t.muted, anchor: 'middle' }),
      `</g>`,
    );
    x += w + 10;
  });
  return c;
}

function handleOf(url) {
  if (url.startsWith('mailto:')) return url.slice(7);
  try {
    const u = new URL(url);
    const seg = u.pathname.split('/').filter(Boolean).filter((s) => s !== 'in');
    return seg.length ? `@${seg[seg.length - 1]}` : u.hostname.replace(/^www\./, '');
  } catch { return url; }
}

// 8. One link button.
export function linkCard(ctx, t, l) {
  const c = new Card({ width: 300, height: 110, theme: t, period: 10, title: `${l.label}: ${l.handle ?? handleOf(l.url)}` });
  c.add(`<g class="pop ${c.d(0.1)}">${iconSvg(l, 28, 35, 40, t.accent)}</g>`);
  c.add(
    c.text(86, 52, fit(l.label, 10), { size: 24, weight: 700, cls: `fade ${c.d(0.25)}` }),
    c.text(86, 80, fit(l.handle ?? handleOf(l.url), 17), { size: 15, fill: t.muted, cls: `fade ${c.d(0.35)}` }),
  );
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 2; i++) {
      c.add(sq(300 - 26 - (2 - i) * 12 + 2, 32 + j * 12, 9, t.L[1 + ((i + j) % 3)], `pop ${c.d(0.4 + (i + j) * 0.07)}`, 2));
    }
  }
  return c;
}

// 9. Footer: git push with a bar of squares.
export function footerCard(ctx, t) {
  const c = new Card({ width: 1280, height: 200, theme: t, period: 12, title: 'git push origin main. Everything up-to-date.' });
  c.css.push(`.type{animation:type 12s steps(1,end) infinite backwards}@keyframes type{0%{opacity:0}1%,86%{opacity:1}90%,100%{opacity:0}}`);
  const cmd = '$ git push origin main';
  const size = 24, cw = charW(size);
  [...cmd].forEach((ch, i) => {
    if (ch === ' ') return;
    c.add(c.text(40 + i * cw, 64, ch, {
      size, weight: i === 0 ? 700 : 400, fill: i === 0 ? t.accent : t.text, cls: `type ${c.d(0.2 + i * 0.05)}`,
    }));
  });
  const N = 40, P = 28, S = 22, by = 90;
  for (let i = 0; i < N; i++) {
    c.add(sq(40 + i * P, by, S, t.L[0], '', 3));
    c.add(sq(40 + i * P, by, S, i === N - 1 ? t.accent : t.L[2 + Math.floor((i / N) * 2)], `pop ${c.d(1.5 + i * 0.05)}`, 3));
  }
  c.add(
    c.text(1240, by + 18, '100%', { size: 18, fill: t.muted, anchor: 'end', cls: `fade ${c.d(3.6)}` }),
    c.text(40, 162, 'Everything up-to-date', { size, cls: `fade ${c.d(2.1)}` }),
  );
  return c;
}
