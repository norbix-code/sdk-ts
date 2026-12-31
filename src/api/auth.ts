import { NorbixError, NorbixSessionExpiredError } from '../client/errors.js'; // @hand-written
import {
  clearPkceVerifier,
  createNonce,
  createPkcePair,
  storePkceVerifier,
  takePkceVerifier,
} from '../client/pkce.js'; // @hand-written
import { browserLocation, parseSocialReturn } from '../client/social.js'; // @hand-written
import type { RequestOverrideOptions, Transport } from '../client/transport.js';
import type {
  BeginSocialSignInOptions,
  BrowserSignInResult,
  SignInCredentials,
  SignInResult,
  SignInWithIdTokenInput,
  SocialProvider,
  SocialRedirectOptions,
  SocialReturn,
  SocialSignInCompletion,
  SocialSignInResult,
  SocialSignInStart,
  SocialSignInUrlOptions,
  SocialSessionSignInResult,
  SocialBrowserSessionSignInResult,
  SocialBrowserSessionCompletion,
  SocialMergeRequired,
  MergeSocialSignInInput,
} from '../client/types.js'; // @hand-written
import type { CodeMashApi2 } from '../types/api2.dtos.js';

/**
 * Auto-generated. Do not edit by hand — run `npm run generate-endpoints`
 * to refresh this file from the DTO definitions.
 *
 * Group: auth
 * Endpoints: 1
 */
export class AuthModule {
  constructor(private readonly transport: Transport) {}

  /**
   * POST /v3/auth
   * Aliases:
   *   - GET,POST /auth
   *   - GET,POST /auth/{provider}
   *   - POST,GET,OPTIONS /v3/auth/{provider}
   * Request DTO: Authenticate
   */
  authenticate = (
    request: Partial<CodeMashApi2.Authenticate> = {} as Partial<CodeMashApi2.Authenticate>,
    options: RequestOverrideOptions = {},
  ): Promise<CodeMashApi2.AuthenticateResponse> => {
    return this.transport.send<CodeMashApi2.AuthenticateResponse>({
      target: 'api',
      path: '/v3/auth',
      method: 'POST',
      request,
      pathParams: [],
      scope: 'unauthenticated',
      ...options,
    });
  };

  // @hand-written:begin
  /** `ignore: jwt` asks the gateway for no JWT at all: nothing is left to outlive a logout. */
  private sessionSignInBody = (credentials: SignInCredentials) => ({
    provider: 'credentials',
    userName: credentials.userName,
    password: credentials.password,
    rememberMe: credentials.rememberMe ?? false,
    meta: {
      ignore: 'jwt',
      ...(credentials.signInCode ? { signInCode: credentials.signInCode } : {}),
    },
  });

  /**
   * POST /v3/auth, for a cookie session. Answers the session id, and no JWT is
   * issued. The call carries no cookie and no token: a sign-in that arrives with
   * a session cookie deletes that session. In the browser use `browserSignIn`,
   * which keeps the session id out of JavaScript.
   */
  signIn = async (
    credentials: SignInCredentials,
    options: RequestOverrideOptions = {},
  ): Promise<SignInResult> => {
    const answer = await this.transport.send<CodeMashApi2.AuthenticateResponse>({
      target: 'api',
      path: '/v3/auth',
      method: 'POST',
      request: this.sessionSignInBody(credentials),
      scope: 'unauthenticated',
      omitCookies: true,
      ...options,
    });
    if (!answer?.sessionId) {
      throw new NorbixError({
        message: 'The sign-in answer carries no session id.',
        status: 0,
        code: 'NORBIX_NO_SESSION',
      });
    }
    return {
      sessionId: answer.sessionId,
      userId: answer.userId,
      credentialVersion: answer.meta?.['credentialVersion'],
      ...passwordChangeOf(answer.meta),
    };
  };

