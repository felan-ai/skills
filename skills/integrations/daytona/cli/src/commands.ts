import type { Daytona } from '@daytonaio/sdk';
import {
  getDaytonaClient,
  OPERATION_TIMEOUT_SECONDS,
  parseListLimit,
  withTimeout,
} from './client';

export type CommandOptions = Record<string, string | boolean>;

const COMMAND_RULES = {
  'sandbox list': { options: ['limit'], maxPositionals: 0 },
  'sandbox get': { options: ['id'], maxPositionals: 1 },
  'sandbox create': { options: ['name', 'snapshot', 'image', 'language'], maxPositionals: 0 },
  'sandbox start': { options: ['id'], maxPositionals: 1 },
  'sandbox stop': { options: ['id'], maxPositionals: 1 },
  'sandbox delete': { options: ['id'], maxPositionals: 1 },
  'snapshot list': { options: ['limit'], maxPositionals: 0 },
  'snapshot get': { options: ['id'], maxPositionals: 1 },
  'snapshot create': { options: ['name', 'image'], maxPositionals: 0 },
  'snapshot delete': { options: ['id'], maxPositionals: 1 },
  'volume list': { options: ['limit'], maxPositionals: 0 },
  'volume get': { options: ['id'], maxPositionals: 1 },
  'volume create': { options: ['name'], maxPositionals: 0 },
  'volume delete': { options: ['id'], maxPositionals: 1 },
} as const;

export function validateCommandArgs(
  resource: string,
  operation: string,
  options: CommandOptions,
  positionals: string[],
): void {
  const command = `${resource} ${operation}`;
  const rule = COMMAND_RULES[command as keyof typeof COMMAND_RULES];
  if (!rule) throw new Error(`Unknown Daytona command: ${command}`);

  const allowedOptions = rule.options as readonly string[];
  const unknownOption = Object.keys(options).find((name) => !allowedOptions.includes(name));
  if (unknownOption) throw new Error(`Unknown option for ${command}: --${unknownOption}`);
  if (positionals.length > rule.maxPositionals) {
    throw new Error(`Too many positional arguments for ${command}`);
  }
  if (typeof options.id === 'string' && positionals.length > 0) {
    throw new Error('--id cannot be combined with a positional resource name');
  }
}

function option(options: CommandOptions, name: string): string | undefined {
  const value = options[name];
  return typeof value === 'string' ? value : undefined;
}

function requiredOption(options: CommandOptions, name: string): string {
  const value = option(options, name)?.trim();
  if (!value) throw new Error(`--${name} is required`);
  return value;
}

function resourceName(options: CommandOptions, positional: string[]): string {
  const value = option(options, 'id')?.trim() || positional[0]?.trim();
  if (!value) throw new Error('--id or a resource name is required');
  return value;
}

async function getSandbox(client: Daytona, options: CommandOptions, positional: string[]) {
  return withTimeout(client.get(resourceName(options, positional)), 'sandbox get');
}

export async function listSandboxes(options: CommandOptions): Promise<unknown> {
  const limit = parseListLimit(option(options, 'limit'));
  const client = getDaytonaClient();
  const items: unknown[] = [];
  for await (const sandbox of client.list({ limit })) {
    items.push(sandbox);
    if (items.length >= limit) break;
  }
  return { items };
}

export async function getSandboxCommand(options: CommandOptions, positional: string[]): Promise<unknown> {
  return { sandbox: await getSandbox(getDaytonaClient(), options, positional) };
}

export async function createSandbox(options: CommandOptions): Promise<unknown> {
  const params: Record<string, unknown> = {};
  const name = option(options, 'name')?.trim();
  const snapshot = option(options, 'snapshot')?.trim();
  const image = option(options, 'image')?.trim();
  const language = option(options, 'language')?.trim();
  if (snapshot && image) throw new Error('--snapshot and --image are mutually exclusive');
  if (name) params.name = name;
  if (snapshot) params.snapshot = snapshot;
  if (language) params.language = language;
  if (image) params.image = image;

  const client = getDaytonaClient();
  const sandbox = await withTimeout(
    client.create(params as never, { timeout: OPERATION_TIMEOUT_SECONDS }),
    'sandbox create',
  );
  return { sandbox };
}

export async function startSandbox(options: CommandOptions, positional: string[]): Promise<unknown> {
  const client = getDaytonaClient();
  const sandbox = await getSandbox(client, options, positional);
  await withTimeout(client.start(sandbox, OPERATION_TIMEOUT_SECONDS), 'sandbox start');
  return { id: sandbox.id, action: 'start', status: 'started' };
}

export async function stopSandbox(options: CommandOptions, positional: string[]): Promise<unknown> {
  const client = getDaytonaClient();
  const sandbox = await getSandbox(client, options, positional);
  await withTimeout(client.stop(sandbox), 'sandbox stop');
  return { id: sandbox.id, action: 'stop', status: 'stopped' };
}

export async function deleteSandbox(options: CommandOptions, positional: string[]): Promise<unknown> {
  const client = getDaytonaClient();
  const sandbox = await getSandbox(client, options, positional);
  await withTimeout(client.delete(sandbox, OPERATION_TIMEOUT_SECONDS), 'sandbox delete');
  return { id: sandbox.id, action: 'delete', status: 'deleted' };
}

export async function listSnapshots(options: CommandOptions): Promise<unknown> {
  const limit = parseListLimit(option(options, 'limit'));
  const result = await withTimeout(getDaytonaClient().snapshot.list(1, limit), 'snapshot list');
  return { ...result, items: result.items.slice(0, limit) };
}

export async function getSnapshot(options: CommandOptions, positional: string[]): Promise<unknown> {
  return { snapshot: await withTimeout(getDaytonaClient().snapshot.get(resourceName(options, positional)), 'snapshot get') };
}

export async function createSnapshot(options: CommandOptions): Promise<unknown> {
  const name = requiredOption(options, 'name');
  const image = requiredOption(options, 'image');
  const snapshot = await withTimeout(
    getDaytonaClient().snapshot.create({ name, image }, { timeout: OPERATION_TIMEOUT_SECONDS }),
    'snapshot create',
  );
  return { snapshot };
}

export async function deleteSnapshot(options: CommandOptions, positional: string[]): Promise<unknown> {
  const service = getDaytonaClient().snapshot;
  const snapshot = await withTimeout(service.get(resourceName(options, positional)), 'snapshot get');
  await withTimeout(service.delete(snapshot), 'snapshot delete');
  return { id: snapshot.id, action: 'delete', status: 'deleted' };
}

export async function listVolumes(options: CommandOptions): Promise<unknown> {
  const limit = parseListLimit(option(options, 'limit'));
  const volumes = await withTimeout(getDaytonaClient().volume.list(), 'volume list');
  return { items: volumes.slice(0, limit) };
}

export async function getVolume(options: CommandOptions, positional: string[]): Promise<unknown> {
  return { volume: await withTimeout(getDaytonaClient().volume.get(resourceName(options, positional)), 'volume get') };
}

export async function createVolume(options: CommandOptions): Promise<unknown> {
  const name = requiredOption(options, 'name');
  return { volume: await withTimeout(getDaytonaClient().volume.create(name), 'volume create') };
}

export async function deleteVolume(options: CommandOptions, positional: string[]): Promise<unknown> {
  const service = getDaytonaClient().volume;
  const volume = await withTimeout(service.get(resourceName(options, positional)), 'volume get');
  await withTimeout(service.delete(volume), 'volume delete');
  return { id: volume.id, action: 'delete', status: 'deleted' };
}
