/**
 * A client that acts for a person must never fall back to the server's API
 * key. A server app has `NORBIX_API_KEY` in its environment (or passes
 * `apiKey`); when the person's token is gone (`logout()`, or `setBearerToken`
 * with nothing) the next call has to fail as not signed in, not run with the
 * key and read everybody's records.
 *
 * Hand-written. Every call goes to a fake fetch on a fake address, and every
 * client gets its environment from `envSource` (or `vi.stubEnv`): nothing
 * leaves the process.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseFunctionEvent } from '../src/functions/index.js';
import { Norbix } from '../src/index.js';
import type { NorbixConfig } from '../src/index.js';

const baseUrl = { api: 'https://api.test', hub: 'https://hub.test' };

/** A fake gateway: `/auth` signs in, everything else answers `{}`. Records every Authorization. */
function gateway() {
  const seen: (string | null)[] = [];
  const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    seen.push(new Headers(init?.headers ?? {}).get('Authorization'));
    const body = new URL(String(input)).pathname.endsWith('/auth')
      ? { bearerToken: 'jwt_signed_in', userId: 'usr_1', sessionId: 'ss_1' }
      : {};
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, seen };
}

function client(config: NorbixConfig, env: Record<string, string | undefined> = {}) {
  const gw = gateway();
  const norbix = new Norbix(
    { projectId: 'pr_1', baseUrl, fetch: gw.fetch, ...config },
    { envSource: env },
  );
  return { norbix, seen: gw.seen };
}

/** A call that needs a sign-in. */
const read = (norbix: Norbix) => norbix.api.database.find({ collectionName: 'orders' } as never);

const last = (seen: (string | null)[]) => seen[seen.length - 1];

/** The client holds nobody's credentials: closed calls fail locally, open calls carry nothing. */
async function expectNotSignedIn(norbix: Norbix, seen: (string | null)[]) {
  const before = seen.length;
  await expect(read(norbix)).rejects.toMatchObject({ code: 'NORBIX_NOT_AUTHENTICATED' });
  expect(seen.slice(before), 'a call that needs a sign-in left the client').toEqual([]);

  // An open route still goes out, with no credentials.
  await norbix.api.auth.signIn({ userName: 'ada', password: 'secret' } as never);
  expect(seen.length).toBe(before + 1);
  expect(last(seen)).toBeNull();
  // A route where the token is optional too.
  await norbix.hub.notifications.previewSmsNotification({ hash: 'signed-link' } as never);
  expect(seen.length).toBe(before + 2);
  expect(last(seen)).toBeNull();

  expect(norbix.isAuthenticated()).toBe(false);
}