  /**
   * POST /v3/auth, for a `browserSession` client. The browser keeps the cookie;
   * the answer needs no session id, so a backend in front of Norbix can hold it
   * in an `HttpOnly` cookie and return only public user data. A session id in
   * the answer is not passed on to the app.
   */
  browserSignIn = async (
    credentials: SignInCredentials,
    options: RequestOverrideOptions = {},
  ): Promise<BrowserSignInResult> => {
    const answer = await this.transport.send<CodeMashApi2.AuthenticateResponse | undefined>({
      target: 'api',
      path: '/v3/auth',
      method: 'POST',
      request: this.sessionSignInBody(credentials),
      scope: 'unauthenticated',
      requiresBrowserSession: true,
      ...options,
    });
    return {
      userId: answer?.userId,
      displayName: answer?.displayName,
      credentialVersion: answer?.meta?.['credentialVersion'],
      ...passwordChangeOf(answer?.meta),
    };
  };

  /**
   * POST /v3/auth/logout. Ends this client's session on the server; a session
   * that has already ended counts as success. A JWT issued by the same sign-in
   * is not revoked. Not the same as `norbix.logout()`, which only clears the
   * local token and sends nothing. Needs a cookie-session client.
   */
  signOut = async (options: RequestOverrideOptions = {}): Promise<void> => {
    try {
      await this.transport.send<CodeMashApi2.AuthenticateResponse>({
        target: 'api',
        path: '/v3/auth/logout',
        method: 'POST',
        scope: 'optional',
        requiresSession: true,
        ...options,
      });
    } catch (err) {
      if (!(err instanceof NorbixSessionExpiredError)) throw err;
    }
  };

