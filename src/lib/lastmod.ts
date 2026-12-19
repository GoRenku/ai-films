// When each content file last changed, from Git history, for the sitemap's <lastmod>.
// Google uses lastmod only when it is consistently accurate, so this is the commit date of a real change
// to the page's source, never lastVerifiedAt (a check without a change is not an update).
import { execFileSync } from 'node:child_process';

let cached: Map<string, string> | undefined;

/** path (e.g. content/films/1895.md) → YYYY-MM-DD of its newest commit. Empty when Git is unavailable. */
export function fileDates(): Map<string, string> {
  if (cached) return cached;
  cached = new Map();
  let log = '';
  try {
    log = execFileSync('git', ['log', '--format=%x00%cs', '--name-only', '--', 'content', 'src/pages'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return cached;
  }
  let date = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('\0')) date = line.slice(1);
    else if (line && date && !cached.has(line)) cached.set(line, date);
  }
  return cached;
}

/** The newest of the given files' dates, or undefined when none is known. */
export const newest = (...paths: string[]) => paths.map((p) => fileDates().get(p)).filter((d): d is string => Boolean(d)).sort().at(-1);
