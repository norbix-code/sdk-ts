/**
 * Social sign-in ending in the native cookie session (gateway `mode`,
 * docs/tasks/social-cookie-sessions.md): `api.auth.exchangeSocialCodeForSession`
 * (server form), `exchangeSocialCodeForBrowserSession` and
 * `completeSocialSignInToBrowserSession` (browser form),
 * `signInWithIdTokenForSession`. `exchangeSocialCode` keeps the token.
 *
 * Hand-written: the generated module tests are refreshed by
 * `npm run generate-endpoints` and would lose these.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Norbix } from '../src/index.js';
import type { NorbixConfig, NorbixError } from '../src/index.js';

import { createMockFetch } from './_helpers.js';
import type { MockFetchOptions } from './_helpers.js';

const SESSION = 'Jorj9XCD0MRB2tNlhvI7';
const baseUrl = { api: 'https://api.test', hub: 'https://hub.test' };

function client(config: Partial<NorbixConfig> = {}, mockOpts: MockFetchOptions = { body: {} }) {
  const mock = createMockFetch(mockOpts);
  const norbix = new Norbix(
    { projectId: 'pr_1', baseUrl, apiVersion: 'v3', fetch: mock.fetch, ...config },
    { envSource: {} },
  );
  return { norbix, mock };
}

function initOf(mock: ReturnType<typeof createMockFetch>): RequestInit {
  return vi.mocked(mock.fetch).mock.calls.at(-1)![1]!;
}

const rejected = (p: Promise<unknown>) =>
  p.then(
    () => {
      throw new Error('expected the call to fail');
    },
    (e: unknown) => e as NorbixError,
  );

const sessionAnswer = {
  sessionId: SESSION,
  userId: 'usr_1',
  displayName: 'Anna',
  expiresAt: '2027-01-03T10:00:00Z',
  meta: { credentialVersion: 'v7' },
};

describe('api.auth.exchangeSocialCodeForSession (server form)', () => {
  it('asks for mode session and answers the session id and public user data, no JWT', async () => {
    const { norbix, mock } = client({ auth: { type: 'none' } }, { body: sessionAnswer });
    const result = await norbix.api.auth.exchangeSocialCodeForSession('google', 'c1', {
      codeVerifier: 'v'.repeat(43),
    });

    expect(result).toEqual({
      sessionId: SESSION,
      userId: 'usr_1',
      displayName: 'Anna',
      expiresAt: '2027-01-03T10:00:00Z',
      credentialVersion: 'v7',
    });
    expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/google/exchange');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      code: 'c1',
      codeVerifier: 'v'.repeat(43),
      mode: 'session',
    });
  });

  it('sends no cookie and no token, also from a session or token client', async () => {
    const fromSession = client(
      { auth: { type: 'session', sessionId: 'previous' } },
      { body: sessionAnswer },
    );
    await fromSession.norbix.api.auth.exchangeSocialCodeForSession('google', 'c1');
    expect(fromSession.mock.lastCall!.headers.has('cookie')).toBe(false);
    expect(initOf(fromSession.mock).credentials).toBe('omit');

    const fromToken = client(
      { bearerToken: 'jwt', defaultHeaders: { Cookie: 'ss-id=ambient' } },
      { body: sessionAnswer },
    );
    await fromToken.norbix.api.auth.exchangeSocialCodeForSession('google', 'c1');
    expect(fromToken.mock.lastCall!.headers.has('authorization')).toBe(false);
    expect(fromToken.mock.lastCall!.headers.has('cookie')).toBe(false);
  });

  it('a JWT in the answer is dropped; no session id is an error (an older gateway)', async () => {
    const extra = client(
      { auth: { type: 'none' } },
      {
        body: { ...sessionAnswer, bearerToken: 'a.b.c' },
      },
    );
    const result = await extra.norbix.api.auth.exchangeSocialCodeForSession('google', 'c1');
    expect(JSON.stringify(result)).not.toContain('a.b.c');

    const old = client(
      { auth: { type: 'none' } },
      {
        body: { bearerToken: 'a.b.c', userId: 'usr_1' },
      },
    );
    const error = await rejected(old.norbix.api.auth.exchangeSocialCodeForSession('google', 'c1'));
    expect(error.code).toBe('NORBIX_NO_SESSION');
  });

  it('the answered id works as a session client and signOut ends it', async () => {
    const { norbix: anon } = client({ auth: { type: 'none' } }, { body: sessionAnswer });
    const { sessionId } = await anon.api.auth.exchangeSocialCodeForSession('google', 'c1');

    const { norbix: user, mock } = client({ auth: { type: 'session', sessionId } }, { body: {} });
    await user.api.auth.signOut();
    expect(mock.lastCall!.url).toBe('https://api.test/v3/auth/logout');
    expect(mock.lastCall!.headers.get('cookie')).toBe(`ss-id=${SESSION}`);
  });

  it('a refusal keeps the gateway code (e.g. a used code)', async () => {
    const { norbix } = client(
      { auth: { type: 'none' } },
      {
        status: 400,
        body: {
          responseStatus: {
            isSuccess: false,
            errors: [{ errorCode: 'CM-ERRORS-MEMBERSHIP-051', message: 'used' }],
          },
        },
      },
    );
    const error = await rejected(norbix.api.auth.exchangeSocialCodeForSession('google', 'c1'));
    expect(error.code).toBe('CM-ERRORS-MEMBERSHIP-051');
  });
});

describe('api.auth.exchangeSocialCodeForBrowserSession (browser form)', () => {
  const browser = { auth: { type: 'browserSession' } } as const;

  it('asks for mode browserSession with credentials included, and answers public data only', async () => {
    const { norbix, mock } = client(browser, {
      body: { ...sessionAnswer, bearerToken: 'a.b.c' },
    });
    const result = await norbix.api.auth.exchangeSocialCodeForBrowserSession('google', 'c1');

    expect(result).toEqual({
      userId: 'usr_1',
      displayName: 'Anna',
      expiresAt: '2027-01-03T10:00:00Z',
      credentialVersion: 'v7',
    });
    expect(JSON.stringify(result)).not.toContain(SESSION);
    expect(JSON.stringify(result)).not.toContain('a.b.c');
    expect(initOf(mock).credentials).toBe('include');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({ code: 'c1', mode: 'browserSession' });
  });

  it('is for a browserSession client only', async () => {
    const { norbix } = client({ auth: { type: 'none' } }, { body: sessionAnswer });
    const error = await rejected(
      norbix.api.auth.exchangeSocialCodeForBrowserSession('google', 'c1'),
    );
    expect(error.code).toBe('NORBIX_AUTH_CONFIG');
  });
});

describe('api.auth.completeSocialSignInToBrowserSession', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the kept PKCE verifier with mode browserSession and forgets it', async () => {
    const map = new Map<string, string>([['norbix:pkce:signIn:google', 'k'.repeat(43)]]);
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    });
    const { norbix, mock } = client({ auth: { type: 'browserSession' } }, { body: sessionAnswer });

    const done = await norbix.api.auth.completeSocialSignInToBrowserSession(
      'https://app.test/cb?code=c1&provider=google',
    );

    expect(done).toEqual({
      kind: 'signedIn',
      provider: 'google',
      result: {
        userId: 'usr_1',
        displayName: 'Anna',
        expiresAt: '2027-01-03T10:00:00Z',
        credentialVersion: 'v7',
      },
    });
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      code: 'c1',
      codeVerifier: 'k'.repeat(43),
      mode: 'browserSession',
    });
    expect(map.size).toBe(0);
  });

  it('an error or a link answer is handed back, nothing is sent', async () => {
    const { norbix, mock } = client({ auth: { type: 'browserSession' } }, { body: sessionAnswer });
    expect(
      await norbix.api.auth.completeSocialSignInToBrowserSession(
        'https://app.test/cb?error=email_in_use&provider=google',
      ),
    ).toEqual({ kind: 'error', error: 'email_in_use', provider: 'google' });
    expect(mock.lastCall).toBeUndefined();
  });
});

describe('api.auth.signInWithIdTokenForSession', () => {
  it('asks for mode session, sends no cookie, answers the session', async () => {
    const { norbix, mock } = client({ auth: { type: 'none' } }, { body: sessionAnswer });
    const result = await norbix.api.auth.signInWithIdTokenForSession('google', {
      idToken: 'x.y.z',
      rawNonce: 'n',
    });

    expect(result.sessionId).toBe(SESSION);
    expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/google/id-token');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      idToken: 'x.y.z',
      rawNonce: 'n',
      mode: 'session',
    });
    expect(mock.lastCall!.headers.has('cookie')).toBe(false);
  });

  it('needs a token', async () => {
    const { norbix } = client({ auth: { type: 'none' } }, { body: sessionAnswer });
    const error = await rejected(norbix.api.auth.signInWithIdTokenForSession('google', {}));
    expect(error.code).toBe('NORBIX_NO_ID_TOKEN');
  });
});

describe('api.auth.exchangeSocialCode keeps the token', () => {
  it('sends no mode: the gateway default is token', async () => {
    const { norbix, mock } = client(
      {},
      {
        body: { bearerToken: 'a.b.c', userId: 'usr_1', meta: { credentialVersion: 'v7' } },
      },
    );
    const result = await norbix.api.auth.exchangeSocialCode('google', 'c1');
    expect(result.bearerToken).toBe('a.b.c');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({ code: 'c1' });
  });
});
