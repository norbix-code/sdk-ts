/**
 * The second sign-in step of a project that asks for an e-mailed code after the
 * password (gateway docs/tasks/enduser-signin-email-code.md). No new routes: the
 * password sign-in answers HTTP 401 `CM-ERRORS-MEMBERSHIP-USERS-055`, and the
 * same request is sent again with `meta.signInCode`.
 *
 * The bodies below are the gateway's real answers, recorded on a private stack.
 */
import { describe, expect, it } from 'vitest';

import {
  isSignInCodeError,
  Norbix,
  NorbixAuthError,
  NorbixSignInCodeError,
  SIGN_IN_CODE_NEEDED_ERROR_CODE,
} from '../src/index.js';

import { createMockFetch } from './_helpers.js';

const CODE_NEEDED = {
  responseStatus: {
    errorCode: 'CM-ERRORS-MEMBERSHIP-USERS-055',
    message: 'A sign-in code was sent to to•••@bookclub.example. Enter it to finish signing in.',
    stackTrace: '\n',
    meta: { method: 'EmailCode', sentTo: 'to•••@bookclub.example' },
  },
};

const refusal = (number: string, message: string) => ({
  responseStatus: { errorCode: `CM-ERRORS-MEMBERSHIP-USERS-${number}`, message, stackTrace: '\n' },
});

const rejected = async (call: Promise<unknown>): Promise<unknown> =>
  call.then(
    () => {
      throw new Error('expected the call to fail');
    },
    (error: unknown) => error,
  );

const client = (status: number, body: unknown, config: Record<string, unknown> = {}) => {
  const mock = createMockFetch({ status, body });
  const norbix = new Norbix(
    {
      projectId: 'pr_1',
      baseUrl: { api: 'https://api.test', hub: 'https://hub.test' },
      fetch: mock.fetch,
      ...config,
    } as never,
    { envSource: {} },
  );
  return { norbix, mock };
};

describe('sign-in code: the answers', () => {
  it('a right password without a code is "code needed", with the method and the masked address', async () => {
    const { norbix, mock } = client(401, CODE_NEEDED);

    const error = await rejected(
      norbix.login({ userName: 'tom.baker@bookclub.example', password: 'pw' }),
    );

    expect(error).toBeInstanceOf(NorbixSignInCodeError);
    expect(error).toBeInstanceOf(NorbixAuthError);
    expect(isSignInCodeError(error)).toBe(true);
    const stopped = error as NorbixSignInCodeError;
    expect({
      kind: stopped.kind,
      method: stopped.method,
      sentTo: stopped.sentTo,
      code: stopped.code,
      status: stopped.status,
      message: stopped.message,
    }).toEqual({
      kind: 'codeNeeded',
      method: 'EmailCode',
      sentTo: 'to•••@bookclub.example',
      code: SIGN_IN_CODE_NEEDED_ERROR_CODE,
      status: 401,
      message: 'A sign-in code was sent to to•••@bookclub.example. Enter it to finish signing in.',
    });
    expect(norbix.getConfig().bearerToken).toBeUndefined();
    // One request: a 401 on the sign-in is never retried (a retry would send a second code).
    expect(mock.calls).toHaveLength(1);
  });

  it.each([
    ['056', 'wrongCode'],
    ['057', 'locked'],
    ['058', 'tooManyCodes'],
    ['059', 'cannotSend'],
  ])('%s is %s', async (number, kind) => {
    const { norbix } = client(401, refusal(number, 'The gateway says why.'));

    const error = await rejected(
      norbix.login({
        userName: 'tom.baker@bookclub.example',
        password: 'pw',
        signInCode: '123456',
      }),
    );

    expect(isSignInCodeError(error)).toBe(true);
    const stopped = error as NorbixSignInCodeError;
    expect({
      kind: stopped.kind,
      method: stopped.method,
      sentTo: stopped.sentTo,
      message: stopped.message,
    }).toEqual({
      kind,
      method: undefined,
      sentTo: undefined,
      message: 'The gateway says why.',
    });
  });

  it('a wrong password stays a plain auth error', async () => {
    const { norbix } = client(401, {
      responseStatus: { errorCode: 'Unauthorized', message: 'Invalid Username or Password' },
    });

    const error = await rejected(norbix.login({ userName: 'tom', password: 'nope' }));

    expect(error).toBeInstanceOf(NorbixAuthError);
    expect(isSignInCodeError(error)).toBe(false);
  });

  it('a cookie-session client sees "code needed" too, not "session expired"', async () => {
    const { norbix } = client(401, CODE_NEEDED, { auth: { type: 'browserSession' } });

    const error = await rejected(
      norbix.api.auth.browserSignIn({ userName: 'tom', password: 'pw' }),
    );

    expect(error).toBeInstanceOf(NorbixSignInCodeError);
    expect((error as NorbixSignInCodeError).kind).toBe('codeNeeded');
  });
});

describe('sign-in code: the second request', () => {
  const signedIn = {
    bearerToken: 'header.payload.signature',
    sessionId: 'sess-1',
    userId: 'usr_1',
  };

  it("login() sends the code as meta.signInCode and keeps the caller's own meta", async () => {
    const { norbix, mock } = client(200, signedIn);

    await norbix.login({
      userName: 'tom',
      password: 'pw',
      signInCode: '123456',
      meta: { device: 'phone' },
    });

    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      provider: 'credentials',
      userName: 'tom',
      password: 'pw',
      meta: { device: 'phone', signInCode: '123456' },
    });
    expect(norbix.getConfig().bearerToken).toBe('header.payload.signature');
  });

  it('login() without a code sends no meta of its own', async () => {
    const { norbix, mock } = client(200, signedIn);

    await norbix.login({ userName: 'tom', password: 'pw' });

    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      provider: 'credentials',
      userName: 'tom',
      password: 'pw',
    });
  });

  it('api.auth.signIn() sends the code next to ignore: jwt', async () => {
    const { norbix, mock } = client(200, signedIn, { auth: { type: 'none' } });

    await norbix.api.auth.signIn({ userName: 'tom', password: 'pw', signInCode: '123456' });

    expect(JSON.parse(mock.lastCall!.body!).meta).toEqual({ ignore: 'jwt', signInCode: '123456' });
  });

  it('api.auth.browserSignIn() sends the code next to ignore: jwt', async () => {
    const { norbix, mock } = client(200, signedIn, { auth: { type: 'browserSession' } });

    await norbix.api.auth.browserSignIn({ userName: 'tom', password: 'pw', signInCode: '123456' });

    expect(JSON.parse(mock.lastCall!.body!).meta).toEqual({ ignore: 'jwt', signInCode: '123456' });
  });
});
