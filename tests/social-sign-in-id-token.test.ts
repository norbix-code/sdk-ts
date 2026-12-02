/**
 * Native social sign-in with a provider ID token (gateway branch
 * feat/social-portal-native): `api.auth.signInWithIdToken`, `createNonce`,
 * `hub.membership.updateAppReturnUrls`, and the DTO shapes without OAuth modes.
 *
 * Hand-written: the generated module tests are refreshed by
 * `npm run generate-endpoints` and would lose these.
 */
import { createHash } from 'node:crypto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { sha256Hex } from '../src/client/pkce.js';
import { Norbix, createNonce } from '../src/index.js';
import type { NorbixConfig, NorbixError } from '../src/index.js';
import { CodeMashApi2 } from '../src/types/api2.dtos.js';
import { CodeMashHub2 } from '../src/types/hub2.dtos.js';

import { createMockFetch } from './_helpers.js';
import type { MockFetchOptions } from './_helpers.js';

const baseUrl = { api: 'https://api.test', hub: 'https://hub.test' };

function client(config: Partial<NorbixConfig> = {}, mockOpts: MockFetchOptions = { body: {} }) {
  const mock = createMockFetch(mockOpts);
  const norbix = new Norbix(
    {
      projectId: 'pr_1',
      baseUrl,
      apiVersion: 'v3',
      hubVersion: 'v3',
      fetch: mock.fetch,
      ...config,
    },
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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api.auth.signInWithIdToken', () => {
  it('POST /v3/membership/auth/social/{provider}/id-token with the token, nonce and Apple name', async () => {
    const { norbix, mock } = client({}, { body: tokenAnswer });
    const result = await norbix.api.auth.signInWithIdToken('apple', {
      idToken: 'header.payload.sig',
      rawNonce: 'raw-1',
      givenName: 'Anna',
      familyName: 'Smith',
    });

    expect(mock.lastCall!.method).toBe('POST');
    expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/apple/id-token');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      idToken: 'header.payload.sig',
      rawNonce: 'raw-1',
      givenName: 'Anna',
      familyName: 'Smith',
    });
    expect(mock.lastCall!.headers.get('norbix-project-id')).toBe('pr_1');
    expect(result).toEqual({
      bearerToken: 'a.b.c',
      userId: 'usr_1',
      displayName: 'Anna',
      expiresAt: '2026-11-27T10:00:00Z',
      credentialVersion: 'v7',
    });
  });

  it('Facebook on Android: sends the access token, no ID token', async () => {
    const { norbix, mock } = client({}, { body: tokenAnswer });
    await norbix.api.auth.signInWithIdToken('facebook', { accessToken: 'fb-token' });
    expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/facebook/id-token');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({ accessToken: 'fb-token' });
  });

  it('sends no token of its own, even when the client has one', async () => {
    const { norbix, mock } = client({ bearerToken: 'old-jwt' }, { body: tokenAnswer });
    await norbix.api.auth.signInWithIdToken('google', { idToken: 'x.y.z' });
    expect(mock.lastCall!.headers.get('Authorization')).toBeNull();
  });

  it('puts a non-PROD env on the request', async () => {
    const { norbix, mock } = client({ env: 'TEST' }, { body: tokenAnswer });
    await norbix.api.auth.signInWithIdToken('google', { idToken: 'x.y.z' });
    expect(mock.lastCall!.headers.get('norbix-env')).toBe('TEST');
  });

  it('refuses a call without idToken or accessToken, and sends nothing', async () => {
    const { norbix, mock } = client({}, { body: tokenAnswer });
    await expect(norbix.api.auth.signInWithIdToken('google', {})).rejects.toMatchObject({
      code: 'NORBIX_NO_ID_TOKEN',
    });
    expect(mock.calls).toHaveLength(0);
  });

  it('an answer without a bearer token is an error', async () => {
    const { norbix } = client({}, { body: {} });
    await expect(
      norbix.api.auth.signInWithIdToken('google', { idToken: 'x.y.z' }),
    ).rejects.toMatchObject({ code: 'NORBIX_NO_TOKEN' });
  });

  it('a refused token surfaces the gateway error', async () => {
    const { norbix } = client(
      {},
      {
        status: 400,
        body: {
          responseStatus: {
            errorCode: 'CM-ERRORS-MEMBERSHIP-063',
            message: 'The ID token was refused.',
          },
        },
      },
    );
    const error = (await norbix.api.auth
      .signInWithIdToken('google', { idToken: 'x.y.z' })
      .catch((e: unknown) => e)) as NorbixError;
    expect(error.status).toBe(400);
  });
});