describe('a signed-out person does not use the server key', () => {
  it('key from the environment, token in options, then logout()', async () => {
    const { norbix, seen } = client({ bearerToken: 'jwt_ada' }, { NORBIX_API_KEY: 'sk_server' });
    await read(norbix);
    expect(seen).toEqual(['Bearer jwt_ada']);

    norbix.logout();
    await expectNotSignedIn(norbix, seen);
  });

  it('key in options, login(), then logout()', async () => {
    const { norbix, seen } = client({ apiKey: 'sk_server' });
    await norbix.login({ userName: 'ada', password: 'secret' });
    await read(norbix);
    expect(last(seen)).toBe('Bearer jwt_signed_in');

    norbix.logout();
    await expectNotSignedIn(norbix, seen);
  });

  it.each([
    ['undefined', undefined],
    ['an empty string', ''],
    ['null (plain JavaScript)', null as unknown as undefined],
  ])('setBearerToken(%s) on a client that holds a token', async (_name, nothing) => {
    const { norbix, seen } = client({ apiKey: 'sk_server', bearerToken: 'jwt_ada' });
    norbix.setBearerToken(nothing);
    await expectNotSignedIn(norbix, seen);

    // Signing in again works as before, and the next sign-out is the same.
    norbix.setBearerToken('jwt_grace');
    await read(norbix);
    expect(last(seen)).toBe('Bearer jwt_grace');
    norbix.setBearerToken(nothing);
    await expectNotSignedIn(norbix, seen);
  });

  it('a token from NORBIX_BEARER_TOKEN counts as held', async () => {
    const { norbix, seen } = client(
      {},
      { NORBIX_API_KEY: 'sk_server', NORBIX_BEARER_TOKEN: 'jwt_env' },
    );
    norbix.logout();
    await expectNotSignedIn(norbix, seen);
  });

  it('a token brought by refreshBearerToken counts as held', async () => {
    const seen: (string | null)[] = [];
    const fetch = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      const authorization = new Headers(init?.headers ?? {}).get('Authorization');
      seen.push(authorization);
      return new Response('{}', {
        status: authorization === 'Bearer jwt_fresh' ? 200 : 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as unknown as typeof globalThis.fetch;
    const norbix = new Norbix(
      {
        projectId: 'pr_1',
        baseUrl,
        fetch,
        apiKey: 'sk_server',
        refreshBearerToken: async () => 'jwt_fresh',
      },
      { envSource: {} },
    );
    await read(norbix);
    expect(seen).toEqual(['Bearer sk_server', 'Bearer jwt_fresh']);

    norbix.logout();
    await expect(read(norbix)).rejects.toMatchObject({ code: 'NORBIX_NOT_AUTHENTICATED' });
    expect(seen.length).toBe(2);
    expect(norbix.isAuthenticated()).toBe(false);
  });

  it('with() after a sign-out does not hand the key to the new client', async () => {
    const { norbix, seen } = client({ bearerToken: 'jwt_ada' }, { NORBIX_API_KEY: 'sk_server' });
    norbix.logout();

    const next = norbix.with({ env: 'TEST' });
    await expectNotSignedIn(next, seen);

    // A key or a token given to with() is used.
    await read(norbix.with({ apiKey: 'sk_chosen' }));
    expect(last(seen)).toBe('Bearer sk_chosen');
    await read(norbix.with({ bearerToken: 'jwt_grace' }));
    expect(last(seen)).toBe('Bearer jwt_grace');
  });

  it('the realtime, AI chat and inbox clients get no key after a sign-out', async () => {
    const { norbix, seen } = client({ bearerToken: 'jwt_ada' }, { NORBIX_API_KEY: 'sk_server' });
    await norbix.inbox().getUnreadCount();
    expect(last(seen)).toBe('Bearer jwt_ada');

    norbix.logout();
    await norbix.inbox().getUnreadCount();
    expect(last(seen)).toBeNull();
    const token = (stream: unknown) => (stream as { opts: { token?: string } }).opts.token;
    expect(token(norbix.sse())).toBeUndefined();
    expect(token(norbix.aiChat({ authId: 'auth_1' }))).toBeUndefined();
  });
});

describe('after a sign-out the app can choose a key again', () => {
  it('setApiKey() after logout() uses that key', async () => {
    const { norbix, seen } = client({ bearerToken: 'jwt_ada' }, { NORBIX_API_KEY: 'sk_env' });
    norbix.logout();
    norbix.setApiKey('sk_chosen');

    await read(norbix);
    expect(last(seen)).toBe('Bearer sk_chosen');
    expect(norbix.isAuthenticated()).toBe(true);
  });
});

describe('a key client that never held a token stays a key client', () => {
  it('logout() changes nothing', async () => {
    const { norbix, seen } = client({}, { NORBIX_API_KEY: 'sk_server' });
    norbix.logout(); // nobody was signed in

    await read(norbix);
    expect(seen).toEqual(['Bearer sk_server']);
    expect(norbix.isAuthenticated()).toBe(true);
  });

  it('setBearerToken(undefined) changes nothing', async () => {
    const { norbix, seen } = client({ apiKey: 'sk_server' });
    norbix.setBearerToken(undefined);

    await read(norbix);
    expect(seen).toEqual(['Bearer sk_server']);
    expect(norbix.isAuthenticated()).toBe(true);
  });

  // As before this fix: an empty string is stored as the token, and an empty
  // token never lets the key through.
  it('setBearerToken(an empty string) is as strict as before', async () => {
    const { norbix, seen } = client({ apiKey: 'sk_server' });
    norbix.setBearerToken('');

    await expect(read(norbix)).rejects.toMatchObject({ code: 'NORBIX_NOT_AUTHENTICATED' });
    expect(seen).toEqual([]);
    expect(norbix.isAuthenticated()).toBe(false);
  });
});

describe('the run-as client of a code-function event', () => {
  afterEach(() => vi.unstubAllEnvs());

  const envelope = (runAs?: { accessToken: string }) => ({
    specVersion: '1',
    id: 'evt_1',
    eventId: 'evt_1',
    event: 'database.record.created',
    source: 'database',
    createdOn: '2026-12-22T10:00:00Z',
    context: {
      projectId: 'pr_1',
      accountId: 'acc_1',
      environment: 'TEST',
      hubUrl: baseUrl.hub,
      apiUrl: baseUrl.api,
      ...(runAs ? { runAs } : {}),
    },
    data: {},
  });

  it('sends only the run-as token, and nothing once that token is cleared', async () => {
    vi.stubEnv('NORBIX_API_KEY', 'sk_server');
    vi.stubEnv('NORBIX_BEARER_TOKEN', 'jwt_from_env');
    const gw = gateway();
    const norbix = parseFunctionEvent(envelope({ accessToken: 'jwt_run_as' })).createClient({
      fetch: gw.fetch,
    });

    await read(norbix);
    expect(gw.seen).toEqual(['Bearer jwt_run_as']);

    norbix.logout();
    await expectNotSignedIn(norbix, gw.seen);
  });

  it('without a run-as token no client is built at all', () => {
    vi.stubEnv('NORBIX_API_KEY', 'sk_server');
    vi.stubEnv('NORBIX_BEARER_TOKEN', 'jwt_from_env');
    const event = parseFunctionEvent(envelope());

    expect(() => event.clientOptions()).toThrow(/runAs\.accessToken/);
    expect(() => event.createClient({ fetch: gateway().fetch })).toThrow(/runAs\.accessToken/);
  });
});
