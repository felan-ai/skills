---
name: bitbucket-server
description: Work with self-hosted Bitbucket Server or Data Center repositories and pull requests. Use when publishing a session branch as a pull request, reading or updating pull requests, reviewing diffs, or listing repositories and branches on the team's Bitbucket Server.
---

# Bitbucket Server / Data Center

Use this skill for repositories connected through the `bitbucket-server` integration. Bitbucket Cloud (`bitbucket.org`) is not supported.

## Connection

Bitbucket credentials exist only in the root agent's workspace environment, because the root agent owns repository publication. Subagents do not receive them; delegate edits, then publish from the root agent.

- `BITBUCKET_SERVER_API_BASE_URL` — REST base including `/rest/api/1.0`. With Private Connectivity this is an internal endpoint, not the public hostname.
- `BITBUCKET_SERVER_TOKEN` — short-lived HTTP access token, sent as a Bearer token.
- `BITBUCKET_SERVER_HOST`, `BITBUCKET_SERVER_USERNAME` — identify the connected instance and token user.

Rules:

- Use `git` for clone, fetch, commit, and push; repository Git auth is already configured. Use this CLI for Bitbucket API operations.
- Always call the API through the CLI, which uses `BITBUCKET_SERVER_API_BASE_URL`. Public Bitbucket links pasted by users may be unreachable from the workspace; extract the project key, repository slug, and PR ID from them instead of fetching them.
- Never print, echo, or persist the token. Do not dump the environment to inspect it.
- If the variables are missing, several Bitbucket instances are connected, or the API is unreachable, report the blocker rather than using another provider's credentials.

## Bundled CLI

Run from this skill directory:

```bash
node ./cli/dist/cli.js --help
```

All commands print JSON. Repositories are addressed by project key and repository slug; both appear in clone URLs such as `https://host/scm/PROJ/app.git` (project `PROJ`, slug `app`). Personal repositories use `~username` as the project key.

```bash
node ./cli/dist/cli.js repo list --project PROJ
node ./cli/dist/cli.js branch list PROJ app --filter felan/
node ./cli/dist/cli.js pr list PROJ app --state OPEN
node ./cli/dist/cli.js pr get PROJ app 42
node ./cli/dist/cli.js pr diff PROJ app 42
node ./cli/dist/cli.js pr activities PROJ app 42
```

## Publishing a pull request

1. Push the session branch with `git push -u origin <branch>`.
2. Check for an existing open PR from that branch: `pr list PROJ app --state OPEN`, then match `fromRef.displayId`.
3. Update the existing PR, or create one:

```bash
node ./cli/dist/cli.js pr create PROJ app --from felan/fix-login --to main --title 'Fix login timeout' --description 'Summary and verification notes'
node ./cli/dist/cli.js pr update PROJ app 42 --description 'Updated verification notes'
node ./cli/dist/cli.js pr comment PROJ app 42 --text 'Addressed review feedback in 3f2c1ab.'
```

`pr update` reads the PR's current version before writing. If Bitbucket reports out-of-date information, fetch the PR again, re-check the change, and retry once.

Descriptions and comments use Markdown. Reviewers are Bitbucket usernames; add them only when the user or team process names them.

## Write safety

- Create, update, or comment on pull requests only when the user asked for it or the active workflow requires publishing.
- Report the PR URL from the response `links.self[0].href`.
