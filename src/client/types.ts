/**
 * Configuration for the Norbix client.
 *
 * Auth modes:
 *  - **API key** — long-lived, server-side. Set `apiKey` in code or
 *    `NORBIX_API_KEY` in the environment. Acts as a service identity.
 *  - **JWT bearer** — short-lived, on behalf of a user. Set `bearerToken`
 *    directly, or call `norbix.login(...)` to exchange credentials for one.
 *  - **Cookie session** — a native Norbix session, no token at all. Set
 *    `auth` (see {@link NorbixAuthMode}); it cannot be combined with the two
 *    above and it ignores `NORBIX_API_KEY` / `NORBIX_BEARER_TOKEN`.
 *
 * If both are configured, the bearer token wins (most specific wins). If
 * neither is set at construction, you must call `login()` before making any
 * other call — otherwise the first request throws.
 *
 * Scoping rule:
 *  - `projectId` is required (or `NORBIX_PROJECT_ID` env var).
 *  - `accountId` is optional. When set, it is sent as the
 *    `norbix-account-id` header. Sign-up, accepting an invitation, listing
 *    regions and verifying the account need no token and no `accountId`
 *    (`verifyAccount` takes the account id in its request).
 *
 * Env vars (Node only — silently ignored in the browser):
 *   NORBIX_API_KEY
 *   NORBIX_BEARER_TOKEN
 *   NORBIX_PROJECT_ID
 *   NORBIX_ACCOUNT_ID
 *   NORBIX_REGION
 *   NORBIX_LANGUAGE
 *   NORBIX_API_URL
 *   NORBIX_HUB_URL
 *   NORBIX_API_VERSION
 *   NORBIX_HUB_VERSION
 *   NORBIX_TIMEOUT_MS
 */
export interface NorbixConfig {
  /**
   * Run the client without a token. Leave unset for the API key / JWT modes.
   *
   * In every mode here no `Authorization` header ever leaves the client, no
   * call is refused up front for lack of a token, `refreshBearerToken` is never
   * called, redirects are not followed (a 3xx is a `NORBIX_UNEXPECTED_REDIRECT`
   * error) and `retry.maxRetries` defaults to 0.
   */
  auth?: NorbixAuthMode;

  /**
   * Long-lived API key, typically used for service-to-service calls. The SDK
   * sends it as `Authorization: Bearer <apiKey>` until a JWT bearer token
   * takes over (set explicitly or via `login`). Falls back to `NORBIX_API_KEY`.
   */
  apiKey?: string;

  /**
   * Short-lived JWT bearer token, typically obtained from a login flow.
   * Takes precedence over `apiKey` when both are set. Falls back to
   * `NORBIX_BEARER_TOKEN`.
   */
  bearerToken?: string;

  /** Project the SDK operates against. Falls back to `NORBIX_PROJECT_ID`. */
  projectId?: string;

  /**
   * Optional account ID, sent as the `norbix-account-id` header. Falls back
   * to `NORBIX_ACCOUNT_ID`.
   */
  accountId?: string;

  /**
   * Project environment every request targets, sent as the `norbix-env`
   * header. Each project owns a set of named environments; `PROD` always
   * exists and is the default. A non-PROD env (e.g. `TEST`, `STAGING`) scopes
   * every read and write to that environment's integrations — there is no
   * cross-env fallback. Defaults to `PROD`. Falls back to `NORBIX_ENV`.
   *
   * Override per call via the `env` option on any request, or switch the
   * client default at runtime with `setEnv(...)`.
   */
  env?: string;

  /**
   * Norbix region every request targets, sent as the `nb-region` header
   * (a region code, e.g. `nb-eu-germany`). Unlike `env`, there is no default
   * region — when unset, no header is sent and the backend picks the project's
   * primary region. Falls back to `NORBIX_REGION`.
   *
   * When the client uses the SDK's default base URLs, setting a region also
   * composes the regional Hub URL (`https://nb-eu-germany.hub.norbix.ai`).
   * API calls go to the project's own host (`https://pr-<hex>.api.norbix.ai`),
   * which already follows the project's region. A user-supplied custom
   * `baseUrl` is never rewritten.
   *
   * Override per call via the `region` option on any request (header only —
   * never changes the URL), or switch the client default at runtime with
   * `setRegion(...)`.
   */
  region?: string;

