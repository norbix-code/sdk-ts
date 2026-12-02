/**
 * The native pair for social sign-in (support case sup_5mQE):
 * `api.auth.beginSocialSignIn` / `completeSocialSignInFromUrl`, the app-scheme
 * callback reader, and PKCE without Web Crypto (React Native / Hermes).
 *
 * Hand-written: the generated module tests are refreshed by
 * `npm run generate-endpoints` and would lose these.
 */
import { createHash } from 'node:crypto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { sha256 } from '../src/client/pkce.js';
import { parseSocialReturn, queryOf } from '../src/client/social.js';
import { Norbix, pkceChallenge } from '../src/index.js';
import type { NorbixConfig, NorbixError } from '../src/index.js';

import { createMockFetch } from './_helpers.js';
import type { MockFetchOptions } from './_helpers.js';

const baseUrl = { api: 'https://api.test', hub: 'https://hub.test' };

function client(config: Partial<NorbixConfig> = {}, mockOpts: MockFetchOptions = { body: {} }) {
  const mock = createMockFetch(mockOpts);
  const norbix = new Norbix(
    { projectId: 'pr_1', baseUrl, apiVersion: 'v3', fetch: mock.fetch, ...config },
    { envSource: {} },
  );
  return { norbix, mock };
}

const tokenAnswer = {
  bearerToken: 'a.b.c',
  userId: 'usr_1',
  displayName: 'Anna',
  expiresAt: '2026-11-27T10:00:00Z',
  meta: { credentialVersion: 'v7' },
};

const appCallback = 'com.example.app://auth/callback';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api.auth.beginSocialSignIn', () => {
  it('answers the start URL with the app link as returnUrl and the S256 challenge of the verifier it answers', async () => {
    const { norbix, mock } = client();
    const start = await norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback });

    expect(start.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const challenge = await pkceChallenge(start.codeVerifier);
    expect(start.url).toBe(
      'https://api.test/v3/membership/auth/social/google?projectId=pr_1' +
        `&returnUrl=com.example.app%3A%2F%2Fauth%2Fcallback&codeChallenge=${challenge}`,
    );
    expect(Object.keys(start).sort()).toEqual(['codeVerifier', 'url']);
    expect(mock.calls).toHaveLength(0);
  });

  it('puts a non-PROD env in the query and never a mode', async () => {
    const { norbix } = client();
    const start = await norbix.api.auth.beginSocialSignIn('apple', {
      returnUrl: appCallback,
      env: 'TEST',
    });
    const query = queryOf(start.url);
    expect(query.get('env')).toBe('TEST');
    expect(query.get('returnUrl')).toBe(appCallback);
    expect(query.has('mode')).toBe(false);
  });

  it('starts on the project host, the same host as the API calls', async () => {
    const { norbix } = client({
      baseUrl: undefined,
      projectId: 'pr_89W9MJvt0StwxsEvyohlJ',
    } as Partial<NorbixConfig>);
    const start = await norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback });
    expect(start.url).toMatch(
      /^https:\/\/pr-[0-9a-f]{32}\.api\.[^/]+\/v3\/membership\/auth\/social\/google\?projectId=pr_89W9MJvt0StwxsEvyohlJ&returnUrl=com\.example\.app%3A%2F%2Fauth%2Fcallback&codeChallenge=/,
    );
  });

  it('a new verifier every time', async () => {
    const { norbix } = client();
    const a = await norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback });
    const b = await norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback });
    expect(a.codeVerifier).not.toBe(b.codeVerifier);
  });

  it('refuses a start without a returnUrl (the app link)', async () => {
    const { norbix, mock } = client();
    await expect(
      norbix.api.auth.beginSocialSignIn('google', {} as { returnUrl: string }),
    ).rejects.toMatchObject({ code: 'NORBIX_NO_RETURN_URL' });
    expect(mock.calls).toHaveLength(0);
  });

  it('touches no sessionStorage', async () => {
    const setItem = vi.fn();
    vi.stubGlobal('sessionStorage', { setItem, getItem: vi.fn(), removeItem: vi.fn() });
    const { norbix } = client();
    await norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback });
    expect(setItem).not.toHaveBeenCalled();
  });
});

