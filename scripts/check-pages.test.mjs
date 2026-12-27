import test from "node:test";
import assert from "node:assert/strict";
import { frontmatterList, pageFor, parseArgs, problemsFor } from "./check-pages.mjs";

const good = { status: 200, h1: "Title", width: 375, scrollWidth: 375, brokenImages: [], errors: [], slides: ["a", "b"], opening: "a", afterClick: "b", cards: ["a"], artists: ["x"] };

test("maps content files to pages", () => {
  assert.equal(pageFor("content/updates/2026-12-12-note.md"), "/journal/2026-12-12-note/");
  assert.equal(pageFor("content/films/blackout.md"), "/films/blackout/");
  assert.equal(pageFor("content/guides/feature-films.md"), "/guides/feature-films/");
  assert.equal(pageFor("README.md"), null);
});

test("reads inline and block frontmatter lists", () => {
  assert.deepEqual(frontmatterList('---\nfilms: ["a", "b"]\nartists: []\n---\n', "films"), ["a", "b"]);
  assert.deepEqual(frontmatterList('---\nfilms: ["a"]\nartists: []\n---\n', "artists"), []);
  assert.deepEqual(frontmatterList('---\nfilms:\n  - "a"\n  - b\nsources:\n  - label: "c"\n---\n', "films"), ["a", "b"]);
});

test("parses arguments and rejects unknown ones", () => {
  assert.deepEqual(parseArgs(["--base", "https://x.test", "/about/"]), { base: "https://x.test", since: "origin/main", out: null, pages: ["/about/"] });
  assert.throws(() => parseArgs(["--bsae"]));
  assert.throws(() => parseArgs(["--base"]));
});

test("passes a good page and reports each kind of problem", () => {
  const expected = { slate: ["a", "b"], films: ["a"], artists: ["x"] };
  assert.deepEqual(problemsFor(good, expected), []);
  assert.equal(problemsFor({ ...good, status: 404 }, {}).length, 1);
  for (const bad of [{ scrollWidth: 420 }, { brokenImages: ["/media/a.jpg"] }, { errors: ["TypeError"] }, { opening: "b" }, { slides: ["b", "a"] }, { afterClick: "a" }, { cards: [] }, { artists: [] }, { h1: "" }])
    assert.equal(problemsFor({ ...good, ...bad }, expected).length, 1, JSON.stringify(bad));
});
