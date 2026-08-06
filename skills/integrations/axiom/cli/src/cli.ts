import {
  formatOutput,
  getResource,
  listDatasets,
  listResource,
  parseListLimit,
  parseOffset,
  runQuery,
  sanitizeError,
  type AxiomResource,
} from './client';

export const HELP = `
axiom-cli — bounded read-only customer Axiom CLI

Usage:
  axiom-cli datasets list [--limit N] [--offset N]
  axiom-cli query --dataset <name> --apl <query> [--start-time <time>] [--end-time <time>] [--result-limit N]
  axiom-cli <resource> list [--limit N] [--offset N]
  axiom-cli <resource> get --id <id-or-view-name>

Resources:
  dashboards list / dashboards get       List and inspect dashboards
  monitors list / monitors get          List and inspect monitors
  saved-queries list / get              List and inspect saved APL queries
  views list / views get                List views and inspect one by its returned name
  notifiers list / notifiers get        List and inspect notifiers

Environment:
  CUSTOMER_AXIOM_API_TOKEN       Customer Axiom API token (required)
  CUSTOMER_AXIOM_EDGE_SUBDOMAIN  Approved regional edge subdomain (required)

Bounds:
  Lists return at most 100 items; queries use at most a 7-day range, 16 KiB APL, and 1,000 results.
  The CLI has no arbitrary URL, method, path, header, ingest, or mutation operation.
`.trim();

type OptionValues = Record<string, string>;

function parseArgs(args: string[]): { positional: string[]; options: OptionValues } {
  const positional: string[] = [];
  const options: OptionValues = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (!name || Object.prototype.hasOwnProperty.call(options, name)) {
      throw new Error(`Duplicate or invalid option: ${arg}`);
    }
    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`--${name} requires a value`);
    }
    options[name] = value;
    index += 1;
  }
  return { positional, options };
}

function assertOptions(options: OptionValues, allowed: readonly string[]): void {
  const allowedSet = new Set(allowed);
  for (const name of Object.keys(options)) {
    if (!allowedSet.has(name)) throw new Error(`Unknown option: --${name}`);
  }
}

function requireId(options: OptionValues): string {
  const id = options.id?.trim();
  if (!id) throw new Error('--id is required');
  if (id.length > 256 || /[\u0000\r\n]/.test(id)) throw new Error('--id is invalid');
  return id;
}

function isResource(value: string): value is AxiomResource {
  return ['dashboards', 'monitors', 'saved-queries', 'views', 'notifiers'].includes(value);
}

export async function runCommand(args: string[]): Promise<unknown> {
  const { positional, options } = parseArgs(args);
  if (positional[0] === 'query') {
    if (positional.length !== 1) throw new Error('query does not accept positional arguments');
    assertOptions(options, ['dataset', 'apl', 'start-time', 'end-time', 'result-limit']);
    return runQuery(
      options.dataset,
      options.apl,
      options['start-time'],
      options['end-time'],
      options['result-limit'],
    );
  }

  if (positional.length !== 2) throw new Error('A resource and list/get operation are required');
  const [resource, operation] = positional;
  if (resource === 'datasets') {
    if (operation !== 'list') throw new Error('datasets only supports list');
    assertOptions(options, ['limit', 'offset']);
    return listDatasets(parseListLimit(options.limit), parseOffset(options.offset));
  }
  if (!isResource(resource)) throw new Error(`Unknown resource: ${resource}`);
  if (operation === 'list') {
    assertOptions(options, ['limit', 'offset']);
    return listResource(resource, parseListLimit(options.limit), parseOffset(options.offset));
  }
  if (operation === 'get') {
    assertOptions(options, ['id']);
    return getResource(resource, requireId(options));
  }
  throw new Error(`Unknown ${resource} operation: ${operation}`);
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
