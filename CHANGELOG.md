# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/): the `v1` tag always points to the
latest 1.x release.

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

[1.0.0]: https://github.com/Kenysdev/readme-stats-action/releases/tag/v1.0.0
