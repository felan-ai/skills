import {
  formatOutput,
  getError,
  getErrorEvents,
  getResource,
  listErrors,
  listResource,
  parseListLimit,
  parseOffset,
  queryHogQL,
  queryLogs,
  sanitizeError,
} from './client';
import { parseRowLimit, validateHogQL } from './query';

export const HELP = `posthog-cli — bounded read-only customer PostHog CLI

Usage:
  posthog-cli query --hogql <query> [--row-limit N]
  posthog-cli logs query --service <name> [--severity <levels>] [--search <text>] [--start-time <time>] [--end-time <time>] [--limit N]
  posthog-cli logs alerts list [--limit N] [--offset N]
  posthog-cli logs alerts get --id <id>
  posthog-cli errors list [--start-time <time>] [--end-time <time>] [--status <status>] [--search <text>] [--limit N] [--offset N]
  posthog-cli errors get --id <id> [--start-time <time>] [--end-time <time>]
  posthog-cli errors events --id <id> [--start-time <time>] [--end-time <time>] [--include <groups>] [--limit N]
  posthog-cli dashboards list|get ...
  posthog-cli insights list|get ...

Environment:
  CUSTOMER_POSTHOG_ACCESS_TOKEN  Customer OAuth access token
  CUSTOMER_POSTHOG_SUBDOMAIN     us, us.i, eu, or eu.i
  CUSTOMER_POSTHOG_PROJECT_ID    Selected numeric PostHog project ID

HogQL allows one SELECT or WITH statement; its wrapped result is limited to 100 rows.
Logs cover at most seven days and 1,000 entries; REST lists return at most 100 items.
Logs require one service; severity accepts comma-separated trace,debug,info,warn,error,fatal.
Requests time out after eight seconds. Provider responses and CLI output are limited to 128 KiB.
Only fixed read operations are available; there is no generic request, mutation, ingest, or export command.`;

type Values = Record<string, string>;

function parseOptions(args: string[]): { positional: string[]; options: Values } {
  const positional: string[] = [];
  const options = Object.create(null) as Values;
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (!value.startsWith('--')) { positional.push(value); continue; }
    const equals = value.indexOf('=');
    const key = value.slice(2, equals < 0 ? undefined : equals);
    if (!key || Object.prototype.hasOwnProperty.call(options, key)) throw new Error(`Duplicate or invalid option: ${value}`);
    if (equals >= 0) {
      options[key] = value.slice(equals + 1);
      continue;
    }
    const optionValue = args[index + 1];
    if (optionValue === undefined || optionValue.startsWith('--')) throw new Error(`--${key} requires a value`);
    options[key] = optionValue;
    index += 1;
  }
  return { positional, options };
}

function allow(options: Values, names: readonly string[]): void {
  for (const key of Object.keys(options)) if (!names.includes(key)) throw new Error(`Unknown option: --${key}`);
}

function requiredId(options: Values): string {
  if (!options.id) throw new Error('--id is required');
  return options.id;
}

export async function runCommand(args: string[]): Promise<unknown> {
  const { positional, options } = parseOptions(args);
  if (positional.length === 1 && positional[0] === 'query') {
    allow(options, ['hogql', 'row-limit']);
    const query = validateHogQL(options.hogql);
    parseRowLimit(options['row-limit']);
    return queryHogQL(query, options['row-limit']);
  }
  if (positional[0] === 'logs' && positional[1] === 'query' && positional.length === 2) {
    allow(options, ['service', 'severity', 'search', 'start-time', 'end-time', 'limit']);
    return queryLogs(options.service ?? '', options['start-time'], options['end-time'], options.limit, options.severity, options.search);
  }
  if (positional[0] === 'logs' && positional[1] === 'alerts' && positional.length === 3) {
    const operation = positional[2];
    if (operation === 'list') {
      allow(options, ['limit', 'offset']);
      return listResource('alerts', parseListLimit(options.limit), parseOffset(options.offset));
    }
    if (operation === 'get') {
      allow(options, ['id']);
      return getResource('alerts', requiredId(options));
    }
    throw new Error('Unknown logs alerts operation');
  }
  if (positional[0] === 'errors' && positional.length === 2) {
    const operation = positional[1];
    if (operation === 'list') {
      allow(options, ['start-time', 'end-time', 'status', 'search', 'limit', 'offset']);
      return listErrors({
        startTime: options['start-time'], endTime: options['end-time'], status: options.status,
        search: options.search, limit: parseListLimit(options.limit), offset: parseOffset(options.offset),
      });
    }
    if (operation === 'get') {
      allow(options, ['id', 'start-time', 'end-time']);
      return getError(requiredId(options), options['start-time'], options['end-time']);
    }
    if (operation === 'events') {
      allow(options, ['id', 'start-time', 'end-time', 'include', 'limit']);
      return getErrorEvents(requiredId(options), options['start-time'], options['end-time'], options.include, options.limit);
    }
    throw new Error('Unknown errors operation');
  }
  if (['dashboards', 'insights'].includes(positional[0]) && positional.length === 2) {
    const resource = positional[0] as 'dashboards' | 'insights';
    if (positional[1] === 'list') {
      allow(options, ['limit', 'offset']);
      return listResource(resource, parseListLimit(options.limit), parseOffset(options.offset));
    }
    if (positional[1] === 'get') {
      allow(options, ['id']);
      return getResource(resource, requiredId(options));
    }
    throw new Error(`Unknown ${resource} operation`);
  }
  throw new Error('Unknown command. Use --help for usage.');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    process.stdout.write(`${HELP}\n`);
    return;
  }
  try {
    process.stdout.write(formatOutput(await runCommand(args)));
  } catch (error) {
    process.stderr.write(`${JSON.stringify(sanitizeError(error, args[0] ?? 'command'))}\n`);
    process.exitCode = 1;
  }
}

if (process.env.NODE_ENV !== 'test') void main();
