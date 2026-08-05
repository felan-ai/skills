import {
  createSandbox,
  createSnapshot,
  createVolume,
  deleteSandbox,
  deleteSnapshot,
  deleteVolume,
  getSandboxCommand,
  getSnapshot,
  getVolume,
  listSandboxes,
  listSnapshots,
  listVolumes,
  startSandbox,
  stopSandbox,
  type CommandOptions,
  validateCommandArgs,
} from './commands';
import { formatOutput, sanitizeError } from './client';

export const HELP = `
daytona-cli — bounded Daytona Cloud control-plane CLI

Usage:
  daytona-cli <resource> <operation> [options]

Resources and operations:
  sandbox list|get|create|start|stop|delete
  snapshot list|get|create|delete
  volume list|get|create|delete

Common options:
  --id <id-or-name>       Sandbox id/name, snapshot name, or volume name
  --limit <1-50>          Maximum list results (default: 20)

Sandbox create:
  --name <name>           Optional sandbox name
  --snapshot <name>       Snapshot to use
  --image <image>         Image to use
  --language <language>   Optional execution language

Snapshot create:
  --name <name>           Snapshot name (required)
  --image <image>         Image name (required)

Volume create:
  --name <name>           Volume name (required)

Environment:
  CUSTOMER_DAYTONA_API_KEY       Customer Daytona API key (required)
  CUSTOMER_DAYTONA_TARGET        Optional customer target/region (default: eu)

The CLI never reads Felan's platform DAYTONA_* variables and never accepts credentials as arguments.
`.trim();

function parseArgs(args: string[]): { positional: string[]; options: CommandOptions } {
  const positional: string[] = [];
  const options: CommandOptions = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (Object.prototype.hasOwnProperty.call(options, key)) {
      throw new Error(`Duplicate option: --${key}`);
    }
    const next = args[index + 1];
    if (next && !next.startsWith('--')) {
      options[key] = next;
      index += 1;
    } else {
      throw new Error(`--${key} requires a value`);
    }
  }
  return { positional, options };
}

export async function runCommand(args: string[]): Promise<unknown> {
  const { positional, options } = parseArgs(args);
  const [resource, operation, ...resourceArgs] = positional;
  if (!resource || !operation) throw new Error(HELP);
  validateCommandArgs(resource, operation, options, resourceArgs);

  if (resource === 'sandbox') {
    if (operation === 'list') return listSandboxes(options);
    if (operation === 'get') return getSandboxCommand(options, resourceArgs);
    if (operation === 'create') return createSandbox(options);
    if (operation === 'start') return startSandbox(options, resourceArgs);
    if (operation === 'stop') return stopSandbox(options, resourceArgs);
    if (operation === 'delete') return deleteSandbox(options, resourceArgs);
  }
  if (resource === 'snapshot') {
    if (operation === 'list') return listSnapshots(options);
    if (operation === 'get') return getSnapshot(options, resourceArgs);
    if (operation === 'create') return createSnapshot(options);
    if (operation === 'delete') return deleteSnapshot(options, resourceArgs);
  }
  if (resource === 'volume') {
    if (operation === 'list') return listVolumes(options);
    if (operation === 'get') return getVolume(options, resourceArgs);
    if (operation === 'create') return createVolume(options);
    if (operation === 'delete') return deleteVolume(options, resourceArgs);
  }
  throw new Error(`Unknown Daytona command: ${resource} ${operation}`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--version')) {
    process.stdout.write('0.1.0\n');
    return;
  }
  if (args.length === 0 || args.includes('--help')) {
    process.stdout.write(`${HELP}\n`);
    return;
  }

  try {
    process.stdout.write(formatOutput(await runCommand(args)));
  } catch (error) {
    process.stderr.write(`${JSON.stringify(sanitizeError(error, args.slice(0, 2).join(' ')))}\n`);
    process.exitCode = 1;
  }
}

void main();
