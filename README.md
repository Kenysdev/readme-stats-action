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

- **Text, not an image.** Native Markdown that follows GitHub's light and dark themes, stays sharp, and can be selected and searched.
- **Languages by category.** Programming, frontend, scripting & DevOps, data and docs, each language with its icon, a bar and its share.
- **The languages you actually write.** Your repositories count by their code, and your pull requests to other people's projects count by the files you changed, so your open source work shows up without a polyglot repository adding languages you never touched.
- **A clean history.** One stats commit kept on top of your history and updated only when your numbers change, instead of hundreds of commits a year.
- **Fast and self-contained.** No server and no dependencies: it runs in your own Actions minutes, and all your years of contributions come in a single request.

## Quick start

Everything happens on GitHub: there is nothing to clone, install or download.

**1. Mark where the card goes** in your profile README (the repository named after your username):

```markdown
<!-- README-STATS:START -->
<!-- README-STATS:END -->
```

**2. Add a token** _(optional, recommended)_. Without one, the card only counts public activity. For complete numbers, [create a fine-grained token](https://github.com/settings/personal-access-tokens/new) with access to _All repositories_ and two permissions, both _Read-only_: **Metadata** and **Contents**. Save it in your profile repository as the secret `README_STATS_TOKEN` (_Settings → Secrets and variables → Actions_).

<details>
<summary>Step by step</summary>

1. Open [_Settings → Developer settings → Personal access tokens → Fine-grained tokens_](https://github.com/settings/personal-access-tokens/new) and choose **Generate new token**.
2. Give it a name (for example `README stats`) and an expiration date.
3. Under **Repository access**, choose **All repositories**.
4. Under **Permissions**, add **Contents** with **Read-only** access. **Metadata** is added as read-only on its own. Add nothing else.
5. Choose **Generate token** and copy it: GitHub shows it only once.
6. In your profile repository, open _Settings → Secrets and variables → Actions_ and choose **New repository secret**.
7. Name it `README_STATS_TOKEN`, paste the token and choose **Add secret**.

**When the token expires**, the run fails with `GitHub rejected the token (401)`: generate a new one and update the secret with it.

</details>

**3. Add the workflow** to the same repository as `.github/workflows/readme-stats.yml`:

```yaml
name: README stats

on:
  schedule:
    - cron: "17 6 * * *" # every day at 06:17 UTC
  workflow_dispatch: # adds a "Run workflow" button
  push: # updates the card as soon as you change this file
    branches: [main]
    paths: [.github/workflows/readme-stats.yml]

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
          # Without the secret, it falls back to public data.
          token: ${{ secrets.README_STATS_TOKEN || github.token }}
```

**That's it.** Run it once from _Actions → README stats → Run workflow_ to see the card right away; after that it updates every day on its own, and right away whenever you change this file.

## Customize

> [!TIP]
> This step is optional: the defaults already give you the card shown above, with your own numbers.

To change something, add its option under `with:` in your workflow. For example, `show_languages: false` hides the languages:

```yaml
      - uses: Kenysdev/readme-stats-action@v1
        with:
          token: ${{ secrets.README_STATS_TOKEN || github.token }}
          title: "🖥️ GitHub Analytics"
          locale: es
          show_stats: contributions, commits, prs, reviews
          timezone: America/Mexico_City
```

<details>
<summary><b>Card</b> · title, language, stats, alignment, footer</summary>

| Input | Default | What it does |
|---|---|---|
| `title` | `📊 GitHub Stats`, translated | Card title. |
| `locale` | `en` | Card language: `en` or `es`. |
| `show_stats` | `contributions, commits, prs, contributed_to` | Stats to show, in this order. Also available: `issues`, `reviews`, `stars`, `repos`, `followers`. `none` hides the row. |
| `align` | `center` | `center` or `left`. |
| `show_footer` | `true` | Show the "updated automatically" line, with the date your data last changed. |
| `timezone` | `UTC` | Time zone of that date, such as `America/Mexico_City`. |

</details>

<details>
<summary><b>Languages</b> · source, categories, limits, exclusions, icons and bars</summary>

| Input | Default | What it does |
|---|---|---|
| `show_languages` | `true` | Show the languages section. |
| `languages_from` | `repos_and_prs` | `repos_and_prs`: the code in your repositories plus the files you changed in pull requests to other people's repositories. `repos`: only your repositories. |
| `max_languages_per_category` | `8` | Languages listed per category; the rest fold into a "+ N more" list. |
| `min_language_percent` | `0.5` | Smaller languages fold too (each category's top language always shows). |
| `hide_categories` | | Categories to hide: `programming`, `frontend`, `devops`, `data`, `docs`. |
| `category_overrides` | | Move languages to another category: `Jupyter Notebook:programming, Vue:frontend`. |
| `exclude_repos` | | Repositories whose code is not counted. |
| `exclude_languages` | | Languages never shown. |
| `include_forks` | `false` | Count the code in your forks (it is mostly other people's). |
| `include_archived` | `true` | Count the code in your archived repositories. |
| `icons` | `true` | Show an icon next to each language. |
| `icon_size` | `16` | Icon size in pixels. |
| `bar_width` | `20` | Bar length in characters: the longest bar, or the whole track with `bar_scale: total`. `0` hides the bars. |
| `bar_scale` | `largest` | `largest`: the longest bar is your most-used language and the others scale to it. `total`: each bar is its share of 100% of your code, on a grey track. |

</details>

<details>
<summary><b>Data and commits</b> · token, user, private contributions, file, commit mode</summary>

| Input | Default | What it does |
|---|---|---|
| `token` | `github.token` | Token that reads your stats (see the quick start). |
| `username` | repository owner | Whose stats to show. |
| `count_private` | `true` | Add private contributions the token cannot see, when your profile shows them. |
| `readme_path` | `README.md` | File to update. |
| `commit_mode` | `amend` | `amend`, `new` or `none`, explained below. |
| `commit_message` | `chore(readme-stats): update stats` | Message of the stats commit. |
| `dry_run` | `false` | Print the card in the run's log, without writing anything. |

Later steps can read two outputs: `changed` (`true` or `false`) and `commit` (`amended`, `committed` or `none`).

</details>

## How it commits

The action only commits when your numbers change: a new date alone does not count, so the footer shows when your **data** last changed. There are three modes:

| `commit_mode` | What it does |
|---|---|
| `amend` _(default)_ | Keeps **one** stats commit on top of your history. While the latest commit is still its own, it updates that commit; once you commit something, the next update starts a new one. |
| `new` | Adds a new commit on every update. |
| `none` | Updates the README in the workflow's temporary copy of your repository, and does **not** commit it. Only for workflows where a later step commits it, for example to save several generated files in one commit. Without such a step, the change is lost when the run ends. |

> [!NOTE]
> With `amend`, the stats commit on your branch is rewritten. Editing on github.com needs nothing special; if you edit the README on your computer, run `git pull --rebase` before you commit. The bot never overwrites your work: if you push during a run, its push fails safely and the next run catches up. If your branch does not allow force pushes, it adds a new commit instead and warns you; set `commit_mode: new` to skip that attempt.

## Preview before publishing (optional)

You can see the card on your computer before the workflow commits it. This is the only part that needs a copy of this repository, plus [Node.js 24+](https://nodejs.org); the compiled code is included, so there is nothing to install or build.

<details>
<summary><b>How to preview it</b></summary>

```bash
git clone https://github.com/Kenysdev/readme-stats-action
cd readme-stats-action
export GITHUB_TOKEN=<token>          # PowerShell: $env:GITHUB_TOKEN = "<token>"
node dist/cli.js --username <user>   # prints the card in the terminal
```

To see it as GitHub will show it, inside your own README (here, a clone of your profile repository next to this folder), with a light/dark switch:

```bash
node dist/cli.js --username <user> --readme ../<user>/README.md --html preview.html
```

Then open `preview.html`. Your README is only read: the card goes into a copy, and nothing is committed.

All the preview options:

| Option | What it does |
|---|---|
| `--username <user>` | **Required.** Whose stats to show. |
| `--readme <path>` | A README with the markers, used as the base. Without it, the result is the card alone. |
| `--out <file.md>` | Save the resulting Markdown to that file. |
| `--html <file.html>` | Save a page that shows the result as GitHub renders it, through GitHub's own Markdown API. |
| `--<input> <value>` | Any option of the action, with dashes or underscores: `--locale es`, `--show-stats "commits, prs"`. |
| `--token <token>` | The token, if it is not in `GITHUB_TOKEN` or `GH_TOKEN`. |

Without `--out` or `--html`, the result is printed in the terminal. Relative paths start from the folder the terminal is in. `pnpm preview ...` runs the same command.

To see where each number comes from, per year, with the same token: `node dist/diagnose.js <user>`.

</details>

## FAQ

<details>
<summary><b>What does each stat count?</b></summary>

The numbers follow [GitHub's own contribution rules](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/managing-contribution-settings-on-your-profile/why-are-my-contributions-not-showing-up-on-my-profile):

- **Commits** count when they land on the default branch (or `gh-pages`) of a repository that is **not a fork**, made with an email linked to your account. Commits on other branches count once merged into the default branch; commits in your fork count once your pull request is merged upstream, where they then appear. Private ones are added when your profile shows private contributions (`count_private`).
- **Contributions** is the total of your contribution graph: commits, pull requests, issues, reviews and repositories created. Some other cards call this number "commits".
- **Pull requests** and **issues** are those the token can see: a fine-grained token only sees private repositories of the account it was created for.
- **Contributed to** counts every repository (`owner/name`) where you committed, opened a pull request or an issue, or reviewed.
- **Languages** are the bytes of your repositories (as GitHub's language bar measures them), plus the lines added in your open or merged pull requests to other people's repositories, by each file's language (at about 40 bytes a line). A pull request only counts the share of its commits that are yours, a commit that travels through several pull requests (your fork, then upstream) counts once, and merge commits are left out. Files GitHub does not count (Markdown, JSON, lock files, dependencies, build output, docs) are left out too. Commits pushed straight to someone else's repository without a pull request are not included, because GitHub's API does not list their files cheaply. The bars and percentages show how much code you wrote in each language, not how well you know it.

To compare with other cards, the [preview tools](#preview-before-publishing-optional) include `node dist/diagnose.js <user>`, which shows all of this per year, where your pull requests went and the languages they add.

</details>

<details>
<summary><b>How are languages grouped, and where do the icons come from?</b></summary>

GitHub's API reports a language's name, not its kind, so the grouping comes from [`src/languages.ts`](src/languages.ts). Unknown languages count as programming; move any of them with `category_overrides`.

Icons cover 125 languages: colour logos from [Devicon](https://devicon.dev), then one-colour logos from [Simple Icons](https://simpleicons.org). A logo that would not read on GitHub's light or dark theme (Rust, Solidity…) is drawn in grey, and a language without a logo gets a generic `</>` icon, so every row stays aligned.

</details>

<details>
<summary><b>Troubleshooting</b></summary>

| Message | What to do |
|---|---|
| `Permission ... denied` / `403` on push | Add `permissions: contents: write` to the workflow. |
| `GitHub rejected the token (401)` | The token expired or was deleted: generate a new one and update the `README_STATS_TOKEN` secret. |
| `Input required and not supplied: token` | The secret is missing or empty: use `${{ secrets.README_STATS_TOKEN \|\| github.token }}`, as in the quick start. |
| `detached commit (a pull request or tag run)` | Run the workflow on `schedule`, `workflow_dispatch` or `push`, not on pull requests. |
| `This branch does not accept force pushes` (warning) | The branch is protected against force pushes, so the stats went into a new commit. Set `commit_mode: new`, or allow force pushes on that branch. |
| `protection rules declined the push` | The branch's rules refuse even a regular push (for example, they require pull requests or signed commits). Relax the rule, or set `commit_mode: none` and commit the README in a step of your own. |
| `The branch changed while the stats were being built` (warning) | Someone pushed during the run. Nothing was overwritten; the next run catches up. |
| `Some data was left out` (warning) | Part of the data belongs to an organization your token is not authorized for (SAML single sign-on). Authorize the token for it, or ignore the warning. |
| `rate limit was reached` | Too many API calls in the last hour; the next run will work. |

</details>

## Security and privacy

- **The token only reads.** It is sent only to the GitHub API, to read your stats, and is never used to push. Prefer a fine-grained token: a classic one needs the `repo` scope, which can also write to every repository you have.
- **Writes stay in your profile repository.** The commit uses the workflow's own `GITHUB_TOKEN`, which reaches only that repository and expires when the run ends.
- **Only the README changes.** Only the text between the markers is rewritten, and only that file is committed, even if another step staged more. Paths and links outside the repository, and files that are not UTF-8, are refused. It only amends its own commit, and pushes with a lease, so it never overwrites anyone's work.
- **No data collected, nothing installed.** No server, no analytics and no runtime dependencies: it talks only to the GitHub API and your repository, and what runs is the `dist/` folder you can read here. Icons reach your visitors through GitHub's image proxy, so the icon sites do not see who views your profile.
- **Pin it if you prefer.** `@v1` follows every 1.x release. To run one exact version you have reviewed, use its full commit SHA: `Kenysdev/readme-stats-action@<sha> # v1.0.1`.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Development

Node 24+ and [pnpm](https://pnpm.io/installation) (the version is pinned in `package.json`, and pnpm switches to it by itself). The source is TypeScript in `src/`; the action runs the compiled `dist/`, which is committed, and CI fails if it is out of date.

```bash
pnpm install
pnpm lint       # Biome: lint and formatting (pnpm format fixes them)
pnpm test       # type-check, then unit tests and commit tests against real git repositories
pnpm build      # src/ -> dist/ (commit dist/ with your change)
pnpm linguist   # regenerate src/data/languages.json and extensions.json from the pinned Linguist release
pnpm icons      # regenerate src/data/icons.json (Devicon and Simple Icons, every URL checked)
```

## License

Released under the [MIT License](LICENSE) © Kenysdev. Those terms apply to everyone who uses, copies or modifies this action, including through GitHub Marketplace: it is provided "as is", without warranty of any kind.