  /**
   * Language the caller wants answers in, sent as the standard
   * `Accept-Language` header on every request — a single tag (`lt`) or a
   * weighted list (`lt-LT, en;q=0.8`). The gateway picks the best match among
   * the project's languages and falls back to the project's default language
   * when nothing matches; it says which one it used in `Content-Language`
   * (see `onResponse`). There is no default — when unset no header is sent.
   * `Accept-Language` is the only language input: the old `cultureCode`
   * request field and the `CultureCode` / `norbix-language` headers are gone.
   * Falls back to `NORBIX_LANGUAGE`.
   *
   * Override per call via the `language` option on any request, or switch the
   * client default at runtime with `setLanguage(...)`.
   */
  language?: string;

  /**
   * Override default base URLs. Useful for custom domains,
   * staging environments, or pointing the SDK at localhost in tests.
   * Each URL falls back to its env var (`NORBIX_API_URL`, `NORBIX_HUB_URL`).
   *
   * A project's API calls go to its own host when the API URL allows it: a
   * norbix.ai API address (`https://api.norbix.ai`, `https://<region>.api.norbix.ai`)
   * becomes `https://pr-<hex>.api.norbix.ai`; an install on its own domain
   * that serves project hosts gives a template such as
   * `https://{projectHostLabel}.api.example.com` (its `/echo` →
   * `apiUrlTemplate`), filled per project. Any other URL is used as given.
   */
  baseUrl?: {
    api?: string;
    hub?: string;
  };

  /** API version segment used in `{version}` route tokens. Defaults to `v3`. */
  apiVersion?: string;
  hubVersion?: string;

  /** Request timeout in milliseconds. Defaults to 30_000. */
  timeoutMs?: number;

  /**
   * Optional fetch implementation. Useful for testing (`vi.fn()`) or for
   * environments where global `fetch` is unavailable.
   */
  fetch?: typeof globalThis.fetch;

  /** Extra headers attached to every request. */
  defaultHeaders?: Record<string, string>;

  /** Hook called once per request before it is sent. */
  onRequest?: (info: { url: string; method: string; headers: Headers }) => void;

  /**
   * Hook called once per response, regardless of success/failure.
   * `contentLanguage` is the `Content-Language` the gateway answered with (the
   * language it actually used for translated fields), when it sent one.
   */
  onResponse?: (info: {
    url: string;
    status: number;
    durationMs: number;
    contentLanguage?: string;
  }) => void;

  /**
   * Transport retry policy for transient failures (429/5xx/network/timeout).
   * Defaults are conservative; set to 0 to disable.
   */
  retry?: {
    /** Number of retries after the initial attempt. Default: 2 */
    maxRetries?: number;
    /** Base delay for exponential backoff. Default: 250 */
    baseDelayMs?: number;
    /** Maximum delay cap. Default: 5_000 */
    maxDelayMs?: number;
  };

  /**
   * Optional token refresh callback. If provided and a request fails with 401,
   * the transport will call this to obtain a new bearer token and retry once.
   *
   * The callback should return the new JWT bearer token string (without "Bearer ").
   *
   * Project users get no refresh token from sign-in: when their bearer token
   * expires the call fails with 401 and the app shows sign-in again. A token in
   * use is renewed by the server instead (see `onSessionToken`).
   */
  refreshBearerToken?: (info: { url: string; status: 401 }) => Promise<string | undefined>;

