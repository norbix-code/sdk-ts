/**
 * The merge step of a social sign-in (gateway docs/tasks/social-merge-step.md):
 * `merge_required` on the return page and in a failed native sign-in,
 * `api.auth.mergeSocialSignIn` and its session variants, `readSocialMergeRequired`.
 *
 * Hand-written: the generated module tests are refreshed by
 * `npm run generate-endpoints` and would lose these.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Norbix, NorbixError, readSocialMergeRequired } from '../src/index.js';
import type { NorbixConfig } from '../src/index.js';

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
  userId: 'usr_social_1',
  displayName: 'Owner Person',
  expiresAt: '2026-12-31T10:00:00Z',
  meta: { credentialVersion: 'v1' },
};

/** The 409 answer of a native sign-in whose e-mail belongs to an unproven password account. */
const mergeRequiredBody = {
  responseStatus: {
    isSuccess: false,
    errors: [
      {
        message:
          "This e-mail already has an account that signed up with a password and has not verified the e-mail. Enter that account's password to connect google to it.",
        errorCode: 'CM-ERRORS-MEMBERSHIP-068',
        context: {
          Reason: 'merge_required',
          NextStep:
            'Ask the person for the password of the existing account (o***@example.com), then call POST …/merge.',
          Provider: 'google',
          Email: 'o***@example.com',
          Ticket: 'T'.repeat(43),
        },
      },
    ],
  },
};

const storage = new Map<string, string>();

