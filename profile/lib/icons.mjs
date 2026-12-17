// Logos from simple-icons. When a logo is missing, draw a simple line icon instead.
import * as simpleIcons from 'simple-icons';

const bySlug = {};
for (const v of Object.values(simpleIcons)) if (v && v.slug) bySlug[v.slug] = v;

// Line icons on a 24x24 grid, drawn with a 2px stroke.
const LINE = {
  terminal: 'M3 4.5h18v15H3z M7 9.5l3 2.5-3 2.5 M12.5 15h4.5',
  eye: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z M12 11.4a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2z',
  mail: 'M3 5.5h18v13H3z M3.5 6.5l8.5 6.5 8.5-6.5',
  linkedin: 'M3.5 3.5h17v17h-17z M8 10.5v6 M8 7.4v.2 M11.5 16.5v-6 M11.5 13c0-1.6 1.1-2.6 2.5-2.6s2.5 1 2.5 2.6v3.5',
  shield: 'M12 3l8 3v6c0 4.6-3.4 8.1-8 9-4.6-.9-8-4.4-8-9V6z',
  code: 'M8 7.5L3.5 12 8 16.5 M16 7.5l4.5 4.5-4.5 4.5 M13.5 5.5l-3 13',
  database: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6 M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  square: 'M4 4h16v16H4z',
};

export function hasLogo(item) {
  return Boolean(item.icon && bySlug[item.icon]);
}

// Returns an SVG fragment of the logo, `size` px square with its top-left at x,y.
export function iconSvg(item, x, y, size, color) {
  const s = size / 24;
  const logo = item.icon && bySlug[item.icon];
  if (logo) {
    return `<path transform="translate(${x} ${y}) scale(${+s.toFixed(4)})" d="${logo.path}" fill="${color}"/>`;
  }
  const d = LINE[item.fallback] ?? LINE.square;
  return `<path transform="translate(${x} ${y}) scale(${+s.toFixed(4)})" d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
}