  /**
   * Called when the server renews the stored bearer token. A project user's
   * token lives a sliding 12 hours (30 days with `rememberMe`), never more than
   * 90 days from sign-in; once less than half of that is left, an answer
   * carries a fresh token in the `norbix-session-token` header. The client
   * then uses the new token for every later call and calls this so the app can
   * save it (the old token still works until it expires).
   *
   * Only for the stored token (`bearerToken`, `login`, `setBearerToken`): never
   * for an API key, a per-call `bearerToken` or a cookie session. Not copied by
   * `with()`; pass it there again if the new client needs one.
   */
  onSessionToken?: (token: string) => void;

  /**
   * Transport middleware chain. Each middleware can observe or mutate the
   * request and response, and can choose to retry/short-circuit if desired.
   */
  middleware?: Array<
    (ctx: {
      url: string;
      init: RequestInit;
      attempt: number;
      next: () => Promise<Response>;
    }) => Promise<Response>
  >;
}

/**
 * The token-free client modes.
 *
 *  - `none` — anonymous: public routes and `api.auth.signIn`, in a Node process.
 *  - `session` — Node only. `sessionId` comes from `api.auth.signIn` and is sent
 *    as the `ss-id` cookie. One client per user: never share it between requests
 *    of different users.
 *  - `browserSession` — browser only, same-site hosts only. The browser holds the
 *    cookie (`credentials: 'include'`); the SDK never sees it.
 */
export type NorbixAuthMode =
  { type: 'none' } | { type: 'session'; sessionId: string } | { type: 'browserSession' };

/**
 * Internal resolved config. The Norbix class fills required fields from
 * NorbixConfig + env vars + defaults before constructing the transport.
 */
export interface ResolvedNorbixConfig {
  auth?: NorbixAuthMode;
  apiKey?: string;
  bearerToken?: string;
  projectId: string;
  accountId?: string;
  /** Resolved project environment. Defaults to `PROD`. */
  env: string;
  /** Resolved Norbix region (e.g. `nb-eu-germany`). No default — may be unset. */
  region?: string;
  /** Resolved `Accept-Language` value. No default — may be unset. */
  language?: string;
  baseUrl: { api: string; hub: string };
  /**
   * The API address without a project's host label (`https://api.norbix.ai`,
   * or the install's address on its own domain). Not used for the social
   * sign-in link any more: since sup_5mQE that runs on the project's host.
   */
  sharedApiBaseUrl?: string;
  apiVersion: string;
  hubVersion: string;
  timeoutMs: number;
  fetch: typeof globalThis.fetch;
  defaultHeaders: Record<string, string>;
  onRequest?: NorbixConfig['onRequest'];
  onResponse?: NorbixConfig['onResponse'];
  retry: Required<NonNullable<NorbixConfig['retry']>>;
  refreshBearerToken?: NorbixConfig['refreshBearerToken'];
  onSessionToken?: NorbixConfig['onSessionToken'];
  middleware: NonNullable<NorbixConfig['middleware']>;
}

/** Credentials for `norbix.login(...)`. Mirrors the /auth Authenticate DTO. */
export interface LoginCredentials {
  /** AuthProvider, e.g. 'credentials'. Defaults to 'credentials' if omitted. */
  provider?: string;
  userName?: string;
  password?: string;
  /** "Remember me": the token lives a sliding 30 days instead of 12 hours. */
  rememberMe?: boolean;
  /** OAuth-style access token + secret, used for federated providers. */
  accessToken?: string;
  accessTokenSecret?: string;
  /**
   * The 6-digit code of the second sign-in step, for a project that asks for an e-mailed code
   * after the password. The first call (no code) fails with `NorbixSignInCodeError`
   * (`kind: 'codeNeeded'`); send the same user name and password again with the code.
   * Sent as `meta.signInCode`.
   */
  signInCode?: string;
  meta?: Record<string, string>;
}

/** Shape of a successful /auth response. Just the fields the SDK uses. */
export interface LoginResponse {
  bearerToken?: string;
  /**
   * Not sent to project users — on 401 the app shows sign-in again. Only
   * account (Hub) sign-ins may still carry one.
   */
  refreshToken?: string;
  /** The user's id, `usr_…`. */
  userId?: string;
  userName?: string;
  displayName?: string;
  sessionId?: string;
  // ServiceStack adds many more — pass-through.
  [key: string]: unknown;
}

