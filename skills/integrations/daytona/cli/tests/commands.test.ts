import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  Daytona: vi.fn(),
  client: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    delete: vi.fn(),
    snapshot: {
      list: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    volume: {
      list: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock('@daytonaio/sdk', () => ({
  Daytona: mocks.Daytona,
  DaytonaError: class MockDaytonaError extends Error {
    statusCode?: number;
  },
}));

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
  validateCommandArgs,
} from '../src/commands';
import {
  formatOutput,
  getDaytonaClient,
  parseListLimit,
  sanitizeError,
} from '../src/client';

describe('Daytona CLI commands', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CUSTOMER_DAYTONA_API_KEY = 'customer-key';
    process.env.CUSTOMER_DAYTONA_TARGET = 'us';
    process.env.DAYTONA_API_KEY = 'platform-key';
    process.env.DAYTONA_TARGET = 'platform-target';
    mocks.Daytona.mockImplementation(() => mocks.client);
    mocks.client.get.mockResolvedValue({ id: 'resource-1', name: 'resource-1' });
    mocks.client.create.mockResolvedValue({ id: 'sandbox-1', name: 'new-sandbox' });
    mocks.client.start.mockResolvedValue(undefined);
    mocks.client.stop.mockResolvedValue(undefined);
    mocks.client.delete.mockResolvedValue(undefined);
    mocks.client.snapshot.list.mockResolvedValue({ items: [{ id: 'snapshot-1' }], total: 1 });
    mocks.client.snapshot.get.mockResolvedValue({ id: 'snapshot-1', name: 'snapshot-1' });
    mocks.client.snapshot.create.mockResolvedValue({ id: 'snapshot-2', name: 'new-snapshot' });
    mocks.client.snapshot.delete.mockResolvedValue(undefined);
    mocks.client.volume.list.mockResolvedValue([{ id: 'volume-1' }]);
    mocks.client.volume.get.mockResolvedValue({ id: 'volume-1', name: 'volume-1' });
    mocks.client.volume.create.mockResolvedValue({ id: 'volume-2', name: 'new-volume' });
    mocks.client.volume.delete.mockResolvedValue(undefined);
  });

  it('constructs the SDK with customer variables and never platform variables', () => {
    getDaytonaClient();

    expect(mocks.Daytona).toHaveBeenCalledWith({
      apiKey: 'customer-key',
      apiUrl: 'https://app.daytona.io/api',
      target: 'us',
      otelEnabled: false,
    });
  });

  it('supports bounded sandbox list and get operations', async () => {
    mocks.client.list.mockReturnValue((async function* list() {
      yield { id: 'sandbox-1' };
      yield { id: 'sandbox-2' };
      yield { id: 'sandbox-3' };
    })());

    await expect(listSandboxes({ limit: '2' })).resolves.toEqual({
      items: [{ id: 'sandbox-1' }, { id: 'sandbox-2' }],
    });
    await expect(getSandboxCommand({}, ['sandbox-1'])).resolves.toEqual({
      sandbox: { id: 'resource-1', name: 'resource-1' },
    });
  });

  it('supports sandbox create, start, stop, and delete operations', async () => {
    await expect(createSandbox({ name: 'sandbox-1', snapshot: 'base', language: 'typescript' })).resolves.toEqual({
      sandbox: { id: 'sandbox-1', name: 'new-sandbox' },
    });
    expect(mocks.client.create).toHaveBeenCalledWith(
      { name: 'sandbox-1', snapshot: 'base', language: 'typescript' },
      { timeout: 60 },
    );

    await expect(startSandbox({}, ['sandbox-1'])).resolves.toEqual({ id: 'resource-1', action: 'start', status: 'started' });
    await expect(stopSandbox({}, ['sandbox-1'])).resolves.toEqual({ id: 'resource-1', action: 'stop', status: 'stopped' });
    await expect(deleteSandbox({}, ['sandbox-1'])).resolves.toEqual({ id: 'resource-1', action: 'delete', status: 'deleted' });
    expect(mocks.client.start).toHaveBeenCalledWith({ id: 'resource-1', name: 'resource-1' }, 60);
    expect(mocks.client.stop).toHaveBeenCalledWith({ id: 'resource-1', name: 'resource-1' });
    expect(mocks.client.delete).toHaveBeenCalledWith({ id: 'resource-1', name: 'resource-1' }, 60);
  });

  it('rejects ambiguous sandbox create options', async () => {
    await expect(createSandbox({ snapshot: 'base', image: 'debian:12' }))
      .rejects.toThrow('--snapshot and --image are mutually exclusive');
    expect(mocks.client.create).not.toHaveBeenCalled();
  });

  it('supports all snapshot operations', async () => {
    await expect(listSnapshots({ limit: '1' })).resolves.toEqual({ items: [{ id: 'snapshot-1' }], total: 1 });
    await expect(getSnapshot({}, ['snapshot-1'])).resolves.toEqual({ snapshot: { id: 'snapshot-1', name: 'snapshot-1' } });
    await expect(createSnapshot({ name: 'snapshot-2', image: 'debian:12' })).resolves.toEqual({
      snapshot: { id: 'snapshot-2', name: 'new-snapshot' },
    });
    await expect(deleteSnapshot({}, ['snapshot-1'])).resolves.toEqual({ id: 'snapshot-1', action: 'delete', status: 'deleted' });
    expect(mocks.client.snapshot.create).toHaveBeenCalledWith(
      { name: 'snapshot-2', image: 'debian:12' },
      { timeout: 60 },
    );
    expect(mocks.client.snapshot.delete).toHaveBeenCalledWith({ id: 'snapshot-1', name: 'snapshot-1' });
  });

  it('supports all volume operations', async () => {
    await expect(listVolumes({ limit: '1' })).resolves.toEqual({ items: [{ id: 'volume-1' }] });
    await expect(getVolume({}, ['volume-1'])).resolves.toEqual({ volume: { id: 'volume-1', name: 'volume-1' } });
    await expect(createVolume({ name: 'volume-2' })).resolves.toEqual({
      volume: { id: 'volume-2', name: 'new-volume' },
    });
    await expect(deleteVolume({}, ['volume-1'])).resolves.toEqual({ id: 'volume-1', action: 'delete', status: 'deleted' });
    expect(mocks.client.volume.create).toHaveBeenCalledWith('volume-2');
    expect(mocks.client.volume.delete).toHaveBeenCalledWith({ id: 'volume-1', name: 'volume-1' });
  });
});

