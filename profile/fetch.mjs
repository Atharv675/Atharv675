// Reads public GitHub data for the user in profile/config.json and saves it to
// profile/data/github.json. Needs GITHUB_TOKEN. Without it: prints a note, exits 0.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('fetch: no GITHUB_TOKEN set, skipping. The cards will use sample data.');
  process.exit(0);
}

async function gql(query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GitHub API: ${JSON.stringify(json.errors)}`);
  return json.data;
}

const login = config.username;
const to = new Date();
const from = new Date(to);
from.setUTCFullYear(from.getUTCFullYear() - 1);
from.setUTCDate(from.getUTCDate() + 1);

// 1. Profile, calendar for the last year, all-time PRs and issues.
const base = await gql(
  `query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      login name createdAt
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection(from: $from, to: $to) {
        contributionYears
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }`,
  { login, from: from.toISOString(), to: to.toISOString() },
);
const user = base.user;
if (!user) throw new Error(`No GitHub user called ${login}`);
const cc = user.contributionsCollection;

// 2. All-time commits: one contributionsCollection per year.
const years = cc.contributionYears;
let commitsAllTime = 0;
if (years.length) {
  const parts = years.map(
    (y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { totalCommitContributions }`,
  );
  const d = await gql(`query($login: String!) { user(login: $login) { ${parts.join('\n')} } }`, { login });
  for (const y of years) commitsAllTime += d.user[`y${y}`].totalCommitContributions;
}

// 3. Owned public repos (not forks): stars and language sizes.
const repos = [];
let cursor = null;
do {
  const d = await gql(
    `query($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes {
            name stargazerCount
            languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
              edges { size node { name color } }
            }
          }
        }
      }
    }`,
    { login, cursor },
  );
  const r = d.user.repositories;
  repos.push(...r.nodes);
  cursor = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (cursor);

const languages = {};
for (const repo of repos) {
  for (const e of repo.languages.edges) {
    languages[e.node.name] ??= { size: 0, color: e.node.color };
    languages[e.node.name].size += e.size;
  }
}

const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
  .map((d) => ({ date: d.date, count: d.contributionCount }));

const data = {
  login: user.login,
  name: user.name,
  createdAt: user.createdAt,
  followers: user.followers.totalCount,
  commits: commitsAllTime,
  pullRequests: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
  repos: repos.length,
  languages: Object.entries(languages)
    .map(([name, v]) => ({ name, size: v.size, color: v.color }))
    .sort((a, b) => b.size - a.size),
  calendar: { total: cc.contributionCalendar.totalContributions, days },
};

await mkdir(path.join(here, 'data'), { recursive: true });
await writeFile(path.join(here, 'data', 'github.json'), JSON.stringify(data, null, 2) + '\n');
console.log(`fetch: saved ${days.length} days, ${data.repos} repos, ${data.commits} commits for ${login}.`);
