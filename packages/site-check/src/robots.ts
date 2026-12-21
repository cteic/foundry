/** Crawlers that a public page must stay open to: search engines, then AI search and assistants. */
export const requiredCrawlers: readonly string[] = [
  'Googlebot',
  'Bingbot',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Google-Extended',
];

interface Group {
  agents: string[];
  rules: { field: string; value: string }[];
}

function parseGroups(robots: string): Group[] {
  const groups: Group[] = [];
  let isReadingAgents = false;
  for (const line of robots.split(/\r?\n/)) {
    const [field = '', ...rest] = line.replace(/#.*$/, '').split(':');
    const key = field.trim().toLowerCase();
    const value = rest.join(':').trim();
    // A comment or a blank line may sit inside a list of agents.
    if (key === '') continue;
    if (key === 'user-agent') {
      if (!isReadingAgents) groups.push({ agents: [], rules: [] });
      groups.at(-1)?.agents.push(value.toLowerCase());
    } else if (key === 'allow' || key === 'disallow') {
      groups.at(-1)?.rules.push({ field: key, value });
    }
    isReadingAgents = key === 'user-agent';
  }
  return groups;
}

function isBlocked(groups: readonly Group[], crawler: string): boolean {
  const name = crawler.toLowerCase();
  const own = groups.filter((candidate) => candidate.agents.includes(name));
  const matching =
    own.length > 0 ? own : groups.filter((candidate) => candidate.agents.includes('*'));
  const rules = matching.flatMap((group) => group.rules);
  const isRootDisallowed = rules.some((rule) => rule.field === 'disallow' && rule.value === '/');
  const isRootAllowed = rules.some((rule) => rule.field === 'allow' && rule.value === '/');
  return isRootDisallowed && !isRootAllowed;
}

/** The required crawlers that this robots.txt shuts out of the whole site. */
export function blockedCrawlers(robots: string): string[] {
  const groups = parseGroups(robots);
  return requiredCrawlers.filter((crawler) => isBlocked(groups, crawler));
}

/** The sitemap URLs that this robots.txt names. */
export function sitemapUrls(robots: string): string[] {
  return robots
    .split(/\r?\n/)
    .filter((line) => /^\s*sitemap\s*:/i.test(line))
    .map((line) => line.replace(/^\s*sitemap\s*:/i, '').trim())
    .filter((url) => url !== '');
}