  /**
   * The URL that starts a project social sign-in:
   * `GET {api}/{version}/membership/auth/social/{provider}?projectId=…[&env=…][&returnUrl=…][&codeChallenge=…]`.
   * Not a call: the browser navigates there and the gateway answers with a
   * redirect to the provider. A navigation carries no headers, so the project id
   * and a non-PROD env travel in the query. The same URL is
   * `startUrl` (`{api}{startPath}`) from the public config's `auth.socialSignIn`, plus your
   * `returnUrl` / `codeChallenge`. Without a `returnUrl` the gateway comes back
   * to the environment's Admin Portal `/oauth/callback`. With a `codeChallenge`
   * (see `createPkcePair`), the exchange needs the matching `codeVerifier`.
   */
  socialSignInUrl = (
    provider: SocialProvider | string,
    options: SocialSignInUrlOptions = {},
  ): string =>
    this.transport.navigationUrl({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}',
      request: {
        provider,
        returnUrl: options.returnUrl,
        codeChallenge: options.codeChallenge,
      },
      env: options.env,
    });

  /**
   * POST /{version}/membership/auth/social/{provider}/exchange. Trades the
   * one-time code from the return page (2 minutes, once) for the same JWT a
   * project password sign-in gives with "Remember me": a sliding 30 days
   * (never past 90 days, renewed through `onSessionToken`), no refresh token,
   * no cookie session. Use it as a bearer token, e.g. `norbix.setBearerToken(bearerToken)`.
   * Sends no token of its own. A used, expired or unknown code is refused with
   * CM-ERRORS-MEMBERSHIP-051.
   *
   * `codeVerifier`: required when the start carried a `codeChallenge`, and
   * must be left out when it did not. Otherwise CM-ERRORS-MEMBERSHIP-058
   * (`context.Reason` `verifier_missing`, `verifier_wrong` or
   * `challenge_missing`), and the code is used up.
   */
  exchangeSocialCode = async (
    provider: SocialProvider | string,
    code: string,
    options: RequestOverrideOptions & { codeVerifier?: string } = {},
  ): Promise<SocialSignInResult> => {
    const { codeVerifier, ...overrides } = options;
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/exchange',
      method: 'POST',
      request: { provider, code, codeVerifier },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      ...overrides,
    });
    return socialResultOf(answer);
  };

  /**
   * POST /{version}/membership/auth/social/{provider}/exchange with
   * `mode: 'session'` — the server form for a same-origin `HttpOnly` relay.
   * Trades the one-time code (2 minutes, once) for the native server session a
   * password sign-in creates (`api.auth.signIn`): no JWT is issued, the
   * session is revocable with `api.auth.signOut` (a replay then answers 401),
   * ends on a password change of the login (within 60 s) and lives a sliding
   * 30 days, never past 90. Keep `sessionId` in your own `HttpOnly` cookie and
   * use it as `auth: { type: 'session', sessionId }`.
   *
   * Sends no cookie and no token. `codeVerifier`: as `exchangeSocialCode`.
   * Errors: as `exchangeSocialCode`; a gateway without social sessions answers
   * no `sessionId` (NORBIX_NO_SESSION). Needs a gateway released after ms-v2.6.39.
   */
  exchangeSocialCodeForSession = async (
    provider: SocialProvider | string,
    code: string,
    options: RequestOverrideOptions & { codeVerifier?: string } = {},
  ): Promise<SocialSessionSignInResult> => {
    const { codeVerifier, ...overrides } = options;
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/exchange',
      method: 'POST',
      request: { provider, code, codeVerifier, mode: 'session' },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      omitCookies: true,
      ...overrides,
    });
    return socialSessionResultOf(answer);
  };

  /**
   * POST /{version}/membership/auth/social/{provider}/exchange with
   * `mode: 'browserSession'` — the browser form, for a `browserSession`
   * client. The gateway sets the session cookie (the password sign-in's:
   * `HttpOnly`, `SameSite=Strict`) and the answer carries public user data
   * only; no id and no JWT reach JavaScript. The page and the API must be on
   * one site (a same-origin proxy, or the project's API under your domain): a
   * call from another site is refused (CM-ERRORS-MEMBERSHIP-066) before the
   * code is used. Needs a gateway released after ms-v2.6.39.
   */
  exchangeSocialCodeForBrowserSession = async (
    provider: SocialProvider | string,
    code: string,
    options: RequestOverrideOptions & { codeVerifier?: string } = {},
  ): Promise<SocialBrowserSessionSignInResult> => {
    const { codeVerifier, ...overrides } = options;
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse | undefined>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/exchange',
      method: 'POST',
      request: { provider, code, codeVerifier, mode: 'browserSession' },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      requiresBrowserSession: true,
      ...overrides,
    });
    return socialBrowserResultOf(answer);
  };

  /**
   * Browser only: send the page to `socialSignInUrl(provider, options)`. Pass a
   * `returnUrl` (your return page; without one the gateway comes back to the
   * environment's Admin Portal `/oauth/callback`), and on that page call
   * `completeSocialSignIn()`.
   *
   * PKCE by default: makes a verifier, keeps it in `sessionStorage` (one per
   * provider) and sends its challenge; `completeSocialSignIn` sends it back and
   * forgets it. `pkce: false` sends no challenge (and forgets an old verifier).
   * Without a usable `sessionStorage` the start goes without a challenge.
   */
  redirectToSocialSignIn = async (
    provider: SocialProvider | string,
    options: SocialRedirectOptions = {},
  ): Promise<void> => {
    const location = browserLocation();
    if (!location) {
      throw new NorbixError({
        message: 'redirectToSocialSignIn needs a browser; use socialSignInUrl on a server.',
        status: 0,
        code: 'NORBIX_NOT_BROWSER',
      });
    }
    const { pkce = true, ...urlOptions } = options;
    clearPkceVerifier('signIn', provider);
    let codeChallenge: string | undefined;
    if (pkce) {
      const pair = await createPkcePair();
      if (storePkceVerifier('signIn', provider, pair.codeVerifier))
        codeChallenge = pair.codeChallenge;
    }
    location.assign(this.socialSignInUrl(provider, { ...urlOptions, codeChallenge }));
  };

  /**
   * Read what the gateway sent the browser back with. `url` defaults to the
   * current page. Tokens never travel in the URL: only a one-time code
   * (`code`, `provider`, and `intent=link` for a link) or `error`.
   */
  readSocialReturn = (url?: string | URL): SocialReturn => parseSocialReturn(url);

  /**
   * The return page in one call: read the answer (`url` defaults to the current
   * page) and, for a sign-in code, exchange it. A link code is handed back
   * untouched (`kind: 'link'`) — finish it with
   * `api.membership.finishLinkIdentity` as the signed-in user. The SDK does not
   * store the token: call `norbix.setBearerToken(result.bearerToken)`.
   *
   * Sends the verifier `redirectToSocialSignIn` kept for this provider, if
   * any, and forgets it — also when the exchange fails, because the code is
   * used up either way. A `codeVerifier` in `options` wins.
   */
  completeSocialSignIn = async (
    url?: string | URL,
    options: RequestOverrideOptions & { codeVerifier?: string } = {},
  ): Promise<SocialSignInCompletion> => {
    const answer = this.readSocialReturn(url);
    if (answer.kind === 'mergeRequired') {
      // The merge route needs the verifier of this start: hand it back (and forget it here).
      const verifier = options.codeVerifier ?? takePkceVerifier('signIn', answer.provider);
      return verifier ? { ...answer, codeVerifier: verifier } : answer;
    }
    if (answer.kind !== 'signIn') return answer;
    const kept = takePkceVerifier('signIn', answer.provider);
    const result = await this.exchangeSocialCode(answer.provider, answer.code, {
      ...options,
      codeVerifier: options.codeVerifier ?? kept,
    });
    return { kind: 'signedIn', provider: answer.provider, result };
  };

  /**
   * `completeSocialSignIn` for a `browserSession` client: reads the return
   * page and trades a sign-in code with `exchangeSocialCodeForBrowserSession`,
   * sending the PKCE verifier `redirectToSocialSignIn` kept (and forgetting it,
   * also on failure). The browser then holds the session cookie; nothing is
   * stored by the SDK. `link`, `error` and `none` answer as `completeSocialSignIn`.
   */
  completeSocialSignInToBrowserSession = async (
    url?: string | URL,
    options: RequestOverrideOptions & { codeVerifier?: string } = {},
  ): Promise<SocialBrowserSessionCompletion> => {
    const answer = this.readSocialReturn(url);
    if (answer.kind === 'mergeRequired') {
      const verifier = options.codeVerifier ?? takePkceVerifier('signIn', answer.provider);
      return verifier ? { ...answer, codeVerifier: verifier } : answer;
    }
    if (answer.kind !== 'signIn') return answer;
    const kept = takePkceVerifier('signIn', answer.provider);
    const result = await this.exchangeSocialCodeForBrowserSession(answer.provider, answer.code, {
      ...options,
      codeVerifier: options.codeVerifier ?? kept,
    });
    return { kind: 'signedIn', provider: answer.provider, result };
  };

  /**
   * Native apps (React Native, Expo; no platform dependency): the browser way
   * on a phone, with PKCE. Makes a verifier and answers the start URL (with
   * `returnUrl` = your app link and the S256 `codeChallenge`) and the
   * verifier. The app link must be saved, exactly, in the project's Membership
   * → App return addresses. Open `url` in the system browser auth session
   * (e.g. `expo-web-browser` `openAuthSessionAsync(url, returnUrl)`), keep
   * `codeVerifier` in memory, and when the app's callback opens call
   * `completeSocialSignInFromUrl`. Nothing is stored. Prefer
   * `signInWithIdToken` when the provider has a native sign-in.
   */
  beginSocialSignIn = async (
    provider: SocialProvider | string,
    options: BeginSocialSignInOptions,
  ): Promise<SocialSignInStart> => {
    if (!options?.returnUrl) {
      throw new NorbixError({
        message:
          'beginSocialSignIn needs a returnUrl: the app link saved in Membership → App return addresses.',
        status: 0,
        code: 'NORBIX_NO_RETURN_URL',
      });
    }
    const pair = await createPkcePair();
    const url = this.socialSignInUrl(provider, {
      returnUrl: options.returnUrl,
      env: options.env,
      codeChallenge: pair.codeChallenge,
    });
    return { url, codeVerifier: pair.codeVerifier };
  };

  /**
   * Native apps: the other half of `beginSocialSignIn`. Reads the app callback
   * the auth session ended on (`com.example.app://auth/callback?code=…&provider=…`,
   * or just its query) and, for a sign-in code, exchanges it with
   * `codeVerifier`. Answers like `completeSocialSignIn`: `signedIn` (call
   * `norbix.setBearerToken(result.bearerToken)`), `link`, `error` (a reason
   * such as `access_denied`, `email_in_use`, `state_mismatch`) or `none`.
   * Touches no browser storage.
   */
  completeSocialSignInFromUrl = async (
    callbackUrl: string,
    options: RequestOverrideOptions & { codeVerifier: string },
  ): Promise<SocialSignInCompletion> => {
    const answer = parseSocialReturn(callbackUrl);
    if (answer.kind === 'mergeRequired') return { ...answer, codeVerifier: options.codeVerifier };
    if (answer.kind !== 'signIn') return answer;
    const result = await this.exchangeSocialCode(answer.provider, answer.code, options);
    return { kind: 'signedIn', provider: answer.provider, result };
  };

  /**
   * POST /{version}/membership/auth/social/{provider}/id-token. Native sign-in
   * on a phone: the app signs in with the provider's own SDK (Sign in with
   * Apple, Google Sign-In, Facebook, Microsoft, Okta) and sends the token it
   * got. Norbix checks the token's signature, issuer, audience (your app),
   * expiry and nonce, and answers the same JWT as `exchangeSocialCode`. Call
   * `norbix.setBearerToken(result.bearerToken)`.
   *
   * Send `idToken`, or for Facebook on Android `accessToken`. `rawNonce`: from
   * `createNonce()`, required when the token carries a nonce. GitHub and X
   * have no ID token: use the browser way (`beginSocialSignIn`). Errors:
   * CM-ERRORS-MEMBERSHIP-063 (token refused, `context.Reason`), -049 (provider
   * not offered), -054 (refused: `email_in_use`, `invite_only`, …).
   */
  signInWithIdToken = async (
    provider: SocialProvider | string,
    input: SignInWithIdTokenInput,
    options: RequestOverrideOptions = {},
  ): Promise<SocialSignInResult> => {
    if (!input?.idToken && !input?.accessToken) {
      throw new NorbixError({
        message:
          'signInWithIdToken needs an idToken (or, for Facebook on Android, an accessToken).',
        status: 0,
        code: 'NORBIX_NO_ID_TOKEN',
      });
    }
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/id-token',
      method: 'POST',
      request: {
        provider,
        idToken: input.idToken,
        accessToken: input.accessToken,
        rawNonce: input.rawNonce,
        givenName: input.givenName,
        familyName: input.familyName,
      },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      ...options,
    });
    return socialResultOf(answer);
  };

  /**
   * `signInWithIdToken` with `mode: 'session'`: the same checks, ending in the
   * native server session (`sessionId`, no JWT) — for a server that relays a
   * phone's provider token. Sends no cookie and no token. Needs a gateway
   * released after ms-v2.6.39.
   */
  signInWithIdTokenForSession = async (
    provider: SocialProvider | string,
    input: SignInWithIdTokenInput,
    options: RequestOverrideOptions = {},
  ): Promise<SocialSessionSignInResult> => {
    if (!input?.idToken && !input?.accessToken) {
      throw new NorbixError({
        message:
          'signInWithIdTokenForSession needs an idToken (or, for Facebook on Android, an accessToken).',
        status: 0,
        code: 'NORBIX_NO_ID_TOKEN',
      });
    }
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/id-token',
      method: 'POST',
      request: {
        provider,
        idToken: input.idToken,
        accessToken: input.accessToken,
        rawNonce: input.rawNonce,
        givenName: input.givenName,
        familyName: input.familyName,
        mode: 'session',
      },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      omitCookies: true,
      ...options,
    });
    return socialSessionResultOf(answer);
  };

  /**
   * POST /{version}/membership/auth/social/{provider}/merge — the merge step
   * (gateway docs/tasks/social-merge-step.md). A sign-in answered
   * `merge_required` (`readSocialMergeRequired(err)` on a `signInWithIdToken` /
   * `exchangeSocialCode` error, or `kind: 'mergeRequired'` from
   * `completeSocialSignIn` / `readSocialReturn`): the provider proved an e-mail
   * that one of the project's password accounts has but never verified. Ask
   * the person for that account's password and send it with the ticket. Right
   * password: the e-mail is verified, the provider is linked to the account,
   * and the answer is the exchange's (`bearerToken`, `userId`, …) — call
   * `norbix.setBearerToken(result.bearerToken)`. Wrong password: 401
   * `CM-ERRORS-MEMBERSHIP-069`, `context.AttemptsLeft` tries left (5 per ticket,
   * each also counting toward the account's own lockout). A used, expired or
   * foreign ticket, or a wrong `codeVerifier`: 400 `CM-ERRORS-MEMBERSHIP-070`
   * (start the sign-in again). Sends no credentials.
   */
  mergeSocialSignIn = async (
    provider: SocialProvider | string,
    input: MergeSocialSignInInput,
    options: RequestOverrideOptions = {},
  ): Promise<SocialSignInResult> => {
    assertMergeInput(input);
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/merge',
      method: 'POST',
      request: {
        provider,
        ticket: input.ticket,
        password: input.password,
        codeVerifier: input.codeVerifier,
      },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      ...options,
    });
    return socialResultOf(answer);
  };

  /**
   * `mergeSocialSignIn` with `mode: 'session'`: the same checks, ending in the
   * native server session (`sessionId`, no JWT) — for a server relay. Sends no
   * cookie and no token.
   */
  mergeSocialSignInForSession = async (
    provider: SocialProvider | string,
    input: MergeSocialSignInInput,
    options: RequestOverrideOptions = {},
  ): Promise<SocialSessionSignInResult> => {
    assertMergeInput(input);
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/merge',
      method: 'POST',
      request: {
        provider,
        ticket: input.ticket,
        password: input.password,
        codeVerifier: input.codeVerifier,
        mode: 'session',
      },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      omitCookies: true,
      ...options,
    });
    return socialSessionResultOf(answer);
  };

  /**
   * `mergeSocialSignIn` with `mode: 'browserSession'`: the browser gets the
   * session cookie, the answer carries the user's public data only. Same-site
   * only (a cross-site call is refused before the ticket is touched).
   */
  mergeSocialSignInForBrowserSession = async (
    provider: SocialProvider | string,
    input: MergeSocialSignInInput,
    options: RequestOverrideOptions = {},
  ): Promise<SocialBrowserSessionSignInResult> => {
    assertMergeInput(input);
    const answer = await this.transport.send<CodeMashApi2.SocialSignInTokenResponse | undefined>({
      target: 'api',
      path: '/{version}/membership/auth/social/{provider}/merge',
      method: 'POST',
      request: {
        provider,
        ticket: input.ticket,
        password: input.password,
        codeVerifier: input.codeVerifier,
        mode: 'browserSession',
      },
      pathParams: ['provider'],
      scope: 'unauthenticated',
      requiresBrowserSession: true,
      ...options,
    });
    return socialBrowserResultOf(answer);
  };

  /**
   * The `merge_required` answer in a failed `signInWithIdToken` /
   * `exchangeSocialCode` (a `NorbixError` with `CM-ERRORS-MEMBERSHIP-068`), or
   * `undefined` when the error is something else. Same as the top-level
   * `readSocialMergeRequired()` export.
   */
  readSocialMergeRequired = readSocialMergeRequired;

  /**
   * A fresh nonce for `signInWithIdToken`: `{ rawNonce, hashedNonce }`. Same as
   * the top-level `createNonce()` export.
   */
  createNonce = createNonce;
  // @hand-written:end
}

