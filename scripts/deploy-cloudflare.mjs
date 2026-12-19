// Deploys the verified static build in dist/ to the latent-matinee Cloudflare Pages project,
// then tells IndexNow which pages changed (see scripts/indexnow.mjs). An IndexNow failure is logged, not fatal.
// Credentials come from the git-ignored .env (CLOUDFLARE_TOKEN, CLOUDFLARE_ACCOUNT_ID) or the environment.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { changedUrls, indexNowKey, liveSitemap, submit } from "./indexnow.mjs";

if (existsSync(".env")) process.loadEnvFile(".env");
const token = process.env.CLOUDFLARE_API_TOKEN ?? process.env.CLOUDFLARE_TOKEN;
if (!token || !process.env.CLOUDFLARE_ACCOUNT_ID) {
  console.error("Missing CLOUDFLARE_TOKEN or CLOUDFLARE_ACCOUNT_ID (set them in .env).");
  process.exit(1);
}
if (!existsSync("dist/index.html")) {
  console.error("dist/ is missing; run pnpm build first.");
  process.exit(1);
}

// Read before the deploy replaces it: the difference is what IndexNow hears about.
const before = await liveSitemap();

const result = spawnSync(
  "pnpm",
  ["exec", "wrangler", "pages", "deploy", "dist", "--project-name", "latent-matinee", "--branch", "main", ...process.argv.slice(2)],
  { stdio: "inherit", env: { ...process.env, CLOUDFLARE_API_TOKEN: token } },
);
if (result.status !== 0) process.exit(result.status ?? 1);

const key = indexNowKey("dist");
if (!key) console.warn("IndexNow: no key file in dist/; skipped.");
else if (before === undefined) console.warn("IndexNow: could not read the live sitemap before deploying; skipped.");
else for (const line of await submit(changedUrls(before, readFileSync("dist/sitemap.xml", "utf8")), key)) console.log(line);
