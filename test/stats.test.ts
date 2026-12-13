import assert from "node:assert/strict";
import { test } from "node:test";
import { buildContributionsQuery, yearWindows } from "../src/github/queries.js";
import { categoryOf, GENERIC_ICON, hasLogo, iconOf, languageOfPath, parseCategoryOverrides } from "../src/languages.js";
import { BYTES_PER_LINE, computeStats, samplesFromPullRequests } from "../src/stats.js";
import { LanguageSource } from "../src/types.js";
import { commit, contributions, pr, profile, pullRequests } from "./fixtures.js";

const fromRepos = { languagesFrom: LanguageSource.Repositories };
const names = (stats: ReturnType<typeof computeStats>) => stats.languages.flatMap((g) => g.items.map((i) => i.name));

test("totals add every year and private contributions", () => {
  const { totals } = computeStats(profile, contributions, pullRequests);
  assert.equal(totals.commits, 100 + 10 + 1234);
  assert.equal(totals.contributions, 125 + 1300);
  assert.equal(totals.prs, 40);
  assert.equal(totals.reviews, 4);
  assert.equal(totals.stars, 8);
  assert.equal(totals.repos, 4);
});

test("private contributions can be left out", () => {
  const { totals } = computeStats(profile, contributions, pullRequests, { countPrivate: false });
  assert.equal(totals.commits, 1334);
});

test("contributed_to counts each repository once, case-insensitively", () => {
  const { totals } = computeStats(profile, contributions, pullRequests);
  // octocat/api, octocat/web, other/lib, octocat/tools, other/docs
  assert.equal(totals.contributed_to, 5);
});

test("pull requests add the languages of the files you changed, not the repo's mix", () => {
  const withPrs = computeStats(profile, contributions, pullRequests);
  const onlyRepos = computeStats(profile, contributions, pullRequests, fromRepos);
  const weight = (stats: ReturnType<typeof computeStats>, name: string) =>
    stats.languages.flatMap((g) => g.items).find((i) => i.name === name)?.weight ?? 0;

  assert.equal(weight(withPrs, "Python") - weight(onlyRepos, "Python"), 100 * BYTES_PER_LINE);
  assert.equal(weight(withPrs, "Rust") - weight(onlyRepos, "Rust"), 50 * BYTES_PER_LINE);
  // .tsx counts as TypeScript; the PR to your own repo is not counted twice.
  assert.equal(weight(withPrs, "TypeScript") - weight(onlyRepos, "TypeScript"), 25 * BYTES_PER_LINE);
  // Markdown, lock files, package.json and node_modules are not languages GitHub counts.
  assert.equal(weight(withPrs, "Markdown"), 0);
  assert.equal(weight(withPrs, "JavaScript"), 0);
});

const linesOf = (prs: Parameters<typeof samplesFromPullRequests>[0], language: string) =>
  samplesFromPullRequests(prs, "octocat")
    .filter((s) => s.language === language)
    .reduce((sum, s) => sum + s.weight / BYTES_PER_LINE, 0);

test("a pull request only counts your share of its commits", () => {
  // A "dev into main" pull request: one commit of four is yours.
  const release = pr(
    "other/app",
    [["src/main.go", 400]],
    [commit("a"), commit("b", ["ana"]), commit("c", ["ana"]), commit("d", [])],
  );
  assert.equal(linesOf([release], "Go"), 100);
});

test("commits that travel through several pull requests count once", () => {
  const work = [commit("x"), commit("y")];
  const inFork = pr("octocat/fork", [["bot.ts", 300]], work, { isFork: true });
  const upstream = pr("other/bot", [["bot.ts", 300]], work);
  assert.equal(linesOf([upstream, inFork], "TypeScript"), 300);
});

test("merge commits and co-authored commits are handled", () => {
  const withMerge = pr("other/app", [["a.py", 100]], [commit("m", ["octocat"], true), commit("p", ["octocat", "ana"])]);
  assert.equal(linesOf([withMerge], "Python"), 100, "the merge commit does not count, the co-authored one does");
});

