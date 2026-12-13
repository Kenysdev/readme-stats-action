/** Fetch → compute → render, shared by the action and the local preview. */
import { fetchContributions, fetchProfile, fetchPullRequestFiles } from "./github.js";
import { computeStats } from "./stats.js";
import { render } from "./render.js";
import { LanguageSource, type Config, type Stats } from "./types.js";

export async function buildCard(
  { token, username, stats: statsOptions, render: renderOptions }: Pick<Config, "token" | "username" | "stats" | "render">,
  now: Date = new Date(),
): Promise<{ stats: Stats; card: string }> {
  if (!username) throw new Error("No username: set the `username` input.");
  // Fail early on a bad time zone instead of after the API calls.
  new Intl.DateTimeFormat("en", { timeZone: renderOptions.timeZone });

  const profile = await fetchProfile(token, username, { includeForks: statsOptions.includeForks });
  const [contributions, pullRequests] = await Promise.all([
    fetchContributions(token, profile.login, profile.createdAt, now),
    statsOptions.languagesFrom === LanguageSource.ReposAndPullRequests && renderOptions.showLanguages
      ? fetchPullRequestFiles(token, profile.login)
      : Promise.resolve([]),
  ]);
  const stats = computeStats(profile, contributions, pullRequests, statsOptions);
  return { stats, card: render(stats, renderOptions, now) };
}
