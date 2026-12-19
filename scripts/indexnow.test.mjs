import test from "node:test";
import assert from "node:assert/strict";
import { changedUrls, sitemapEntries, submit } from "./indexnow.mjs";

const map = (rows) => `<urlset>${rows.map(([u, d]) => `<url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}</url>`).join("")}</urlset>`;

test("reads locations and dates from a sitemap", () => {
  assert.deepEqual([...sitemapEntries(map([["https://x.test/a/", "2026-12-01"], ["https://x.test/b/?q=1&amp;r=2", ""]]))], [["https://x.test/a/", "2026-12-01"], ["https://x.test/b/?q=1&r=2", ""]]);
});

test("submits only new, changed and removed pages", () => {
  const before = map([["https://x.test/same/", "2026-12-01"], ["https://x.test/edited/", "2026-12-01"], ["https://x.test/gone/", "2026-12-01"]]);
  const after = map([["https://x.test/same/", "2026-12-01"], ["https://x.test/edited/", "2026-12-18"], ["https://x.test/new/", "2026-12-18"]]);
  assert.deepEqual(changedUrls(before, after).sort(), ["https://x.test/edited/", "https://x.test/gone/", "https://x.test/new/"]);
  assert.deepEqual(changedUrls(after, after), []);
});

test("reports the response without throwing", async () => {
  const ok = async () => ({ status: 202, headers: new Headers() });
  assert.match((await submit(["https://latentmatinee.com/a/"], "k".repeat(32), ok))[0], /HTTP 202/);
  const down = async () => { throw new Error("offline"); };
  assert.match((await submit(["https://latentmatinee.com/a/"], "k".repeat(32), down))[0], /not sent \(offline\)/);
  assert.deepEqual(await submit([], "k"), ["IndexNow: no changed pages to submit."]);
});
