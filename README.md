<div align="center">

# 📊 README Stats Action

**Your GitHub stats and languages as a clean text card in your profile README: grouped by category, with icons, updated automatically.**

[![CI](https://github.com/Kenysdev/readme-stats-action/actions/workflows/ci.yml/badge.svg)](https://github.com/Kenysdev/readme-stats-action/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![No dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)

English · [Español](README.es.md)

<img src="docs/preview-light.png" width="49%" alt="Card on GitHub's light theme"> <img src="docs/preview-dark.png" width="49%" alt="Card on GitHub's dark theme">

</div>

## Why

- **Text, not an image.** Native Markdown that follows GitHub's light/dark theme, stays sharp, and is selectable and searchable.
- **Languages by category.** Programming, frontend & markup, scripting & DevOps, data & queries, docs — each language with its icon, a bar and its share.
- **Languages from what you actually write.** Your own repositories count by their code, and your pull requests to _other people's_ repositories count by the files you changed in them — so open source work shows up, without a polyglot repo dragging in languages you never touched.
- **No server, no timeouts.** It runs in your own Actions minutes with your own token. All-time contributions come from **one** GraphQL request, however old your account is.
- **A tidy history.** By default the bot keeps a **single** stats commit on top of your history and amends it on every run, instead of adding hundreds of commits a year. It only commits when the numbers change.
- **Zero runtime dependencies.** Written in TypeScript and shipped as compiled JavaScript in `dist/`, so the runner starts it instantly.

## Quick start

**1. Mark where the card goes** in your profile README (`<username>/<username>`):

```markdown
<!-- README-STATS:START -->
<!-- README-STATS:END -->
```

**2. Add a read-only token** (recommended). The default `GITHUB_TOKEN` only sees public activity. For complete numbers create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) with access to _All repositories_ and only two permissions, both _Read-only_: Metadata and Contents. Save it as the repository secret `README_STATS_TOKEN`. The action only reads with it; the commit is pushed with the workflow's own `GITHUB_TOKEN`. A classic token with `read:user` and `repo` also works, but `repo` grants write access to every repository you have, so prefer the fine-grained one.

**3. Add the workflow** as `.github/workflows/readme-stats.yml`:

```yaml
name: README stats

on:
  schedule:
    - cron: "17 6 * * *" # every day at 06:17 UTC
  workflow_dispatch: # plus a "Run workflow" button

permissions:
  contents: write

concurrency:
  group: readme-stats
  cancel-in-progress: false

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 2
      - uses: Kenysdev/readme-stats-action@v1
        with:
          token: ${{ secrets.README_STATS_TOKEN }}
```

Run it once from the **Actions** tab, and the card appears.

## Options

| Input                        | Default                                       | Description                                                                                                                                                     |
| ---------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `token`                      | `github.token`                                | Token used to read your stats (see step 2).                                                                                                                     |
| `username`                   | repo owner                                    | GitHub user to show.                                                                                                                                            |
| `readme_path`                | `README.md`                                   | README to update.                                                                                                                                               |
| `locale`                     | `en`                                          | Card language: `en`, `es`.                                                                                                                                      |
| `title`                      | localized                                     | Card title.                                                                                                                                                     |
| `show_stats`                 | `contributions, commits, prs, contributed_to` | Stats and their order: `commits`, `contributions`, `prs`, `issues`, `reviews`, `contributed_to`, `stars`, `repos`, `followers`, or `none`.                      |
| `languages_from`             | `repos_and_prs`                               | `repos_and_prs`: bytes in your repositories plus the lines you added in pull requests to other people's repositories, by file. `repos`: only your repositories. |
| `show_languages`             | `true`                                        | Show the languages section.                                                                                                                                     |
| `hide_categories`            |                                               | Hide categories: `programming`, `frontend`, `devops`, `data`, `docs`.                                                                                           |
| `category_overrides`         |                                               | Move languages, e.g. `Jupyter Notebook:programming, Vue:frontend`.                                                                                              |
| `max_languages_per_category` | `8`                                           | Most languages per category; the rest fold into a "+ N more" row.                                                                                               |
| `min_language_percent`       | `0.5`                                         | Smaller languages fold too (a category's first one always shows).                                                                                               |
| `exclude_repos`              |                                               | Repositories whose languages are not counted.                                                                                                                   |
| `exclude_languages`          |                                               | Languages never shown.                                                                                                                                          |
| `include_forks`              | `false`                                       | Count the bytes of your forks (they mostly hold other people's code).                                                                                           |
| `include_archived`           | `true`                                        | Count the bytes of archived repositories.                                                                                                                       |
| `count_private`              | `true`                                        | Add private contributions the token cannot see (when your profile shows them).                                                                                  |
| `icons`                      | `true`                                        | Show language icons.                                                                                                                                            |
| `icon_size`                  | `16`                                          | Icon size in pixels.                                                                                                                                            |
| `bar_width`                  | `12`                                          | Bar length in characters; `0` hides bars.                                                                                                                       |
| `align`                      | `center`                                      | `center` or `left`.                                                                                                                                             |
| `show_footer`                | `true`                                        | The "updated automatically · data as of …" line.                                                                                                                |
| `timezone`                   | `UTC`                                         | IANA time zone for that date, e.g. `America/Mexico_City`.                                                                                                       |
| `commit_mode`                | `amend`                                       | `amend`, `new` or `none` (see below).                                                                                                                           |
| `commit_message`             | `chore(readme-stats): update stats`           | Stats commit message.                                                                                                                                           |
| `dry_run`                    | `false`                                       | Print the card, write nothing.                                                                                                                                  |

**Outputs:** `changed` (`true`/`false`) and `commit` (`amended`, `committed` or `none`).

## How the commits work

| `commit_mode`       | What happens when the stats change                                                                                                                                                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `amend` _(default)_ | If the latest commit is this action's own stats commit (same bot author, same message, only the README changed), it is amended and pushed with `--force-with-lease`. Otherwise a new stats commit is created. You never get more than one stats commit between two of yours. |
| `new`               | One new commit per change.                                                                                                                                                                                                                                                   |
| `none`              | Only writes the file — commit it yourself, e.g. with another action.                                                                                                                                                                                                         |

If nothing but the date would change, nothing is written or committed: the footer shows when your **data** last changed.

> [!NOTE]
> In `amend` mode the stats commit on `main` is rewritten. If you edit the README locally, run `git pull --rebase` (or `git fetch && git reset --hard origin/main` when you have nothing local) before committing. Editing on github.com needs nothing special. `--force-with-lease` makes the bot's push fail, rather than overwrite, if you pushed in the meantime; the next run then starts a fresh stats commit. If the branch does not accept force pushes (branch protection or a ruleset), the action adds a new commit instead and warns you; set `commit_mode: new` to skip the attempt.

## What the numbers mean

The numbers follow [GitHub's own contribution rules](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/managing-contribution-settings-on-your-profile/why-are-my-contributions-not-showing-up-on-my-profile):

- **Commits** count when they land on the default branch (or `gh-pages`) of a repository that is **not a fork**, made with an email linked to your account. Commits on other branches count once merged into the default branch; commits in your fork count once your pull request is merged upstream, where they then appear. Private ones are added when your profile shows private contributions (`count_private`).
- **Contributions** is the total of your contribution graph: commits, pull requests, issues, reviews and repositories created. Some other cards label this number "commits".
- **Pull requests** and **issues** are those the token can see: a fine-grained token only sees private repositories of the account it was created for.
- **Contributed to** counts every repository (`owner/name`) where you committed, opened a pull request or issue, or reviewed.
- **Languages**: the bytes of your repositories (as GitHub's language bar measures them), plus the lines added in your open or merged pull requests to other people's repositories, by each file's language (at about 40 bytes a line). A pull request only counts the share of its commits that are yours, and a commit that travels through several pull requests (your fork, then upstream) counts once; merge commits are left out. Files GitHub does not count (Markdown, JSON, lock files, dependencies, build output, docs) are left out too. Commits pushed straight to someone else's repository without a pull request are not included: GitHub's API does not list their files cheaply.

`node dist/diagnose.js <username>` prints all of this per year, where your pull requests went and the languages they add, to compare tokens or other cards.

## Language categories

GitHub's API reports a language's name, not its kind, so the grouping comes from [`src/languages.ts`](src/languages.ts). Unknown languages count as programming; move any of them with `category_overrides`.

Icons cover 125 languages: colour logos from [Devicon](https://devicon.dev), then one-colour logos from [Simple Icons](https://simpleicons.org). A logo that would not read on GitHub's light or dark theme (Rust, Solidity…) is drawn in grey, and a language without a logo gets a generic `</>` icon, so every row stays aligned.

## Troubleshooting

| Message | What to do |
|---|---|
| `Permission ... denied` / `403` on push | Add `permissions: contents: write` to the workflow. |
| `detached commit (a pull request or tag run)` | Run the workflow on `schedule`, `workflow_dispatch` or `push`, not on pull requests. |
| `This branch does not accept force pushes` (warning) | The branch is protected against force pushes, so the stats went into a new commit. Set `commit_mode: new`, or allow force pushes on that branch. |
| `protection rules declined the push` | The branch's rules refuse even a regular push (for example, they require pull requests or signed commits). Relax the rule, or set `commit_mode: none` and commit the README in a step of your own. |
| `The branch changed while the stats were being built` (warning) | Someone pushed during the run. Nothing was overwritten; the next run catches up. |
| `Some data was left out` (warning) | Part of the data belongs to an organization your token is not authorized for (SAML single sign-on). Authorize the token for it, or ignore the warning. |
| `rate limit was reached` | Too many API calls in the last hour; the next run will work. |

## Preview locally

See the card, or your whole README with the card in it, before the action commits anything. You need [Node.js 24+](https://nodejs.org) and a clone of this repository; the compiled `dist/` is committed, so nothing has to be installed or built.

```text
node dist/cli.js --username <user> [--readme <path>] [--out <file.md>] [--html <file.html>] [--<input> <value>]...
```

`<...>` is a value you replace and `[...]` is optional.

| Option | Required | What it does |
|---|---|---|
| Token | Yes | Read from the `GITHUB_TOKEN` (or `GH_TOKEN`) environment variable, or given as `--token <token>`. |
| `--username <user>` | Yes | The GitHub user whose stats are shown. |
| `--readme <path>` | No | An existing README with the markers, used as the base. The card goes into a copy in memory: the file itself is not changed. Without it, the result is the card alone. |
| `--out <file.md>` | No | Saves the resulting Markdown to that file. |
| `--html <file.html>` | No | Saves a page that shows the result as GitHub renders it (through GitHub's own Markdown API), with a light/dark switch. |
| `--<input> <value>` | No | Any input of the action, with dashes or underscores: `--locale es`, `--show-stats "commits, prs"`. |

With neither `--out` nor `--html`, the Markdown is printed in the terminal. Relative paths start from the folder the terminal is in. No folder is created and nothing is committed.

Example: your profile repository is cloned next to this one, as `../octocat`.

```powershell
# PowerShell
$env:GITHUB_TOKEN = "<token>"
node dist/cli.js --username octocat --readme ../octocat/README.md --html preview.html
```

```bash
# bash / zsh
export GITHUB_TOKEN=<token>
node dist/cli.js --username octocat --readme ../octocat/README.md --html preview.html
```

Then open `preview.html`. `pnpm preview --username octocat ...` runs the same command.

To see where each number comes from, with the same token: `node dist/diagnose.js <user>` (or `pnpm diagnose <user>`).

## Development

Node 24+ and [pnpm](https://pnpm.io/installation) (the version is pinned in `package.json`, and pnpm switches to it by itself). The source is TypeScript in `src/`; the action runs the compiled `dist/`, which is committed (CI fails if it is out of date).

```bash
pnpm install
pnpm lint       # Biome: lint and formatting (pnpm format fixes them)
pnpm test       # type-check, then unit tests and commit/amend tests against real git repositories
pnpm build      # src/ -> dist/ (commit dist/ with your change)
pnpm linguist   # regenerate src/data/languages.json and extensions.json from the pinned Linguist release
pnpm icons      # regenerate src/data/icons.json (Devicon and Simple Icons, every URL checked)
```

## Privacy

The action collects no data and has no server of its own. It only talks to:

- the GitHub API, with the token you give it, to read your stats;
- your repository, to commit the updated README.

The card is plain Markdown. Its icons are images hosted on jsDelivr and Simple Icons; GitHub serves them to your visitors through its own image proxy, so those sites do not see who views your profile. The local tools (`dist/cli.js` and `dist/diagnose.js`) only call the GitHub API, with the token you set.

## Security

- **The token only reads.** The `token` input is sent only to the GitHub API, to read your stats. It never pushes, so a read-only token is all it needs.
- **Writes stay in this repository.** The commit uses the workflow's `GITHUB_TOKEN`, which reaches only the repository running the workflow, with the `contents: write` permission you give it, and expires when the run ends.
- **Only the README changes.** The action rewrites only the text between the markers and commits only that file, even if an earlier step staged others. It refuses paths and links that lead outside the repository, and files that are not UTF-8. It amends only its own previous commit, and pushes with a lease, so it never overwrites anybody's work.
- **Nothing is installed.** The action has no runtime dependencies: what runs is the `dist/` folder you can read in this repository.
- **Pin it if you prefer.** `@v1` follows every 1.x release. To run one exact version that you have reviewed, use its full commit SHA: `Kenysdev/readme-stats-action@<sha> # v1.0.1`.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE) © Kenysdev. Those terms apply to everyone who uses, copies or modifies this action, including through GitHub Marketplace: it is provided "as is", without warranty of any kind.
