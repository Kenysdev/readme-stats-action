/** Fetch → compute → render, shared by the action and the local preview. */
import type { GitHubClient } from "./github/client.js";
import { fetchContributions, fetchProfile, fetchPullRequests } from "./github/queries.js";
import { render } from "./render.js";
import { computeStats } from "./stats.js";
import { type Config, LanguageSource, type PullRequestWork, type Stats } from "./types.js";

export async function buildCard(
  { username, stats: statsOptions, render: renderOptions }: Pick<Config, "username" | "stats" | "render">,
  client: GitHubClient,
  now: Date = new Date(),
): Promise<{ stats: Stats; card: string }> {
  if (!username) throw new Error("No username: set the `username` input.");

  const profile = await fetchProfile(client, username, { includeForks: statsOptions.includeForks });
  const wantsPullRequests =
    renderOptions.showLanguages && statsOptions.languagesFrom === LanguageSource.ReposAndPullRequests;
  const [contributions, pullRequests] = await Promise.all([
    fetchContributions(client, profile.login, profile.createdAt, now),
    wantsPullRequests ? fetchPullRequests(client, profile.login) : Promise.resolve<PullRequestWork[]>([]),
  ]);

  const stats = computeStats(profile, contributions, pullRequests, statsOptions);
  return { stats, card: render(stats, renderOptions, now) };
}