test("file paths map to languages like GitHub's Linguist", () => {
  assert.equal(languageOfPath("a/b/main.py"), "Python");
  assert.equal(languageOfPath("src/lib.rs"), "Rust");
  assert.equal(languageOfPath("App.tsx"), "TypeScript");
  assert.equal(languageOfPath("Dockerfile"), "Dockerfile");
  assert.equal(languageOfPath("styles/site.scss"), "SCSS");
  assert.equal(languageOfPath("README.md"), undefined);
  assert.equal(languageOfPath("data.json"), undefined);
  assert.equal(languageOfPath("vendor/lib/x.go"), undefined);
  assert.equal(languageOfPath("dist/app.min.js"), undefined);
  assert.equal(languageOfPath("docs/conf.py"), undefined);
  assert.equal(languageOfPath("views/page.blade.php"), "Blade");
  assert.equal(languageOfPath("script.vim"), "Vim script");
});

test("by repositories, languages are bytes of your own code", () => {
  const stats = computeStats(profile, contributions, pullRequests, fromRepos);
  assert.deepEqual(
    stats.languages.map((g) => g.category),
    ["programming", "frontend", "devops", "data", "docs"],
  );
  const total = stats.languages.reduce((sum, g) => sum + g.percent, 0);
  assert.ok(Math.abs(total - 100) < 1e-9);
  assert.deepEqual(
    stats.languages[0]?.items.map((i) => i.name),
    ["TypeScript", "Python", "Rust"],
  );
});

test("excluded repos, languages and archived repos are skipped", () => {
  const stats = computeStats(profile, contributions, pullRequests, {
    ...fromRepos,
    excludeRepos: ["WEB"],
    excludeLanguages: ["shell"],
    includeArchived: false,
  });
  assert.deepEqual(names(stats).sort(), ["Dockerfile", "TeX", "TypeScript"]);

  const withoutChallenges = computeStats(profile, contributions, pullRequests, {
    ...fromRepos,
    excludeRepos: ["other/challenges"],
  });
  const withPrs = computeStats(profile, contributions, pullRequests, { excludeRepos: ["challenges", "web"] });
  assert.deepEqual(
    names(withPrs).sort(),
    names(withoutChallenges)
      .filter((n) => !["Vue", "CSS", "HTML"].includes(n))
      .sort(),
  );
});

test("category overrides move a language and reject typos", () => {
  const overrides = parseCategoryOverrides(["Jupyter Notebook:programming", "vue : DATA"]);
  assert.equal(categoryOf("Jupyter Notebook", overrides), "programming");
  assert.equal(categoryOf("Vue", overrides), "data");
  assert.equal(categoryOf("Some New Language"), "programming");
  assert.throws(() => parseCategoryOverrides(["Vue:styles"]), /unknown category/);
  assert.throws(() => parseCategoryOverrides(["Vue"]), /Language:category/);
});

test("icons: logos for known languages, grey for dark ones, a generic one for the rest", () => {
  assert.match(iconOf("JavaScript").url, /devicon@[\d.]+\/icons\/javascript\//);
  assert.match(iconOf("Nushell").url, /cdn\.simpleicons\.org\/nushell\//);
  assert.ok(iconOf("Rust").neutral);
  assert.equal(hasLogo("Not A Language"), false);
  assert.equal(iconOf("Not A Language"), GENERIC_ICON);
});

test("one aliased query covers every year since the account was created", () => {
  const windows = yearWindows("2022-06-15T10:00:00Z", new Date("2024-03-01T00:00:00Z"));
  assert.deepEqual(
    windows.map((w) => w.year),
    [2022, 2023, 2024],
  );
  assert.equal(windows[0]?.from, "2022-06-15T10:00:00.000Z");
  assert.equal(windows[2]?.to, "2024-03-01T00:00:00.000Z");
  const query = buildContributionsQuery(windows);
  assert.equal(query.match(/contributionsCollection/g)?.length, 3);
  assert.match(
    query,
    /y2023: contributionsCollection\(from: "2023-01-01T00:00:00.000Z", to: "2024-01-01T00:00:00.000Z"\)/,
  );
  assert.match(
    query,
    /commitContributionsByRepository\(maxRepositories: 100\) \{ contributions \{ totalCount \} repository \{ nameWithOwner \} \}/,
  );
});