describe('api.auth.completeSocialSignInFromUrl', () => {
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';

  it('exchanges the code from an app-scheme callback with the verifier', async () => {
    const { norbix, mock } = client({}, { body: tokenAnswer });
    const done = await norbix.api.auth.completeSocialSignInFromUrl(
      `${appCallback}?code=one-time&provider=google`,
      { codeVerifier: verifier },
    );

    expect(mock.calls).toHaveLength(1);
    expect(mock.lastCall!.method).toBe('POST');
    expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/google/exchange');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({ code: 'one-time', codeVerifier: verifier });
    expect(mock.lastCall!.headers.get('Authorization')).toBeNull();
    expect(done).toEqual({
      kind: 'signedIn',
      provider: 'google',
      result: {
        bearerToken: 'a.b.c',
        userId: 'usr_1',
        displayName: 'Anna',
        expiresAt: '2026-11-27T10:00:00Z',
        credentialVersion: 'v7',
      },
    });
  });

  it('accepts just the query, and a universal link', async () => {
    for (const url of [
      '?code=c1&provider=apple',
      'code=c1&provider=apple',
      'https://app.example.com/auth/callback?code=c1&provider=apple#done',
    ]) {
      const { norbix, mock } = client({}, { body: tokenAnswer });
      const done = await norbix.api.auth.completeSocialSignInFromUrl(url, {
        codeVerifier: verifier,
      });
      expect(done.kind).toBe('signedIn');
      expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/apple/exchange');
      expect(JSON.parse(mock.lastCall!.body!)).toEqual({ code: 'c1', codeVerifier: verifier });
    }
  });

  it('sends a non-PROD env as the norbix-env header', async () => {
    const { norbix, mock } = client({ env: 'TEST' }, { body: tokenAnswer });
    await norbix.api.auth.completeSocialSignInFromUrl(`${appCallback}?code=c&provider=google`, {
      codeVerifier: verifier,
    });
    expect(mock.lastCall!.headers.get('norbix-env')).toBe('TEST');
  });

  it('hands a link code back untouched and sends nothing', async () => {
    const { norbix, mock } = client();
    const done = await norbix.api.auth.completeSocialSignInFromUrl(
      `${appCallback}?code=l1&provider=github&intent=link`,
      { codeVerifier: verifier },
    );
    expect(done).toEqual({ kind: 'link', provider: 'github', code: 'l1' });
    expect(mock.calls).toHaveLength(0);
  });

  it('answers the error and sends nothing', async () => {
    const { norbix, mock } = client();
    expect(
      await norbix.api.auth.completeSocialSignInFromUrl(
        `${appCallback}?error=email_in_use&provider=google`,
        { codeVerifier: verifier },
      ),
    ).toEqual({ kind: 'error', error: 'email_in_use', provider: 'google' });
    expect(
      await norbix.api.auth.completeSocialSignInFromUrl(`${appCallback}?error=state_mismatch`, {
        codeVerifier: verifier,
      }),
    ).toEqual({ kind: 'error', error: 'state_mismatch' });
    expect(
      await norbix.api.auth.completeSocialSignInFromUrl(`${appCallback}?error=no_code`, {
        codeVerifier: verifier,
      }),
    ).toEqual({ kind: 'error', error: 'no_code' });
    expect(mock.calls).toHaveLength(0);
  });

  it('a callback without a code is none, and sends nothing', async () => {
    const { norbix, mock } = client();
    expect(
      await norbix.api.auth.completeSocialSignInFromUrl(`${appCallback}?provider=google`, {
        codeVerifier: verifier,
      }),
    ).toEqual({ kind: 'none' });
    expect(
      await norbix.api.auth.completeSocialSignInFromUrl(appCallback, { codeVerifier: verifier }),
    ).toEqual({ kind: 'none' });
    expect(mock.calls).toHaveLength(0);
  });

  it('a used code is the gateway refusal (051)', async () => {
    const { norbix } = client(
      {},
      {
        status: 400,
        body: {
          responseStatus: {
            errorCode: 'CM-ERRORS-MEMBERSHIP-051',
            message: 'The code is used or expired.',
          },
        },
      },
    );
    const error = (await norbix.api.auth
      .completeSocialSignInFromUrl(`${appCallback}?code=c&provider=google`, {
        codeVerifier: verifier,
      })
      .then(
        () => {
          throw new Error('expected the call to fail');
        },
        (e: unknown) => e,
      )) as NorbixError;
    expect(error.status).toBe(400);
  });

  it('begin then complete: the verifier begin made is the one the exchange sends', async () => {
    const { norbix, mock } = client({}, { body: tokenAnswer });
    const start = await norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback });
    await norbix.api.auth.completeSocialSignInFromUrl(
      `${appCallback}?code=one-time&provider=google`,
      { codeVerifier: start.codeVerifier },
    );
    const sent = JSON.parse(mock.lastCall!.body!) as { codeVerifier: string };
    expect(sent.codeVerifier).toBe(start.codeVerifier);
    expect(queryOf(start.url).get('codeChallenge')).toBe(await pkceChallenge(sent.codeVerifier));
  });
});

