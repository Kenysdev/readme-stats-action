# Security policy

## Supported versions

Fixes go into the latest 1.x release, which the `v1` tag always points to.

## Reporting a vulnerability

Please do not open a public issue. Report it privately through
[GitHub's private vulnerability reporting](https://github.com/Kenysdev/readme-stats-action/security/advisories/new),
with the steps to reproduce it and what an attacker could do. This is a personal project, so
there is no fixed response time, but security reports come first.

## Scope

The action reads your stats with the `token` you give it and commits one README with the
workflow's `GITHUB_TOKEN`. Anything that lets it write elsewhere, leak a token or change
more than the text between the markers is in scope.
