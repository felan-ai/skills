---
name: jira-server
description: Work with a self-hosted Jira Server or Data Center instance for issue research and updates. Use when a Jira Server issue key or browse link is mentioned, or when requirements, bugs, comments, transitions, or attachments live in the team's Jira Server.
---

# Jira Server / Data Center

Use this skill when the team's Jira is Jira Server or Data Center (provider `jira-server`). For Jira Cloud use the `jira` skill instead.

## Connection

The workspace environment already contains the team's Jira Server connection:

- `JIRA_BASE_URL` — the address the agent must use. With Private Connectivity it is an internal endpoint, not the public Jira hostname.
- `JIRA_AUTH_TYPE` — `pat` or `basic`.
- `JIRA_PAT` for `pat`, or `JIRA_USERNAME` and `JIRA_PASSWORD` for `basic`.

Rules:

- Always reach Jira through the bundled CLI, which uses `JIRA_BASE_URL`. A public Jira URL pasted by a user (for example `https://jira.example.com/browse/PROJ-123`) is often unreachable from the workspace; do not fetch it directly. Pass the link or key to the CLI, which extracts the issue key and queries `JIRA_BASE_URL`.
- Never print, echo, or persist credential values. Do not run `env` dumps to inspect them.
- If the CLI reports missing variables or that Jira is unreachable, report that blocker plainly instead of guessing ticket contents.

## Bundled CLI

Run from this skill directory:

```bash
node ./cli/dist/cli.js --help
```

All commands print JSON. Common reads:

```bash
node ./cli/dist/cli.js issue get PROJ-123
node ./cli/dist/cli.js issue get https://jira.example.com/browse/PROJ-123 --fields summary,status,description,attachment,comment
node ./cli/dist/cli.js issue search 'project = PROJ AND status != Done ORDER BY updated DESC' --fields summary,status,assignee --max-results 20
node ./cli/dist/cli.js issue transitions PROJ-123
node ./cli/dist/cli.js project list
node ./cli/dist/cli.js field list
node ./cli/dist/cli.js version list PROJ
node ./cli/dist/cli.js attachment download 'https://jira.example.com/secure/attachment/10001/screenshot.png' ./screenshot.png
```

Useful JQL:

- Recently updated work: `project = PROJ AND updated >= -7d ORDER BY updated DESC`
- Open bugs: `project = PROJ AND issuetype = Bug AND resolution = Unresolved`
- Children of an epic: `"Epic Link" = PROJ-100`
- Text search: `project = PROJ AND text ~ "login timeout"`

Writes:

```bash
node ./cli/dist/cli.js issue comment add PROJ-123 'Verified on build 1.2.3: all checks passed.'
node ./cli/dist/cli.js issue create PROJ Bug 'Login times out on Firefox' 'Steps to reproduce: ...'
node ./cli/dist/cli.js issue update PROJ-123 --fields '{"labels":["qa-verified"]}'
node ./cli/dist/cli.js issue transition PROJ-123 'In Review'
```

## Jira Server semantics

- Descriptions and comments are plain text using Jira wiki markup (`*bold*`, `{code}...{code}`), not Atlassian Document Format.
- Users are identified by username (`{"assignee":{"name":"jdoe"}}`), not Cloud account IDs.
- Custom fields use IDs such as `customfield_10010`; look them up with `field list`.
- Transitions are workflow-specific; list them before transitioning. Names are matched case-insensitively.

## Write safety

- Prefer read-only discovery. Create, update, comment, or transition only when the user asked for it or the active workflow explicitly requires it.
- Before creating an issue, search for likely duplicates (same project, similar summary, unresolved) and reuse or link an existing issue when one matches.
- Report the issue key of anything created or changed.