describe('reading the return without URL / URLSearchParams (React Native)', () => {
  it('reads an app-scheme callback the same as an https page', () => {
    vi.stubGlobal('URL', undefined);
    vi.stubGlobal('URLSearchParams', undefined);
    expect(parseSocialReturn(`${appCallback}?code=a%2Bb&provider=google`)).toEqual({
      kind: 'signIn',
      provider: 'google',
      code: 'a+b',
    });
    expect(parseSocialReturn('https://app.test/cb?error=access_denied+now&provider=x')).toEqual({
      kind: 'error',
      error: 'access_denied now',
      provider: 'x',
    });
  });

  it('ignores the fragment, keeps the first of a repeated name, survives bad escapes', () => {
    const query = queryOf('x://cb?code=1&code=2&bad=%E0%A4%A&provider=google#code=3');
    expect(query.get('code')).toBe('1');
    expect(query.get('provider')).toBe('google');
    expect(query.has('bad')).toBe(true);
    expect(queryOf('x://cb').size).toBe(0);
  });
});

describe('PKCE without Web Crypto subtle (React Native / Hermes)', () => {
  it('the built-in SHA-256 matches Node for many lengths', () => {
    for (const length of [0, 1, 3, 43, 55, 56, 63, 64, 65, 119, 128, 300]) {
      const data = new Uint8Array(length).map((_, i) => (i * 31 + length) & 255);
      expect(Buffer.from(sha256(data)).toString('hex')).toBe(
        createHash('sha256').update(data).digest('hex'),
      );
    }
  });

  it('gives the RFC 7636 appendix B challenge with only getRandomValues', async () => {
    const real = globalThis.crypto;
    vi.stubGlobal('crypto', { getRandomValues: real.getRandomValues.bind(real) });
    expect(await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
    const { norbix } = client();
    const start = await norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback });
    vi.unstubAllGlobals();
    expect(queryOf(start.url).get('codeChallenge')).toBe(await pkceChallenge(start.codeVerifier));
  });

  it('without any secure random source the start is refused, not made without PKCE', async () => {
    vi.stubGlobal('crypto', undefined);
    const { norbix } = client();
    await expect(
      norbix.api.auth.beginSocialSignIn('google', { returnUrl: appCallback }),
    ).rejects.toMatchObject({ code: 'NORBIX_NO_WEB_CRYPTO' });
  });
});
