/**
 * CLI entrypoint for Bitbucket Server / Data Center. Prints JSON.
 */

import * as commands from './commands';

const USAGE = `Bitbucket Server / Data Center CLI

Usage:
  repo list [--project KEY] [--limit N] [--start N]
  branch list <project-key> <repo-slug> [--filter TEXT] [--limit N] [--start N]
  pr list <project-key> <repo-slug> [--state OPEN|DECLINED|MERGED|ALL] [--limit N] [--start N]
  pr get <project-key> <repo-slug> <pr-id>
  pr create <project-key> <repo-slug> --from BRANCH --to BRANCH --title TITLE [--description TEXT] [--reviewers USER1,USER2]
  pr update <project-key> <repo-slug> <pr-id> [--title TITLE] [--description TEXT] [--reviewers USER1,USER2] [--version N]
  pr comment <project-key> <repo-slug> <pr-id> --text TEXT
  pr diff <project-key> <repo-slug> <pr-id>
  pr activities <project-key> <repo-slug> <pr-id> [--limit N] [--start N]

Environment (root agent only):
  BITBUCKET_SERVER_API_BASE_URL  REST base including /rest/api/1.0
  BITBUCKET_SERVER_TOKEN         HTTP access token (Bearer)
`;

const VALUE_FLAGS = new Set([
  '--project', '--filter', '--state', '--limit', '--start', '--from', '--to',
  '--title', '--description', '--reviewers', '--version', '--text',
]);

interface ParsedArgs {
  positionals: string[];
  flags: Map<string, string>;
}

export function parseArgs(args: readonly string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--')) {
      positionals.push(arg);
      continue;
    }
    if (!VALUE_FLAGS.has(arg)) throw new Error(`Unknown option ${arg}`);
    const value = args[i + 1];
    if (value === undefined) throw new Error(`${arg} requires a value`);
    flags.set(arg, value);
    i++;
  }
  return { positionals, flags };
}

function count(flags: Map<string, string>, flag: string, fallback: number): number {
  const value = flags.get(flag);
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${flag} must be a non-negative integer`);
  return Number(value);
}

function list(value: string | undefined): string[] | undefined {
  return value === undefined ? undefined : value.split(',').map((item) => item.trim()).filter(Boolean);
}

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`${name} is required\n\n${USAGE}`);
  return value;
}

export async function handleCommand(args: readonly string[]): Promise<unknown> {
  const { positionals, flags } = parseArgs(args);
  const [cmd, sub, project, repo, id] = positionals;
  const limit = count(flags, '--limit', 25);
  const start = count(flags, '--start', 0);

  if (cmd === 'repo' && sub === 'list') return commands.listRepositories(limit, start, flags.get('--project'));
  if (cmd === 'branch' && sub === 'list') {
    return commands.listBranches(required(project, 'project-key'), required(repo, 'repo-slug'), limit, start, flags.get('--filter'));
  }
  if (cmd === 'pr') {
    const projectKey = required(project, 'project-key');
    const repoSlug = required(repo, 'repo-slug');
    switch (sub) {
      case 'list':
        return commands.listPullRequests(projectKey, repoSlug, flags.get('--state') ?? 'OPEN', limit, start);
      case 'get':
        return commands.getPullRequest(projectKey, repoSlug, required(id, 'pr-id'));
      case 'create':
        return commands.createPullRequest({
          projectKey,
          repoSlug,
          sourceBranch: required(flags.get('--from'), '--from'),
          targetBranch: required(flags.get('--to'), '--to'),
          title: required(flags.get('--title'), '--title'),
          description: flags.get('--description'),
          reviewers: list(flags.get('--reviewers')),
        });
      case 'update':
        return commands.updatePullRequest(projectKey, repoSlug, required(id, 'pr-id'), {
          title: flags.get('--title'),
          description: flags.get('--description'),
          reviewers: list(flags.get('--reviewers')),
          version: flags.has('--version') ? count(flags, '--version', 0) : undefined,
        });
      case 'comment':
        return commands.addPullRequestComment(projectKey, repoSlug, required(id, 'pr-id'), required(flags.get('--text'), '--text'));
      case 'diff':
        return { diff: await commands.getPullRequestDiff(projectKey, repoSlug, required(id, 'pr-id')) };
      case 'activities':
        return commands.getPullRequestActivities(projectKey, repoSlug, required(id, 'pr-id'), limit, start);
    }
  }
  throw new Error(`Unknown command: ${[cmd, sub].filter(Boolean).join(' ')}\n\n${USAGE}`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
    console.log(USAGE);
    return;
  }
  try {
    console.log(JSON.stringify(await handleCommand(args), null, 2));
  } catch (error) {
    console.error(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }, null, 2));
    process.exitCode = 1;
  }
}

if (!process.env.VITEST) void main();