describe('Daytona CLI safety helpers', () => {
  it('rejects unknown, surplus, and ambiguous command arguments', () => {
    expect(() => validateCommandArgs('sandbox', 'create', { nmae: 'sandbox-1' }, []))
      .toThrow('Unknown option for sandbox create: --nmae');
    expect(() => validateCommandArgs('sandbox', 'delete', {}, ['one', 'two']))
      .toThrow('Too many positional arguments for sandbox delete');
    expect(() => validateCommandArgs('sandbox', 'delete', { id: 'one' }, ['two']))
      .toThrow('--id cannot be combined with a positional resource name');
  });

  it('enforces list bounds', () => {
    expect(parseListLimit(undefined)).toBe(20);
    expect(parseListLimit('50')).toBe(50);
    expect(() => parseListLimit('51')).toThrow('limit must be an integer');
  });

  it('removes credential-shaped fields and bounds output', () => {
    const output = formatOutput({
      apiKey: 'customer-key',
      env: { CUSTOMER_DAYTONA_API_KEY: 'customer-key' },
      id: 'resource-1',
    });
    expect(output).toContain('resource-1');
    expect(output).not.toContain('customer-key');
  });

  it('returns operation-specific sanitized errors', () => {
    expect(sanitizeError(new Error('provider included customer-key'), 'sandbox get')).toEqual({
      error: 'Daytona sandbox get failed',
    });
  });
});
