// Minimal typing for the one build-time fs call in src/lib/catalog.ts (the project ships no @types/node).
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
}
// The sitemap's last-modified dates come from Git history at build time (src/lib/lastmod.ts).
declare module 'node:child_process' {
  export function execFileSync(file: string, args: string[], options: { encoding: 'utf8'; maxBuffer?: number; stdio?: unknown }): string;
}