beforeEach(() => {
  storage.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('merge_required on the return page', () => {
  it('readSocialReturn: error=merge_required with a ticket is kind mergeRequired, with the provider and the masked e-mail', () => {
    const { norbix } = client();
    const back = norbix.api.auth.readSocialReturn(
      'https://app.test/oauth/callback?error=merge_required&provider=google&ticket=tkt-1&email=o%2A%2A%2A%40example.com',
    );
    expect(back).toEqual({
      kind: 'mergeRequired',
      provider: 'google',
      ticket: 'tkt-1',
      email: 'o***@example.com',
    });
  });

  it('without a ticket it stays an error (an older gateway never sends merge_required without one)', () => {
    const { norbix } = client();
    expect(
      norbix.api.auth.readSocialReturn('https://app.test/cb?error=merge_required&provider=google'),
    ).toEqual({
      kind: 'error',
      error: 'merge_required',
      provider: 'google',
    });
  });

  it('completeSocialSignIn hands the kept PKCE verifier back with the ticket and forgets it', async () => {
    const { norbix, mock } = client();
    storage.set('norbix:pkce:signIn:google', 'v'.repeat(43));
    const done = await norbix.api.auth.completeSocialSignIn(
      'https://app.test/oauth/callback?error=merge_required&provider=google&ticket=tkt-1&email=o%2A%2A%2A%40example.com',
    );
    expect(done).toEqual({
      kind: 'mergeRequired',
      provider: 'google',
      ticket: 'tkt-1',
      email: 'o***@example.com',
      codeVerifier: 'v'.repeat(43),
    });
    expect(storage.has('norbix:pkce:signIn:google')).toBe(false);
    expect(mock.calls).toHaveLength(0); // nothing is exchanged
  });

  it('completeSocialSignInFromUrl (native browser way) passes the app-kept verifier on', async () => {
    const { norbix } = client();
    const done = await norbix.api.auth.completeSocialSignInFromUrl(
      'com.example.app://auth/callback?error=merge_required&provider=github&ticket=tkt-2',
      { codeVerifier: 'k'.repeat(43) },
    );
    expect(done).toEqual({
      kind: 'mergeRequired',
      provider: 'github',
      ticket: 'tkt-2',
      codeVerifier: 'k'.repeat(43),
    });
  });
});

describe('api.auth.mergeSocialSignIn', () => {
  it('POST /v3/membership/auth/social/{provider}/merge with ticket, password and verifier, no credentials, the exchange answer', async () => {
    const { norbix, mock } = client({ apiKey: 'should-not-be-sent' }, { body: tokenAnswer });
    const result = await norbix.api.auth.mergeSocialSignIn('google', {
      ticket: 'tkt-1',
      password: 'Memonerd-Pass-2026!',
      codeVerifier: 'v'.repeat(43),
    });

    const call = mock.lastCall!;
    expect(call.method).toBe('POST');
    expect(call.url).toBe('https://api.test/v3/membership/auth/social/google/merge');
    expect(JSON.parse(call.body!)).toEqual({
      ticket: 'tkt-1',
      password: 'Memonerd-Pass-2026!',
      codeVerifier: 'v'.repeat(43),
    });
    expect(call.headers.get('authorization')).toBeNull();
    expect(call.headers.get('x-cm-apikey')).toBeNull();
    expect(result).toEqual({
      bearerToken: 'a.b.c',
      userId: 'usr_social_1',
      displayName: 'Owner Person',
      expiresAt: '2026-12-31T10:00:00Z',
      credentialVersion: 'v1',
    });
  });

  it('a missing ticket or password is refused before any call', async () => {
    const { norbix, mock } = client();
    await expect(
      norbix.api.auth.mergeSocialSignIn('google', { ticket: '', password: 'x' }),
    ).rejects.toMatchObject({
      code: 'NORBIX_NO_MERGE_INPUT',
    });
    await expect(
      norbix.api.auth.mergeSocialSignIn('google', { ticket: 't', password: '' }),
    ).rejects.toMatchObject({
      code: 'NORBIX_NO_MERGE_INPUT',
    });
    expect(mock.calls).toHaveLength(0);
  });

  it('a wrong password is a NorbixError with the tries left', async () => {
    const { norbix } = client(
      {},
      {
        status: 401,
        body: {
          responseStatus: {
            isSuccess: false,
            errors: [
              {
                message: 'The password is wrong. 4 tries left.',
                errorCode: 'CM-ERRORS-MEMBERSHIP-069',
                context: {
                  Reason: 'wrong_password',
                  NextStep: 'Ask for the password again.',
                  AttemptsLeft: '4',
                },
              },
            ],
          },
        },
      },
    );
    const err = await norbix.api.auth
      .mergeSocialSignIn('google', { ticket: 'tkt-1', password: 'nope' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(NorbixError);
    expect(err.status).toBe(401);
    expect(err.code).toBe('CM-ERRORS-MEMBERSHIP-069');
    expect(err.fieldErrors[0].meta?.['AttemptsLeft']).toBe('4');
    expect(readSocialMergeRequired(err)).toBeUndefined();
  });

  it('mergeSocialSignInForSession sends mode session and answers the session id', async () => {
    const { norbix, mock } = client({}, { body: { sessionId: 'sess-1', userId: 'usr_social_1' } });
    const result = await norbix.api.auth.mergeSocialSignInForSession('google', {
      ticket: 'tkt-1',
      password: 'pw',
    });
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      ticket: 'tkt-1',
      password: 'pw',
      mode: 'session',
    });
    expect(result.sessionId).toBe('sess-1');
  });

  it('the raw membership call sends the DTO as it is', async () => {
    const { norbix, mock } = client({}, { body: tokenAnswer });
    await norbix.api.membership.mergeSocialSignIn({
      provider: 'apple',
      ticket: 'tkt-3',
      password: 'pw',
    });
    expect(mock.lastCall!.url).toBe('https://api.test/v3/membership/auth/social/apple/merge');
  });
});

describe('readSocialMergeRequired', () => {
  it('reads the ticket, provider, masked e-mail, message and next step out of a 409 native sign-in', async () => {
    const { norbix } = client({}, { status: 409, body: mergeRequiredBody });
    const err = await norbix.api.auth
      .signInWithIdToken('google', { idToken: 'h.p.s', rawNonce: 'n-1' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(NorbixError);
    expect(err.status).toBe(409);
    expect(readSocialMergeRequired(err)).toEqual({
      provider: 'google',
      ticket: 'T'.repeat(43),
      email: 'o***@example.com',
      message: expect.stringContaining('Enter that account'),
      nextStep: expect.stringContaining('POST'),
    });
    expect(norbix.api.auth.readSocialMergeRequired(err)).toEqual(readSocialMergeRequired(err));
  });

  it('answers undefined for any other error or value', () => {
    expect(readSocialMergeRequired(new Error('x'))).toBeUndefined();
    expect(
      readSocialMergeRequired(
        new NorbixError({
          message: 'refused',
          status: 400,
          code: 'CM-ERRORS-MEMBERSHIP-054',
          fieldErrors: [],
        }),
      ),
    ).toBeUndefined();
  });
});