/**
 * `meta.passwordChangeRequired` is `"true"` when the typed password breaks the
 * project's current rule; the key is absent otherwise (`meta` is a string map).
 */
function passwordChangeOf(meta: { [key: string]: string } | undefined): {
  passwordChangeRequired?: true;
} {
  return meta?.['passwordChangeRequired'] === 'true' ? { passwordChangeRequired: true } : {};
}

/** The social sign-in answer (exchange or ID token) as the app's result. */
function socialResultOf(
  answer: CodeMashApi2.SocialSignInTokenResponse | undefined,
): SocialSignInResult {
  if (!answer?.bearerToken) {
    throw new NorbixError({
      message: 'The social sign-in answer carries no bearer token.',
      status: 0,
      code: 'NORBIX_NO_TOKEN',
    });
  }
  return {
    bearerToken: answer.bearerToken,
    userId: answer.userId,
    displayName: answer.displayName,
    expiresAt: answer.expiresAt,
    credentialVersion: answer.meta?.['credentialVersion'],
  };
}

/** The server form's answer: the session id is required; a JWT in it is dropped. */
function socialSessionResultOf(
  answer: CodeMashApi2.SocialSignInTokenResponse | undefined,
): SocialSessionSignInResult {
  if (!answer?.sessionId) {
    throw new NorbixError({
      message:
        'The social sign-in answer carries no session id (the gateway may be older than social sessions).',
      status: 0,
      code: 'NORBIX_NO_SESSION',
    });
  }
  return {
    sessionId: answer.sessionId,
    userId: answer.userId,
    displayName: answer.displayName,
    expiresAt: answer.expiresAt,
    credentialVersion: answer.meta?.['credentialVersion'],
  };
}

