/**
 * CLI entrypoint for Jira Server / Data Center. Prints JSON.
 */

import { writeFileSync } from 'fs';
import { resolve } from 'path';
import * as commands from './commands';

const USAGE = `Jira Server / Data Center CLI

Usage:
  issue search <jql> [--fields FIELDS] [--max-results N] [--start-at N]
  issue get <key-or-url> [--fields FIELDS]
  issue create <project-key> <issue-type> <summary> [<description>] [--fields JSON]
  issue update <key-or-url> --fields JSON
  issue comment add <key-or-url> <body>
  issue transitions <key-or-url>
  issue transition <key-or-url> <transition-id-or-name> [--fields JSON]
  project list
  field list
  version list <project-key>
  attachment download <attachment-content-url-or-path> <output-file>

Environment:
  JIRA_BASE_URL   Jira address reachable from this workspace (may be a private endpoint)
  JIRA_AUTH_TYPE  "pat" or "basic"; defaults to "pat" when JIRA_PAT is set
  JIRA_PAT        Personal access token for "pat"
  JIRA_USERNAME, JIRA_PASSWORD  Credentials for "basic"
`;

const VALUE_FLAGS = new Set(['--fields', '--max-results', '--start-at']);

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

function required(value: string | undefined, name: string): string {
  if (!value?.trim()) throw new Error(`${name} is required\n\n${USAGE}`);
  return value;
}

function count(flags: Map<string, string>, flag: string, fallback: number): number {
  const value = flags.get(flag);
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${flag} must be a non-negative integer`);
  return Number(value);
}

function fieldsObject(flags: Map<string, string>): Record<string, unknown> | undefined {
  const raw = flags.get('--fields');
  if (raw === undefined) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('--fields must be a JSON object');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('--fields must be a JSON object');
  return parsed as Record<string, unknown>;
}

export async function handleCommand(args: readonly string[]): Promise<unknown> {
  const { positionals, flags } = parseArgs(args);
  const [cmd, sub, ...rest] = positionals;

  if (cmd === 'issue') {
    switch (sub) {
      case 'search':
        return commands.searchIssues(
          required(rest[0], 'jql'),
          flags.get('--fields'),
          count(flags, '--max-results', 20),
          count(flags, '--start-at', 0),
        );
      case 'get':
        return commands.getIssue(required(rest[0], 'key-or-url'), flags.get('--fields'));
      case 'create':
        return commands.createIssue({
          project: { key: required(rest[0], 'project-key') },
          issuetype: { name: required(rest[1], 'issue-type') },
          summary: required(rest[2], 'summary'),
          ...(rest[3] !== undefined ? { description: rest[3] } : {}),
          ...fieldsObject(flags),
        });
      case 'update': {
        const fields = fieldsObject(flags);
        if (!fields) throw new Error('--fields JSON is required');
        await commands.updateIssue(required(rest[0], 'key-or-url'), fields);
        return { status: 'updated' };
      }
      case 'comment':
        if (rest[0] !== 'add') break;
        return commands.addComment(required(rest[1], 'key-or-url'), required(rest[2], 'body'));
      case 'transitions':
        return commands.getTransitions(required(rest[0], 'key-or-url'));
      case 'transition':
        await commands.transitionIssue(required(rest[0], 'key-or-url'), required(rest[1], 'transition'), fieldsObject(flags));
        return { status: 'transitioned' };
    }
  }
  if (cmd === 'project' && sub === 'list') return commands.listProjects();
  if (cmd === 'field' && sub === 'list') return commands.listFields();
  if (cmd === 'version' && sub === 'list') return commands.listVersions(required(rest[0], 'project-key'));
  if (cmd === 'attachment' && sub === 'download') {
    const outputFile = required(rest[1], 'output-file');
    const buffer = await commands.downloadAttachment(required(rest[0], 'attachment'));
    writeFileSync(resolve(outputFile), buffer);
    return { status: 'downloaded', file: outputFile, bytes: buffer.length };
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