/** Credentials for `norbix.api.auth.signIn(...)` and `browserSignIn(...)`. */
export interface SignInCredentials {
  userName: string;
  password: string;
  /**
   * "Remember me". `true`: the session lives a sliding 30 days; `false` (the
   * default): a sliding 12 hours. Never more than 90 days from sign-in.
   */
  rememberMe?: boolean;
  /**
   * The 6-digit code of the second sign-in step, for a project that asks for an e-mailed code
   * after the password. The first call (no code) fails with `NorbixSignInCodeError`
   * (`kind: 'codeNeeded'`); send the same user name and password again with the code.
   */
  signInCode?: string;
}

/**
 * What `norbix.api.auth.signIn(...)` answers. No JWT is issued: a cookie session
 * has no use for one, and a JWT stays valid after sign-out.
 */
export interface SignInResult {
  /** The session credential. Send it as `auth: { type: 'session', sessionId }`. */
  sessionId: string;
  /** The user's id, `usr_…`. */
  userId?: string;
  /** Version of the credentials that were just verified. Changes with the password. */
  credentialVersion?: string;
  /**
   * True when the typed password breaks the project's current password rule
   * (the rule got stricter after the password was set). The sign-in still
   * succeeded: send the user to change their password. Absent otherwise.
   */
  passwordChangeRequired?: boolean;
}

/**
 * What `norbix.api.auth.browserSignIn(...)` answers: public user data only. The
 * browser holds the session cookie, and a backend in front of Norbix may answer
 * less than this.
 */
export interface BrowserSignInResult {
  /** The user's id, `usr_…`. */
  userId?: string;
  displayName?: string;
  /** Version of the credentials that were just verified. Changes with the password. */
  credentialVersion?: string;
  /**
   * True when the typed password breaks the project's current password rule
   * (the rule got stricter after the password was set). The sign-in still
   * succeeded: send the user to change their password. Absent otherwise.
   */
  passwordChangeRequired?: boolean;
}

/**
 * A social sign-in provider the gateway knows. Any case is accepted; a project
 * offers only the providers it has an enabled Membership integration for (the
 * public config lists them in `auth.socialSignIn`).
 */
export type SocialProvider =
  'google' | 'apple' | 'microsoft' | 'github' | 'facebook' | 'x' | 'okta';

/** Options of `api.auth.socialSignInUrl(...)` and `redirectToSocialSignIn(...)`. */
export interface SocialSignInUrlOptions {
  /**
   * Page to come back to, on success (`?code=…&provider=…`) and on failure
   * (`?error=…`). Absolute https (http only on localhost) with its origin in
   * the project's allowed origins, or exactly one of the project's app return
   * addresses (Membership → App return addresses, e.g. `myapp://auth/callback`).
   * Not sent: the environment's Admin Portal `/oauth/callback`; with no portal
   * either, the start is refused (CM-ERRORS-MEMBERSHIP-052).
   */
  returnUrl?: string;
  /** Project environment. Default: the client's `env`; PROD adds nothing to the URL. */
  env?: string;
  /**
   * PKCE S256 challenge (43 characters, see `createPkcePair`). The exchange
   * then needs the matching `codeVerifier`. CM-ERRORS-MEMBERSHIP-059 when it is
   * not a valid S256 challenge.
   */
  codeChallenge?: string;
}

/** Options of `api.auth.redirectToSocialSignIn(...)`: the URL options plus PKCE. */
export interface SocialRedirectOptions extends Omit<SocialSignInUrlOptions, 'codeChallenge'> {
  /** Default true: make a verifier, keep it in sessionStorage and send its challenge. */
  pkce?: boolean;
}

/**
 * Options of `api.auth.beginSocialSignIn(...)` (native apps: React Native,
 * Expo): the browser way on a phone.
 */
