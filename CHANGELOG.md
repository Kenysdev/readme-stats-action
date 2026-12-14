# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/): the `v1` tag always points to the
latest 1.x release.

## [Unreleased]

### Changed

- The workflow in the quick start also runs when you edit it, so a change to the options shows
  on the card right away instead of at the next scheduled run.
- New Marketplace icon: a card layout on purple.

## [1.1.0] - 2026-12-13

### Added

- `bar_scale: total` draws each language bar as its share of 100% of your code, on a grey
  track. The default, `largest`, scales the bars to your most-used language.

### Changed

- `bar_width` defaults to 20 characters instead of 12, and bars grow in half-character steps,
  so languages with different shares no longer look the same. The card keeps its width.

### Fixed

- By default, language bars no longer sit on a grey track. With the track, the longest bar
  looked like 100% even when its language was only part of your code. Bars now compare the
  languages with each other, and the percentage beside each one gives its share.

## [1.0.1] - 2026-12-13

### Fixed

- In `amend` mode, a branch that does not accept force pushes (branch protection or a ruleset)
  made every run fail. The update now goes into a new commit, with a warning.
- A push refused by the branch's rules now fails with a clear message instead of git's raw output.

### Security

- Only the README is committed, even when an earlier step of the workflow staged other files.
- The README must be a UTF-8 file inside the repository: paths and links that lead outside it,
  and files in other encodings, are refused instead of rewritten.
- The docs ask for a fine-grained, read-only token and explain that the action never writes
  with it.

### Added

- Privacy, security and license sections in the README, and a security policy.

## [1.0.0] - 2026-12-13

### Added

- Text card for profile READMEs: contributions, commits, pull requests, issues, reviews,
  repositories contributed to, stars, repositories and followers, in English or Spanish.
- Languages grouped into programming, frontend & markup, scripting & DevOps, data & queries
  and docs, with bars, locale-aware percentages and icons for 125 languages (Devicon and
  Simple Icons, grey where a logo would not read on both themes, a generic icon otherwise).
- Languages from your repositories' code plus the files you changed in pull requests to other
  people's repositories, counting only your commits and each commit once.
- All-time contributions in a few GraphQL requests, with retries for transient errors and rate
  limits, and partial results when an organization's SAML protection hides some data.
- Commit modes: `amend` (one stats commit kept on top), `new` and `none`; commits only when the
  numbers change, and never overwrites a branch that moved meanwhile.
- Local tools: `dist/cli.js` previews the card or the whole README as GitHub renders it, and
  `dist/diagnose.js` explains where every number comes from.

[1.1.0]: https://github.com/Kenysdev/readme-stats-action/releases/tag/v1.1.0
[1.0.1]: https://github.com/Kenysdev/readme-stats-action/releases/tag/v1.0.1
[1.0.0]: https://github.com/Kenysdev/readme-stats-action/releases/tag/v1.0.0
