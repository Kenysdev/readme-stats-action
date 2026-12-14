import assert from "node:assert/strict";
import { test } from "node:test";
import { END, MarkerError, START, updateReadme } from "../src/readme.js";
import { bar, FOOTER_MARK, render, renderCard } from "../src/render.js";
import { computeStats } from "../src/stats.js";
import { BarScale, LanguageSource } from "../src/types.js";
import { contributions, profile, pullRequests } from "./fixtures.js";

// Byte-based languages give every category, which these tests need.
const stats = computeStats(profile, contributions, pullRequests, { languagesFrom: LanguageSource.Repositories });
const day1 = new Date("2026-12-12T12:00:00Z");
const day2 = new Date("2026-12-13T12:00:00Z");

test("bars scale to the largest language, in half blocks, and never hide a non-zero share", () => {
  assert.equal(bar(34, 34, 20), "█".repeat(20));
  assert.equal(bar(17, 34, 20), "█".repeat(10));
  assert.equal(bar(29.8, 34, 20), `${"█".repeat(17)}▌`); // 35.06 half blocks round to 35
  assert.equal(bar(7.2, 24, 20), "█".repeat(6));
  assert.equal(bar(4.6, 24, 20), "█".repeat(4)); // 7.67 half blocks round to 8
  assert.equal(bar(1.8, 24, 20), "█▌");
  assert.equal(bar(0.01, 34, 20), "▌");
  assert.equal(bar(0, 34, 20), "");
  assert.equal(bar(10, 34, 0), "");
  assert.equal(bar(0, 0, 20), "");
});

test("card shows stats, categories and the footer in Spanish", () => {
  const card = render(stats, { locale: "es" }, day1);
  assert.match(card, /^<table align="center"><tr><td>/);
  assert.match(card, /### 📊 Estadísticas de GitHub/);
  assert.match(card, /<th colspan="3" align="center" nowrap>📝 Commits<\/th>/);
  assert.match(card, /<td colspan="3" align="center" nowrap><b>1\.344<\/b><\/td>/);
  assert.match(card, /<b>5<\/b> repos/);
  assert.match(card, /<b>💻 Programación<\/b>/);
  assert.match(card, /<b>🎨 Frontend y markup<\/b>/);
  assert.match(card, /datos del 12 dic 2026/);
  assert.match(card, /<\/td><\/tr><\/table>$/);
});

test("percentages follow the locale", () => {
  assert.match(renderCard(stats, { locale: "en" }), /<td colspan="2" align="right" nowrap>42\.4%<\/td>/);
  assert.match(renderCard(stats, { locale: "es" }), /<td colspan="2" align="right" nowrap>42,4\u00a0%<\/td>/);
});

test("a language with no logo gets the generic icon, so names stay aligned", () => {
  const odd = structuredClone(stats);
  odd.languages[0]?.items.push({ name: "Brainfuck", color: null, weight: 1, percent: 1 });
  assert.match(
    renderCard(odd),
    /<img src="https:\/\/cdn\.jsdelivr\.net\/gh\/Kenysdev\/readme-stats-action@v1\/assets\/code\.svg"[^>]*> Brainfuck/,
  );
});

test("languages beyond the limit go into a collapsed list", () => {
  const card = renderCard(stats, { maxPerCategory: 1 });
  assert.match(card, /<td colspan="12" nowrap><details><summary>\+ 2 more<\/summary>.*Rust.*<\/details><\/td>/);
});

test("by default bars scale to the largest language, without a track", () => {
  const card = renderCard(stats, {});
  assert.match(card, /TypeScript<\/td><td colspan="5" nowrap><samp>█{20}<\/samp>/);
  assert.doesNotMatch(card, /<code>/, "no grey track");
});

test("bar_scale total draws each bar as its share of 100%, on a track", () => {
  const card = renderCard(stats, { barScale: BarScale.Total });
  // TypeScript is 42.4 %: 16.96 half blocks round to 17, on a 20-character track.
  assert.match(card, /TypeScript<\/td><td colspan="5" nowrap><code>█{8}▌\u00a0{11}<\/code>/);
  assert.doesNotMatch(card, /<samp>/);
  for (const [, track] of card.matchAll(/<code>([^<]*)<\/code>/g)) assert.equal(track?.length, 20);
});

test("tiny languages fold, but a category always shows its first one", () => {
  // Shares: TypeScript 42.4, Python 18.2, Rust 2.4, TeX 0.6...
  const card = renderCard(stats, { minPercent: 3 });
  assert.match(card, /<details><summary>\+ 1 more<\/summary>[^\n]*Rust/);
  assert.match(
    card,
    /TeX<\/td><td colspan="5" nowrap><samp>▌<\/samp>/,
    "TeX is under 3 % but it is the only language of its category",
  );
  assert.doesNotMatch(renderCard(stats, {}), /<details>/, "the defaults show this small profile whole");
});

test("dark logos use a grey icon that reads on both themes", () => {
  const card = renderCard(stats, {});
  assert.match(card, /<img src="https:\/\/cdn\.simpleicons\.org\/rust\/8b949e" width="16" height="16" alt=""> Rust/);
});

test("stats and languages share one 12-column table, so their edges line up", () => {
  const card = renderCard(stats, { show: ["contributions", "commits", "prs"] });
  const inner = card.slice(card.indexOf("<table>"), card.indexOf("</table>"));
  assert.doesNotMatch(inner, /\n\n/, "a blank line would end the HTML block");
  for (const row of inner.match(/<tr>.*<\/tr>/g) ?? []) {
    const spans = [...row.matchAll(/colspan="(\d+)"/g)].reduce((sum, m) => sum + Number(m[1]), 0);
    assert.equal(spans, 12, row);
  }
});

test("options hide pieces of the card", () => {
  const card = renderCard(stats, { show: [], icons: false, barWidth: 0, hideCategories: ["docs"], align: "left" });
  assert.doesNotMatch(card, /Commits|<img|█|TeX/);
  assert.match(card, /^<table><tr><td>/);
});

test("a new date alone is not a change; new numbers are", () => {
  const readme = `# Hi\n\n${START}\n${END}\n\nBye\n`;
  const first = updateReadme(readme, render(stats, {}, day1));
  assert.equal(first.changed, true);
  assert.match(first.readme, /^# Hi\n\n<!-- README-STATS:START -->\n<table/);
  assert.match(first.readme, /<\/table>\n<!-- README-STATS:END -->\n\nBye\n$/);

  const sameNumbers = updateReadme(first.readme, render(stats, {}, day2));
  assert.equal(sameNumbers.changed, false);
  assert.equal(sameNumbers.readme, first.readme);

  const more = structuredClone(stats);
  more.totals.commits += 1;
  const newNumbers = updateReadme(first.readme, render(more, {}, day2));
  assert.equal(newNumbers.changed, true);
  assert.match(newNumbers.readme, /Dec 13, 2026/);
});

test("Windows line endings are kept", () => {
  const readme = `# Hi\r\n${START}\r\n${END}\r\n`;
  const { readme: out } = updateReadme(readme, render(stats, {}, day1));
  assert.equal(out.replace(/\r\n/g, "").includes("\n"), false);
});

test("missing or broken markers are reported clearly", () => {
  assert.throws(() => updateReadme("# Hi", "x"), MarkerError);
  assert.throws(() => updateReadme(`${END}\n${START}`, "x"), /comes before/);
  assert.ok(render(stats, {}, day1).includes(FOOTER_MARK));
});