export interface BeginSocialSignInOptions {
  /**
   * The app link the sign-in comes back to (`com.example.app://auth/callback`,
   * or a universal / App Link). It must be saved, exactly, in the project's
   * Membership → App return addresses (`hub.membership.updateAppReturnUrls`).
   */
  returnUrl: string;
  /** Project environment. Default: the client's `env`; PROD adds nothing to the URL. */
  env?: string;
}

/** What `api.auth.beginSocialSignIn(...)` answers. */
export interface SocialSignInStart {
  /** Open it in the system browser auth session (never an embedded WebView). */
  url: string;
  /**
   * Keep it in memory until the app's callback opens, then pass it to
   * `completeSocialSignInFromUrl`. Never put it in a URL or in storage other apps can read.
   */
  codeVerifier: string;
}

/** Options of `api.membership.redirectToLinkIdentity(...)`. */
export interface LinkRedirectOptions {
  /** Page to come back to; same rules as `SocialSignInUrlOptions.returnUrl`. */
  returnUrl?: string;
  /** Default true: make a verifier, keep it in sessionStorage and send its challenge. */
  pkce?: boolean;
}

/**
 * What `api.auth.signInWithIdToken(...)` sends: the token the provider's own
 * sign-in gave the app on the phone (Sign in with Apple, Google Sign-In,
 * Facebook, Microsoft, Okta). Send `idToken`, or for Facebook on Android
 * `accessToken`.
 */
export interface SignInWithIdTokenInput {
  /** The provider's ID token (a JWT). */
  idToken?: string;
  /** Facebook on Android only: the Facebook access token, checked with Facebook instead of an ID token. */
  accessToken?: string;
  /**
   * The random value from `createNonce()` (`rawNonce`). Required when the token
   * carries a nonce, refused when it carries none. The token may carry it raw
   * or as its SHA-256 hex (Apple gets `hashedNonce`).
   */
  rawNonce?: string;
  /** Apple only: the given name the app received on the user's first sign-in. */
  givenName?: string;
  /** Apple only: the family name the app received on the user's first sign-in. */
  familyName?: string;
}

/**
 * What `api.auth.exchangeSocialCode(...)` answers: the same JWT a project
 * password sign-in gives with "Remember me" (no refresh token, no cookie
 * session). For a cookie session use `exchangeSocialCodeForSession` (server)
 * or `exchangeSocialCodeForBrowserSession` (browser).
 */
export interface SocialSignInResult {
  /** The JWT. Use it as a bearer token: `norbix.setBearerToken(bearerToken)`. */
  bearerToken: string;
  /** The user's id, `usr_…`. */
  userId?: string;
  displayName?: string;
  /** When the JWT expires (ISO 8601). */
  expiresAt?: string;
  /** Version of the user's credentials when the token was issued. */
  credentialVersion?: string;
}

/**
 * What `api.auth.exchangeSocialCodeForSession(...)` and
 * `api.auth.signInWithIdTokenForSession(...)` answer (server form): the native
 * server session a password sign-in creates (`api.auth.signIn`) — revocable
 * with `api.auth.signOut`, a sliding 30 days, never past 90 — and public user
 * data. No JWT is issued. Needs a gateway
 * released after ms-v2.6.39 (the first with social sessions).
 */
export interface SocialSessionSignInResult {
  /**
   * The session credential. Keep it server-side (an `HttpOnly` cookie of your
   * own) and send it as `auth: { type: 'session', sessionId }`. Never put it
   * in a URL, browser storage, app state or logs.
   */
  sessionId: string;
  /** The user's id, `usr_…`. */
  userId?: string;
  displayName?: string;
  /** When the session ends if it is not used (ISO 8601); each use slides it. */
  expiresAt?: string;
  /** Version of the user's credentials when the session started. */
  credentialVersion?: string;
}

/**
 * What `api.auth.exchangeSocialCodeForBrowserSession(...)` answers (browser
 * form): public user data only. The browser holds the session cookie.
 */
