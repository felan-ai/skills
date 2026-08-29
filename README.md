# SDLC Skills

Reusable QA, architecture, development, SRE, and integration skills for AI coding agents that support the Agent Skills format.

## Install

Use the [`skills`](https://github.com/vercel-labs/skills) CLI to browse and install skills from this repository:

```bash
npx skills add felan-ai/skills --list
npx skills add felan-ai/skills
```

Install a specific skill globally for the current user:

```bash
npx skills add felan-ai/skills --skill software-design --global
```

Install from a local checkout while developing:

```bash
npx skills add ./
```

Manage installed skills with the same CLI:

```bash
npx skills list --global
npx skills update --global
npx skills remove --global software-design
```

By default, the CLI prompts for the skills, supported agents, and installation scope. Use `--skill`, `--agent`, `--global`, and `--yes` for explicit or non-interactive installs.

## Progressive disclosure

Skills are written for progressive disclosure. A compatible agent can use each skill's `name` and `description` to decide when to load its full instructions. Every description states both:

- what capability the skill provides
- when to use it, including likely user intent or trigger conditions

The loaded `SKILL.md` body is the executable operating guide. It must be self-contained and should point only to files shipped inside the skill directory.

## Layout

- `skills/architect/**` — architecture decision capabilities such as ADR discussions and durable architecture records.
- `skills/dev/**` — software-development capabilities such as software design, code comments, and UI implementation guidance.
- `skills/integrations/**` — external systems such as Jira, Linear, GitHub, Notion, Zephyr, and Testiny.
  - Multi-purpose integrations use `references/` for distinct workflows such as issues, documentation, or source control.
  - Single-purpose integrations keep all instructions in `SKILL.md`.
  - Integrations with local support tools bundle the matching CLI under `cli/`.
- `skills/qa/**` — QA role workflows and QA capabilities, including test strategy, test planning, case generation, execution, triage, verification, filesystem test cases, and test automation.
- `skills/sre/**` — vendor-neutral, read-only incident investigation and reliability workflows that compose with configured integration skills.
- `skills/shared/**` — reusable non-integration capabilities such as browser automation.
- `skills/onboarding/**`, `skills/communication/**`, and `skills/events/**` — workflow skills for onboarding, message handling, and system events.

Every `SKILL.md` frontmatter `name` must equal the immediate parent folder name. For example, `skills/integrations/jira/SKILL.md` uses `name: jira`, and `skills/shared/browser-automation/SKILL.md` uses `name: browser-automation`.

## Bundled CLIs

Integration CLI packages are copied into the corresponding skill at `skills/integrations/<integration>/cli/`. Runtime junk such as `node_modules`, logs, and coverage output is not committed. The bundled entrypoint is `cli/dist/cli.js`, so a skill can use `node ./cli/dist/cli.js ...` when the named command is not on `PATH`.

## Scope boundaries

- Author skills directly in this repository.
- Keep integration skills grouped by system, not by workflow role.
- Keep SRE workflows provider-neutral and use integration skills for provider-specific access and query syntax.
- Keep reference files only when an integration has multiple distinct use cases.
- Team chat delivery is handled outside this public skills package.
