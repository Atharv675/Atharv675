// Loads profile/data/github.json, or builds clearly labelled sample data when it is missing.
import { readFile } from 'node:fs/promises';
import { rng } from './svg.mjs';

const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

function sampleData(config) {
  const r = rng(`${config.username}-sample`);
  const end = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  const start = end - 364 * DAY;
  const days = [];
  let streakLeft = 0;
  for (let t = start; t <= end; t += DAY) {
    const dow = new Date(t).getUTCDay();
    if (streakLeft === 0 && r() < 0.02) streakLeft = 10 + Math.floor(r() * 30);
    let count = 0;
    if (streakLeft > 0) { count = 1 + Math.floor(r() * 8); streakLeft--; }
    else if (r() < (dow === 0 || dow === 6 ? 0.25 : 0.5)) count = 1 + Math.floor(r() * r() * 12);
    days.push({ date: iso(t), count });
  }
  const total = days.reduce((s, d) => s + d.count, 0);
  return {
    sample: true,
    login: config.username,
    followers: 1,
    commits: Math.round(total * 0.8),
    pullRequests: 23,
    issues: 9,
    stars: 4,
    repos: 14,
    languages: [
      { name: 'Python', size: 812000 },
      { name: 'TypeScript', size: 96000 },
      { name: 'PowerShell', size: 54000 },
      { name: 'Shell', size: 21000 },
      { name: 'Dockerfile', size: 9000 },
      { name: 'HTML', size: 6000 },
    ],
    calendar: { total, days },
  };
}

export async function loadData(config, file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'));
    return { sample: false, ...data };
  } catch {
    return sampleData(config);
  }
}

// Total, current and longest streak from the calendar days.
export function streaks(days) {
  let longest = { length: 0, start: null, end: null };
  let run = 0, runStart = null;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (run === 0) runStart = i;
      run++;
      if (run > longest.length) longest = { length: run, start: runStart, end: i };
    } else run = 0;
  });
  // Current streak: today counts if it has contributions; otherwise start from yesterday.
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let current = { length: 0, start: null, end: null };
  if (i >= 0 && days[i].count > 0) {
    let j = i;
    while (j >= 0 && days[j].count > 0) j--;
    current = { length: i - j, start: j + 1, end: i };
  }
  return { current, longest };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (s, withYear = true) => {
  const d = new Date(`${s}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${withYear ? `, ${d.getUTCFullYear()}` : ''}`;
};
export const monthName = (s) => MONTHS[new Date(`${s}T00:00:00Z`).getUTCMonth()];
export const fmtNum = (n) => (n >= 10000 ? `${(n / 1000).toFixed(0)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