export interface SocialBrowserSessionSignInResult {
  /** The user's id, `usr_…`. */
  userId?: string;
  displayName?: string;
  /** When the session ends if it is not used (ISO 8601); each use slides it. */
  expiresAt?: string;
  /** Version of the user's credentials when the session started. */
  credentialVersion?: string;
}

/** What `api.auth.completeSocialSignInToBrowserSession(...)` answers. */
export type SocialBrowserSessionCompletion =
  | { kind: 'signedIn'; provider: string; result: SocialBrowserSessionSignInResult }
  | { kind: 'link'; provider: string; code: string }
  | {
      kind: 'mergeRequired';
      provider: string;
      ticket: string;
      email?: string;
      codeVerifier?: string;
    }
  | { kind: 'error'; error: string; provider?: string }
  | { kind: 'none' };

/**
 * What the app page that the gateway sends the browser back to holds, read by
 * `api.auth.readSocialReturn(...)`:
 *  - `signIn`: a one-time sign-in code (2 minutes, once) — exchange it;
 *  - `link`: a one-time link code — finish with `api.membership.finishLinkIdentity`
 *    as the same signed-in user who started the link;
 *  - `error`: the gateway refused; `error` is a reason such as `email_in_use`,
 *    `invite_only`, `user_blocked`, `access_denied` or `state_mismatch`;
 *  - `none`: the page was opened without a social sign-in answer.
 */
export type SocialReturn =
  | { kind: 'signIn'; provider: string; code: string }
  | { kind: 'link'; provider: string; code: string }
  | { kind: 'mergeRequired'; provider: string; ticket: string; email?: string }
  | { kind: 'error'; error: string; provider?: string }
  | { kind: 'none' };

/**
 * The merge step of a social sign-in (`merge_required`, `CM-ERRORS-MEMBERSHIP-068`,
 * HTTP 409): the provider proved an e-mail that one of the project's password
 * accounts has but never verified. Show one password step for that account
 * (`email` is masked, `k***@example.com`) and call
 * `api.auth.mergeSocialSignIn(provider, { ticket, password, codeVerifier })`.
 * The ticket lives 5 minutes and allows 5 password tries.
 */
export interface SocialMergeRequired {
  provider: string;
  ticket: string;
  /** The existing account's e-mail, masked. */
  email?: string;
  /** The gateway's explanation. */
  message?: string;
  /** What the app does now, in words (`context.NextStep`). */
  nextStep?: string;
}

/** The input of `api.auth.mergeSocialSignIn`. */
export interface MergeSocialSignInInput {
  /** The ticket from the `merge_required` answer. */
  ticket: string;
  /** The password of the existing account. */
  password: string;
  /**
   * The PKCE verifier of the web start (`completeSocialSignIn` hands it back in
   * its `mergeRequired` answer). Required when the start had a challenge; leave
   * it out for a native (ID token) sign-in.
   */
  codeVerifier?: string;
}

/** What `api.membership.completeLinkIdentity(...)` answers. */
export type LinkIdentityCompletion =
  | { kind: 'linked'; provider: string }
  | { kind: 'signIn'; provider: string; code: string }
  | { kind: 'error'; error: string; provider?: string }
  | { kind: 'none' };

/** What `api.auth.completeSocialSignIn(...)` answers. */
export type SocialSignInCompletion =
  | { kind: 'signedIn'; provider: string; result: SocialSignInResult }
  | { kind: 'link'; provider: string; code: string }
  /**
   * The merge step: ask for the existing account's password and call
   * `mergeSocialSignIn(provider, { ticket, password, codeVerifier })`.
   * `codeVerifier` is the PKCE verifier kept for this start (already taken
   * out of `sessionStorage`); pass it on, the gateway needs it.
   */
  | {
      kind: 'mergeRequired';
      provider: string;
      ticket: string;
      email?: string;
      codeVerifier?: string;
    }
  | { kind: 'error'; error: string; provider?: string }
  | { kind: 'none' };
