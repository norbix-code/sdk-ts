import { afterEach, describe, expect, it, vi } from 'vitest';

import { COLLECTION_EXPORT_SETTLED_STATUSES, NorbixTimeoutError } from '../../src/index.js';
import type { CodeMashHub2 } from '../../src/types/hub2.dtos.js';
import { makeClient } from '../_helpers.js';

/**
 * Database list export (gateway feat/records-export): the four Hub routes
 * under /database/collections/{collectionName}/exports, and the hand-written
 * helpers `waitForExport` / `exportRecords` (create, then read the run until
 * Completed or Failed). Hand-written, so a regeneration of the per-module
 * tests keeps it. Every call goes to a mock fetch.
 */
const EXPORT_ID = 'exp_4xQm2Rk7TzVbN1cLp9WsAe';
const BASE = 'https://hub.norbix.io/v2/database/collections/orders/exports';

function sent(mock: ReturnType<typeof makeClient>['mock']) {
  const call = mock.lastCall!;
  const url = new URL(call.url);
  return {
    verb: call.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams.entries()),
    body: call.body === undefined ? undefined : (JSON.parse(call.body) as Record<string, unknown>),
  };
}

function exp(status: string, extra: Partial<CodeMashHub2.CollectionExportDto> = {}) {
  return {
    id: EXPORT_ID,
    schema: { schemaId: 'sch_1', schemaName: 'orders', databaseIntegrationId: 'int_1' },
    format: 'csv',
    scope: 'all',
    status,
    totalExported: 0,
    createdOn: '2026-12-09T10:00:00Z',
    ...extra,
  } as CodeMashHub2.CollectionExportDto;
}

/**
 * A fetch that answers the create with the id, and each read with the next
 * run of the list (the last one repeats). Records "VERB url" and bodies.
 */
function sequence(runs: CodeMashHub2.CollectionExportDto[]) {
  const calls: { line: string; body?: Record<string, unknown> }[] = [];
  let reads = 0;
  const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const url = typeof input === 'string' ? input : input.toString();
    calls.push({
      line: `${method} ${url}`,
      body:
        typeof init?.body === 'string'
          ? (JSON.parse(init.body) as Record<string, unknown>)
          : undefined,
    });
    const answer =
      method === 'POST' ? { id: EXPORT_ID } : { result: runs[Math.min(reads++, runs.length - 1)] };
    return new Response(JSON.stringify(answer), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  return { fetch: fetchImpl, calls };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('hub.database export routes', () => {
  it('createCollectionExport: POST with the collection in the path, the rest in the body', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.database.createCollectionExport({
      collectionName: 'orders',
      format: 'json',
      filter: '{"status":"paid"}',
      contactId: 'ct_1',
    });
    const { verb, path, body } = sent(mock);
    expect(verb).toBe('POST');
    expect(path).toBe('/v2/database/collections/orders/exports');
    expect(body).toMatchObject({ format: 'json', filter: '{"status":"paid"}', contactId: 'ct_1' });
    expect(body && 'collectionName' in body).toBe(false);
  });

  it('getCollectionExports: GET the list with the paging in the query', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.database.getCollectionExports({ collectionName: 'orders', pageSize: 10 });
    const { verb, path, query } = sent(mock);
    expect(verb).toBe('GET');
    expect(path).toBe('/v2/database/collections/orders/exports');
    expect(query).toMatchObject({ pageSize: '10' });
    expect('collectionName' in query).toBe(false);
  });

  it('getCollectionExport: GET one run by its id (lower-case {id} in the route)', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.database.getCollectionExport({ collectionName: 'orders', id: EXPORT_ID });
    const { verb, path, query } = sent(mock);
    expect(verb).toBe('GET');
    expect(path).toBe(`/v2/database/collections/orders/exports/${EXPORT_ID}`);
    expect('id' in query).toBe(false);
    expect('collectionName' in query).toBe(false);
  });

  it('deleteCollectionExport: DELETE one run by its id', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.database.deleteCollectionExport({ collectionName: 'orders', id: EXPORT_ID });
    const { verb, path } = sent(mock);
    expect(verb).toBe('DELETE');
    expect(path).toBe(`/v2/database/collections/orders/exports/${EXPORT_ID}`);
  });
});

describe('hub.database.exportRecords / waitForExport', () => {
  it('settles on Completed and Failed', () => {
    expect(COLLECTION_EXPORT_SETTLED_STATUSES).toEqual(['Completed', 'Failed']);
  });

  it('creates the run, reads it until Completed and returns the last read with downloadUrl', async () => {
    vi.useFakeTimers();
    const mock = sequence([
      exp('Created'),
      exp('Processing', { totalExported: 500 }),
      exp('Completed', { totalExported: 1200, downloadUrl: 'https://files.example/x.csv' }),
    ]);
    const { norbix } = makeClient({ fetch: mock.fetch });
    const progress: number[] = [];

    const pending = norbix.hub.database.exportRecords('orders', {
      filter: { status: 'paid' },
      pollMs: 250,
      onProgress: (run) => progress.push(run.totalExported),
    });
    await vi.advanceTimersByTimeAsync(500);
    const result = await pending;

    expect(mock.calls.map((c) => c.line)).toEqual([
      `POST ${BASE}`,
      `GET ${BASE}/${EXPORT_ID}`,
      `GET ${BASE}/${EXPORT_ID}`,
      `GET ${BASE}/${EXPORT_ID}`,
    ]);
    // A filter object is sent as its JSON string.
    expect(mock.calls[0]!.body).toMatchObject({ filter: '{"status":"paid"}' });
    expect(result.status).toBe('Completed');
    expect(result.downloadUrl).toBe('https://files.example/x.csv');
    expect(progress).toEqual([0, 500, 1200]);
  });

  it('returns a Failed run with its reason instead of throwing', async () => {
    const mock = sequence([exp('Failed', { failureReason: 'Files module is off' })]);
    const { norbix } = makeClient({ fetch: mock.fetch });

    const result = await norbix.hub.database.exportRecords('orders', { format: 'json' });

    expect(mock.calls[0]!.body).toMatchObject({ format: 'json' });
    expect(result.status).toBe('Failed');
    expect(result.failureReason).toBe('Files module is off');
  });

  it('throws NorbixTimeoutError with the last run when the time is up', async () => {
    vi.useFakeTimers();
    const mock = sequence([exp('Processing', { totalExported: 7 })]);
    const { norbix } = makeClient({ fetch: mock.fetch });

    const pending = norbix.hub.database.waitForExport('orders', EXPORT_ID, {
      timeoutMs: 1_000,
      pollMs: 400,
    });
    const caught = pending.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1_000);
    const error = await caught;

    expect(error).toBeInstanceOf(NorbixTimeoutError);
    expect(
      ((error as NorbixTimeoutError).raw as CodeMashHub2.CollectionExportDto).totalExported,
    ).toBe(7);
    // reads at 0, 400, 800 and the last one at 1 000 ms
    expect(mock.calls).toHaveLength(4);
  });
});