describe('createNonce', () => {
  it('answers a 43-character raw nonce and its lower-case hex SHA-256', () => {
    const { rawNonce, hashedNonce } = createNonce();
    expect(rawNonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashedNonce).toBe(createHash('sha256').update(rawNonce).digest('hex'));
    expect(hashedNonce).toMatch(/^[0-9a-f]{64}$/);
  });

  it('a new nonce every time', () => {
    expect(createNonce().rawNonce).not.toBe(createNonce().rawNonce);
  });

  it('works without crypto.subtle (React Native / Hermes)', () => {
    const real = globalThis.crypto;
    vi.stubGlobal('crypto', { getRandomValues: real.getRandomValues.bind(real) });
    const { rawNonce, hashedNonce } = createNonce();
    vi.unstubAllGlobals();
    expect(hashedNonce).toBe(createHash('sha256').update(rawNonce).digest('hex'));
  });

  it('without a secure random source it is refused', () => {
    vi.stubGlobal('crypto', undefined);
    expect(() => createNonce()).toThrow(expect.objectContaining({ code: 'NORBIX_NO_WEB_CRYPTO' }));
  });

  it('sha256Hex matches the known value of "abc"', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('is on api.auth too', () => {
    const { norbix } = client();
    const pair = norbix.api.auth.createNonce();
    expect(pair.hashedNonce).toBe(createHash('sha256').update(pair.rawNonce).digest('hex'));
  });
});

describe('hub.membership.updateAppReturnUrls', () => {
  it('PUT /v3/membership/authentication/app-return-urls with { urls }', async () => {
    const { norbix, mock } = client({ bearerToken: 'jwt-1' });
    await norbix.hub.membership.updateAppReturnUrls({ urls: ['myapp://auth/callback'] });
    expect(mock.lastCall!.method).toBe('PUT');
    expect(mock.lastCall!.url).toBe(
      'https://hub.test/v3/membership/authentication/app-return-urls',
    );
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({ urls: ['myapp://auth/callback'] });
    expect(mock.lastCall!.headers.get('Authorization')).toBe('Bearer jwt-1');
  });

  it('the authentication settings read carries appReturnUrls', async () => {
    const { norbix } = client(
      { bearerToken: 'jwt-1' },
      { body: { result: { flows: [], appReturnUrls: ['myapp://auth/callback'] } } },
    );
    const answer = await norbix.hub.membership.getAuthenticationSettings();
    const urls: string[] | undefined = answer.result?.appReturnUrls;
    expect(urls).toEqual(['myapp://auth/callback']);
  });
});

describe('DTO shapes', () => {
  it('no OAuth modes: the start, the link start and the integration requests have no mode', () => {
    const start = new CodeMashApi2.StartSocialSignInRequest({ provider: 'google' });
    const link = new CodeMashApi2.StartLinkIdentityRequest({ userId: 'usr_1', provider: 'google' });
    expect('mode' in start).toBe(false);
    expect('mode' in link).toBe(false);
    expect('OAuthModeConfig' in CodeMashHub2).toBe(false);
    const google: Partial<CodeMashHub2.GoogleMembershipIntegrationRequest> = { clientId: 'c' };
    // @ts-expect-error oAuthModes is gone from the save request
    google.oAuthModes = [];
  });

  it('Google carries nativeClientIds on save and read', () => {
    const save = new CodeMashHub2.GoogleMembershipIntegrationRequest({
      clientId: 'web.apps.googleusercontent.com',
      nativeClientIds: ['ios.apps.googleusercontent.com'],
    });
    expect(save.nativeClientIds).toEqual(['ios.apps.googleusercontent.com']);
    expect(new CodeMashHub2.GoogleMembershipIntegrationDto().nativeClientIds).toEqual([]);
  });

  it('the id-token request and the app return addresses request are typed', () => {
    const request = new CodeMashApi2.SignInWithSocialIdTokenRequest({
      provider: 'google',
      idToken: 'x.y.z',
    });
    expect(request.getMethod()).toBe('POST');
    expect(request.createResponse()).toBeInstanceOf(CodeMashApi2.SocialSignInTokenResponse);
    const urls = new CodeMashHub2.UpdateAppReturnUrls({ urls: ['myapp://auth/callback'] });
    expect(urls.getMethod()).toBe('PUT');
    expect(new CodeMashHub2.MembershipAuthenticationViewDto().appReturnUrls).toEqual([]);
  });
});

describe('api.membership.signInWithSocialIdToken (raw)', () => {
  it('POST …/social/{Provider}/id-token without credentials', async () => {
    const { norbix, mock } = client({ bearerToken: 'old-jwt' }, { body: tokenAnswer });
    const answer = await norbix.api.membership.signInWithSocialIdToken({
      provider: 'okta',
      idToken: 'x.y.z',
    });
    expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/okta/id-token');
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({ idToken: 'x.y.z' });
    expect(mock.lastCall!.headers.get('Authorization')).toBeNull();
    expect(answer.bearerToken).toBe('a.b.c');
  });
});