/** The browser form's answer: public user data only — an id or a JWT never reaches the app. */
function socialBrowserResultOf(
  answer: CodeMashApi2.SocialSignInTokenResponse | undefined,
): SocialBrowserSessionSignInResult {
  return {
    userId: answer?.userId,
    displayName: answer?.displayName,
    expiresAt: answer?.expiresAt,
    credentialVersion: answer?.meta?.['credentialVersion'],
  };
}

/** The error code of the merge step's "password needed" answer. */
export const SOCIAL_MERGE_REQUIRED_CODE = 'CM-ERRORS-MEMBERSHIP-068';

function assertMergeInput(input: MergeSocialSignInInput): void {
  if (!input?.ticket || !input?.password) {
    throw new NorbixError({
      message:
        'mergeSocialSignIn needs the ticket of the merge_required answer and the password of the existing account.',
      status: 0,
      code: 'NORBIX_NO_MERGE_INPUT',
    });
  }
}

/**
 * Read a `merge_required` answer (`CM-ERRORS-MEMBERSHIP-068`, HTTP 409) out of a
 * failed social sign-in: `{ provider, ticket, email, message, nextStep }`, or
 * `undefined` when the error is something else. The values come from the
 * error's `context` (`Ticket`, `Provider`, `Email`, `NextStep`).
 */
export function readSocialMergeRequired(err: unknown): SocialMergeRequired | undefined {
  if (!(err instanceof NorbixError)) return undefined;
  const item = err.fieldErrors.find((e) => e.errorCode === SOCIAL_MERGE_REQUIRED_CODE);
  if (!item && err.code !== SOCIAL_MERGE_REQUIRED_CODE) return undefined;
  const meta = item?.meta ?? {};
  const ticket = meta['Ticket'] ?? undefined;
  const provider = meta['Provider'] ?? undefined;
  if (!ticket || !provider) return undefined;
  return {
    provider,
    ticket,
    email: meta['Email'] ?? undefined,
    message: item?.message ?? err.message,
    nextStep: meta['NextStep'] ?? undefined,
  };
}
