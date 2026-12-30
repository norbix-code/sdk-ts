import { ApiNamespace } from '../api/index.js';
import { HubNamespace } from '../hub/index.js';
import { CollectionResource } from '../resources/collection.js';
import { PushResource } from '../resources/push.js';
import { NorbixSseClient, aiChatClient } from '../sse/client.js';
import { NorbixInboxClient } from '../sse/inbox.js';
import type { NorbixSseClientOptions } from '../sse/types.js';

import { loadEnvConfig } from './env.js';
import { NorbixError } from './errors.js';
import { projectApiBaseUrl } from './projectHost.js';
import { Transport } from './transport.js';
import type {
  LoginCredentials,
  LoginResponse,
  NorbixAuthMode,
  NorbixConfig,
  ResolvedNorbixConfig,
} from './types.js';

const DEFAULT_BASE_URL_API = 'https://api.norbix.ai';
const DEFAULT_BASE_URL_HUB = 'https://hub.norbix.ai';
const DEFAULT_VERSION = 'v3';
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_RETRY = { maxRetries: 2, baseDelayMs: 250, maxDelayMs: 5_000 } as const;

/**
 * Single entry point for the Norbix SDK.
 *
 * ```ts
 * // Service-to-service: long-lived API key
 * const norbix = new Norbix({ apiKey: '...', projectId: '...' });
 *
 * // User-on-behalf-of: log in, then act as the user
 * const norbix = new Norbix({ projectId: '...' });
 * await norbix.login({ userName: 'alice', password: '...' });
 * await norbix.api.database.find({ collectionName: 'orders' });
 *
 * // Cookie session, no token: one client per user
 * const anon = new Norbix({ projectId: '...', auth: { type: 'none' } });
 * const { sessionId } = await anon.api.auth.signIn({ userName: 'alice', password: '...' });
 * const user = new Norbix({ projectId: '...', auth: { type: 'session', sessionId } });
 *
 * // Zero-config: read everything from NORBIX_* env vars
 * const norbix = new Norbix();
 * ```
 */
export class Norbix {
  public readonly api: ApiNamespace;
  public readonly hub: HubNamespace;
  /**
   * End-user notifications. `notifications.push` registers this app's device
   * for push and reads / marks the signed-in user's push messages (API host,
   * project-user token).
   */
  public readonly notifications: { readonly push: PushResource };

  private cfg: ResolvedNorbixConfig;
  private transport: Transport;

  /**
   * Whether each base URL is the SDK default (not user/env supplied). Only
   * default base URLs are ever rewritten when a region is set; a custom
   * `baseUrl` is never touched.
   */
  private readonly usesDefaultBaseUrl: { api: boolean; hub: boolean };

  /** The API base URL as the user gave it (option or `NORBIX_API_URL`); unset for the SDK default. */
  private readonly configuredApiUrl?: string;

  /** Create a client using explicit configuration (readable alternative to `new Norbix(...)`). */
  static create(
    config: NorbixConfig = {},
    opts?: { envSource?: Record<string, string | undefined> },
  ) {
    return new Norbix(config, opts);
  }

  /**
   * Create a client from environment variables only (still allows injecting envSource for tests).
   * Equivalent to `new Norbix({}, opts)`.
   */
  static fromEnv(opts?: { envSource?: Record<string, string | undefined> }) {
    return new Norbix({}, opts);
  }

  constructor(
    config: NorbixConfig = {},
    opts?: { envSource?: Record<string, string | undefined> },
  ) {
    const env = loadEnvConfig(opts?.envSource);
    const auth = config.auth;
    if (auth) assertAuthMode(auth, config);

    const fetchImpl = config.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function') {
      throw new Error(
        'Norbix: no `fetch` implementation found. Pass `config.fetch` (e.g. node-fetch) on Node < 18.',
      );
    }

    const projectId = config.projectId ?? env.projectId;
    if (!projectId) {
      throw new Error(
        'Norbix: `projectId` is required. Pass it to the constructor or set NORBIX_PROJECT_ID.',
      );
    }

    const baseUrlApi = config.baseUrl?.api ?? env.apiUrl ?? DEFAULT_BASE_URL_API;
    const baseUrlHub = config.baseUrl?.hub ?? env.hubUrl ?? DEFAULT_BASE_URL_HUB;
    assertHttpUrl('baseUrl.api', baseUrlApi);
    assertHttpUrl('baseUrl.hub', baseUrlHub);
    this.usesDefaultBaseUrl = {
      api: config.baseUrl?.api === undefined && env.apiUrl === undefined,
      hub: config.baseUrl?.hub === undefined && env.hubUrl === undefined,
    };
    if (!this.usesDefaultBaseUrl.api) this.configuredApiUrl = baseUrlApi;

    const timeoutMs = config.timeoutMs ?? env.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new Error(
        `Norbix: invalid timeoutMs "${String(timeoutMs)}" (must be a positive number)`,
      );
    }

    const apiVersion = config.apiVersion ?? env.apiVersion ?? DEFAULT_VERSION;
    const hubVersion = config.hubVersion ?? env.hubVersion ?? DEFAULT_VERSION;
    if (!apiVersion) throw new Error('Norbix: apiVersion must be a non-empty string');
    if (!hubVersion) throw new Error('Norbix: hubVersion must be a non-empty string');

    const retry = {
      maxRetries: config.retry?.maxRetries ?? (auth ? 0 : DEFAULT_RETRY.maxRetries),
      baseDelayMs: config.retry?.baseDelayMs ?? DEFAULT_RETRY.baseDelayMs,
      maxDelayMs: config.retry?.maxDelayMs ?? DEFAULT_RETRY.maxDelayMs,
    };
    if (!Number.isFinite(retry.maxRetries) || retry.maxRetries < 0) {
      throw new Error(
        `Norbix: invalid retry.maxRetries "${String(retry.maxRetries)}" (must be >= 0)`,
      );
    }
    if (!Number.isFinite(retry.baseDelayMs) || retry.baseDelayMs < 0) {
      throw new Error(
        `Norbix: invalid retry.baseDelayMs "${String(retry.baseDelayMs)}" (must be >= 0)`,
      );
    }
    if (!Number.isFinite(retry.maxDelayMs) || retry.maxDelayMs < 0) {
      throw new Error(
        `Norbix: invalid retry.maxDelayMs "${String(retry.maxDelayMs)}" (must be >= 0)`,
      );
    }

    this.cfg = {
      auth,
      apiKey: auth ? undefined : (config.apiKey ?? env.apiKey),
      bearerToken: auth ? undefined : (config.bearerToken ?? env.bearerToken),
      projectId,
      accountId: config.accountId ?? env.accountId,
      env: config.env ?? env.env ?? 'PROD',
      region: config.region ?? env.region,
      language: config.language || env.language || undefined,
      baseUrl: {
        api: baseUrlApi,
        hub: baseUrlHub,
      },
      apiVersion,
      hubVersion,
      timeoutMs,
      fetch: fetchImpl.bind(globalThis),
      defaultHeaders: config.defaultHeaders ?? {},
      onRequest: config.onRequest,
      onResponse: config.onResponse,
      retry,
      refreshBearerToken: auth ? undefined : config.refreshBearerToken,
      onSessionToken: auth ? undefined : config.onSessionToken,
      middleware: config.middleware ?? [],
    };

    this.applyHostsToBaseUrls();

    this.transport = new Transport(this.cfg);
    this.api = new ApiNamespace(this.transport);
    this.hub = new HubNamespace(this.transport);
    this.notifications = { push: new PushResource(this.api.notifications) };
  }

  /**
   * (Re)compose the base URLs for the configured project and region.
   *
   * - API: a project's calls go to its own host. With the SDK default (or a
   *   norbix.ai API address written out) that is
   *   `https://pr-<32 hex>.api.norbix.ai` — no region label, its DNS record
   *   follows the project's region. A template with `{projectHostLabel}` is
   *   filled, an address that is a project's host already gets the current
   *   project, and any other address is used as given (`projectApiBaseUrl`).
   *   A project id that is not a Norbix id keeps the shared address
   *   (`https://api.norbix.ai`, or `https://nb-eu-germany.api.norbix.ai` with
   *   a region).
   * - Hub: `https://hub.norbix.ai`, or `https://nb-eu-germany.hub.norbix.ai`
   *   with a region; a custom Hub URL is never rewritten.
   */
  private applyHostsToBaseUrls(): void {
    const configured =
      this.configuredApiUrl ??
      (this.cfg.region
        ? composeRegionalUrl(this.cfg.region, DEFAULT_BASE_URL_API)
        : DEFAULT_BASE_URL_API);
    const { project, shared } = projectApiBaseUrl(configured, this.cfg.projectId);
    this.cfg.baseUrl.api = project;
    this.cfg.sharedApiBaseUrl = shared;
    if (this.usesDefaultBaseUrl.hub) {
      this.cfg.baseUrl.hub = this.cfg.region
        ? composeRegionalUrl(this.cfg.region, DEFAULT_BASE_URL_HUB)
        : DEFAULT_BASE_URL_HUB;
    }
  }

  /**
   * Exchange credentials for a JWT bearer token. On success, the token is
   * stored on the client and used for every subsequent call (it takes
   * precedence over any configured `apiKey`). The full /auth response is
   * returned so the caller can also read `userId` (`usr_…`), etc.
   *
   * Project users get **no refresh token**. The token lives a sliding 12
   * hours (30 days with `rememberMe: true`), never more than 90 days from
   * sign-in: while it is used, the server renews it and the SDK swaps it in
   * (`onSessionToken`). When it expires the call fails with 401 (`NorbixError`,
   * status 401) and the app shows its sign-in again. The SDK never keeps the
   * credentials.
   *
   * A project that asks for an e-mailed code after the password answers the
   * first call with `NorbixSignInCodeError` (`kind: 'codeNeeded'`, `sentTo`):
   * nobody is signed in yet. Call again with the same user name and password
   * plus `signInCode`. The same call without a code sends a new one.
   *
   * The login call itself runs unauthenticated — no Authorization header is
   * sent for /auth even if a token is already configured.
   *
   * A client with `auth` set has no use for a JWT and refuses this call; use
   * `norbix.api.auth.signIn(...)`.
   */
  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    this.assertNoAuthMode('login()');
    const { signInCode, ...rest } = credentials;
    const body: Record<string, unknown> = {
      provider: rest.provider ?? 'credentials',
      ...rest,
      // The code of the second sign-in step travels in `meta`.
      ...(signInCode ? { meta: { ...(rest.meta ?? {}), signInCode } } : {}),
    };
    // Don't leak the explicit `provider` undefined back into the body.
    if (!body.provider) delete body.provider;

    const res = await this.transport.send<LoginResponse>({
      target: 'api',
      path: '/auth',
      method: 'POST',
      request: body,
      scope: 'unauthenticated',
    });

    if (res?.bearerToken) {
      this.cfg.bearerToken = res.bearerToken;
    }
    return res;
  }

  /**
   * Clear the JWT bearer token: the person is signed out of this client.
   *
   * A client that held a person's token does not fall back to its API key
   * (`apiKey` or `NORBIX_API_KEY`): the key is dropped with the token, and the
   * next call throws NORBIX_NOT_AUTHENTICATED until `login`, `setBearerToken`
   * or `setApiKey`. A client that never held a token is not changed.
   *
   * Local only: nothing is sent to the server. To end a cookie session on the
   * server, call `norbix.api.auth.signOut()`.
   */
  logout(): void {
    this.clearBearerToken();
  }

  /**
   * Replace the bearer token without rebuilding the client. Nothing
   * (`undefined` or `''`) on a client that holds a token is the same as `logout()`.
   */
  setBearerToken(token: string | undefined): void {
    if (token) this.assertNoAuthMode('setBearerToken()');
    else if (this.cfg.bearerToken) {
      this.clearBearerToken();
      return;
    }
    this.cfg.bearerToken = token;
  }

  /**
   * Replace the API key without rebuilding the client. After a sign-out
   * (`logout()`) it is what makes the client use a key again.
   */
  setApiKey(apiKey: string | undefined): void {
    if (apiKey) this.assertNoAuthMode('setApiKey()');
    this.cfg.apiKey = apiKey;
  }

  /**
   * A sign-out. When the client held a person's token, the API key goes with
   * it: every reader of the key (the transport, `isAuthenticated`, `sse`,
   * `aiChat`, `inbox`, `with`) then finds no credentials, so no call can run
   * with the server's key in place of the person. A client that never held a
   * token keeps its key.
   */
  private clearBearerToken(): void {
    if (this.cfg.bearerToken) this.cfg.apiKey = undefined;
    this.cfg.bearerToken = undefined;
  }

  /**
   * Switch the client to a different project (and optionally account) at
   * runtime. With the SDK's default API URL the calls move to the new
   * project's own host; a custom `baseUrl` is never rewritten.
   */
  setScope(scope: { projectId: string; accountId?: string }): void {
    this.cfg.projectId = scope.projectId;
    this.cfg.accountId = scope.accountId;
    this.applyHostsToBaseUrls();
  }

  /**
   * Switch the project environment all subsequent requests target (sent as the
   * `norbix-env` header). Pass `'PROD'` or `undefined` to return to production.
   * Per-call `env` overrides still take precedence for individual requests.
   */
  setEnv(env: string | undefined): void {
    this.cfg.env = env ?? 'PROD';
  }

  /** Current project environment the client targets (defaults to `PROD`). */
  getEnv(): string {
    return this.cfg.env;
  }

  /**
   * Switch the Norbix region all subsequent requests target (sent as the
   * `nb-region` header). Pass `undefined` to clear the region — no header is
   * sent when no region is set. When the client uses the SDK's default base
   * URLs, the Hub URL is recomposed for the region; API calls stay on the
   * project's own host, which already follows the project's region. A custom
   * `baseUrl` is never rewritten. Per-call `region` overrides still
   * take precedence for individual requests (header only — never the URL).
   */
  setRegion(region: string | undefined): void {
    this.cfg.region = region || undefined;
    this.applyHostsToBaseUrls();
  }

  /** Current Norbix region the client targets (e.g. `nb-eu-germany`), if any. */
  getRegion(): string | undefined {
    return this.cfg.region;
  }

  /**
   * Switch the language all subsequent requests ask for (sent as the
   * `Accept-Language` header — `lt`, or a weighted list such as
   * `lt-LT, en;q=0.8`). Pass `undefined` to stop sending it; the project's
   * default language then applies. Per-call `language` overrides still take
   * precedence for individual requests.
   */
  setLanguage(language: string | undefined): void {
    this.cfg.language = language || undefined;
  }

  /** Current `Accept-Language` value the client sends, if any. */
  getLanguage(): string | undefined {
    return this.cfg.language;
  }

  /**
   * True when the client has a JWT bearer token, an API key or a cookie session.
   * For `browserSession` the browser holds the cookie, so this says only that
   * the client will send it, not that the session is still valid.
   */
  isAuthenticated(): boolean {
    if (this.cfg.auth) return this.cfg.auth.type !== 'none';
    return Boolean(this.cfg.bearerToken ?? this.cfg.apiKey);
  }

  private assertNoAuthMode(what: string): void {
    if (!this.cfg.auth) return;
    throw new NorbixError({
      message: `${what} cannot be used with \`auth: { type: "${this.cfg.auth.type}" }\`. Use \`api.auth.signIn\` and a session client.`,
      status: 0,
      code: 'NORBIX_AUTH_CONFIG',
    });
  }

  /**
   * Ergonomic database access wrapper over `norbix.api.database.*`.
   * Keeps the generated API available, but gives a resource-first call style.
   *
   * `TItem` is the stored record shape; `TExpanded` (optional) is the shape a
   * read with `expandReferences: true` returns — see `WithExpandedReferences`.
   */
  collection<TItem = unknown, TExpanded = TItem>(
    collectionName: string,
  ): CollectionResource<TItem, TExpanded> {
    if (!collectionName) throw new Error('Norbix: collectionName must be a non-empty string');
    return new CollectionResource<TItem, TExpanded>(this.api.database, collectionName);
  }

  /**
   * Open a realtime / InApp SSE client using this client's hub URL, auth
   * token, and project. A cookie-session client has no token to give it: pass
   * `token` in `options` if the stream needs one. Pass `channels` for broadcast/project scope, or omit
   * them and rely on the user token for user-scoped delivery.
   *
   * ```ts
   * import { inAppChannel } from '@norbix.ai/ts/sse';
   * const sse = norbix.sse({ channels: [inAppChannel(norbix.getConfig().projectId)] });
   * sse.onInApp((env) => console.log(env.eventName, env.payload));
   * await sse.connect();
   * ```
   */
  sse(options: Partial<Omit<NorbixSseClientOptions, 'hubUrl'>> = {}): NorbixSseClient {
    return new NorbixSseClient({
      hubUrl: this.cfg.baseUrl.hub,
      hubVersion: this.cfg.hubVersion,
      token: this.cfg.bearerToken ?? this.cfg.apiKey,
      projectId: this.cfg.projectId,
      fetchImpl: this.cfg.fetch,
      ...options,
    });
  }

  /**
   * Realtime stream for the end-user AI chat (`norbix.api.ai.*`). The turn
   * call answers at once with a `turnId`; tokens, tool calls and the final
   * answer arrive here as `ai.chat.turn.*` events, session changes as
   * `ai.chat.session.*`. The stream is served by the **API** host with the
   * signed-in project user's token. `authId` is that user's auth id; the
   * channel is `ai-chat:{projectId}:{authId}`. A channel that is not yours
   * is refused (403, `AiChatChannelRefused`) and the client does not retry.
   *
   * ```ts
   * const { turnId } = await norbix.api.ai.startEndUserChatTurn({ sessionId, message: 'Hi' });
   * const stream = norbix.aiChat({ authId });
   * stream.on('ai.chat.turn.token', (e) => process.stdout.write(String(e.payload?.text ?? '')));
   * stream.on('ai.chat.turn.completed', () => stream.close());
   * await stream.connect();
   * ```
   */
  aiChat(
    options: Partial<Omit<NorbixSseClientOptions, 'hubUrl' | 'channels'>> & { authId: string },
  ): NorbixSseClient {
    const projectId = options.projectId ?? this.cfg.projectId;
    if (!projectId)
      throw new Error('Norbix.aiChat: projectId is required (client config or options)');
    return aiChatClient({
      hubUrl: this.cfg.baseUrl.api,
      hubVersion: this.cfg.apiVersion,
      token: this.cfg.bearerToken ?? this.cfg.apiKey,
      fetchImpl: this.cfg.fetch,
      ...options,
      projectId,
    });
  }

  /** Notification inbox (bell) client using this client's hub URL + auth. */
  inbox(): NorbixInboxClient {
    return new NorbixInboxClient({
      hubUrl: this.cfg.baseUrl.hub,
      hubVersion: this.cfg.hubVersion,
      token: this.cfg.bearerToken ?? this.cfg.apiKey,
      projectId: this.cfg.projectId,
      fetchImpl: this.cfg.fetch,
    });
  }

  /** Read-only snapshot of the current config (useful for tests/diagnostics). */
  getConfig(): Readonly<ResolvedNorbixConfig> {
    return this.cfg;
  }

  /**
   * Snapshot suitable for logs/telemetry. Sensitive fields are redacted.
   * Use `getConfig()` only in tests or trusted diagnostics.
   */
  getRedactedConfig(): Readonly<Omit<ResolvedNorbixConfig, 'fetch'>> {
    const { fetch: _fetch, ...rest } = this.cfg;
    return {
      ...rest,
      auth:
        rest.auth?.type === 'session'
          ? { ...rest.auth, sessionId: redactSecret(rest.auth.sessionId) }
          : rest.auth,
      apiKey: rest.apiKey ? redactSecret(rest.apiKey) : undefined,
      bearerToken: rest.bearerToken ? redactSecret(rest.bearerToken) : undefined,
    };
  }

  /**
   * Create a new client for per-request scoping (SSR/multi-tenant safe).
   * The new instance does not share mutable auth or scope with the original.
   */
  with(
    overrides: Pick<
      NorbixConfig,
      | 'auth'
      | 'apiKey'
      | 'bearerToken'
      | 'projectId'
      | 'accountId'
      | 'env'
      | 'region'
      | 'language'
      | 'onSessionToken'
    >,
  ): Norbix {
    const auth = overrides.auth ?? this.cfg.auth;
    const next: NorbixConfig = {
      auth,
      apiKey: overrides.apiKey ?? (auth ? undefined : this.cfg.apiKey),
      bearerToken: overrides.bearerToken ?? (auth ? undefined : this.cfg.bearerToken),
      projectId: overrides.projectId ?? this.cfg.projectId,
      accountId: overrides.accountId ?? this.cfg.accountId,
      env: overrides.env ?? this.cfg.env,
      region: overrides.region ?? this.cfg.region,
      language: overrides.language ?? this.cfg.language,
      // Pass `undefined` for SDK-default base URLs so the new instance
      // recomposes them for its own (possibly overridden) region instead of
      // inheriting a URL composed for the old region as if it were custom.
      baseUrl: {
        api: this.configuredApiUrl,
        hub: this.usesDefaultBaseUrl.hub ? undefined : this.cfg.baseUrl.hub,
      },
      apiVersion: this.cfg.apiVersion,
      hubVersion: this.cfg.hubVersion,
      timeoutMs: this.cfg.timeoutMs,
      fetch: this.cfg.fetch,
      defaultHeaders: this.cfg.defaultHeaders,
      onRequest: this.cfg.onRequest,
      onResponse: this.cfg.onResponse,
      // Never inherited: the new client may hold another user's token.
      onSessionToken: overrides.onSessionToken,
    };
    // We pass envSource={} to guarantee this new instance is derived only from explicit inputs.
    return new Norbix(next, { envSource: {} });
  }
}

/** Cookie-octets of RFC 6265, narrowed to what a session id can hold. Rejects `;`, CR, LF, spaces. */
const SESSION_ID = /^[A-Za-z0-9._~+/=-]{1,512}$/;

function assertAuthMode(auth: NorbixAuthMode, config: NorbixConfig): void {
  const fail = (message: string): never => {
    throw new NorbixError({ message: `Norbix: ${message}`, status: 0, code: 'NORBIX_AUTH_CONFIG' });
  };
  if (auth.type !== 'none' && auth.type !== 'session' && auth.type !== 'browserSession') {
    fail(`unknown auth type "${String((auth as { type?: unknown }).type)}"`);
  }
  if (config.apiKey || config.bearerToken) {
    fail(
      `\`auth: { type: "${auth.type}" }\` cannot be combined with \`apiKey\` or \`bearerToken\``,
    );
  }
  // The value is never echoed: a mistyped session id is still a secret.
  if (auth.type === 'session' && !SESSION_ID.test(auth.sessionId ?? '')) {
    fail('`auth.sessionId` is empty or holds characters a cookie value cannot carry');
  }
}

function assertHttpUrl(field: string, value: string): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Norbix: invalid ${field} "${value}" (must be an absolute http(s) URL)`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Norbix: invalid ${field} "${value}" (must be an absolute http(s) URL)`);
  }
}

/**
 * Compose a regional base URL by prefixing the region code as a subdomain:
 * `https://api.norbix.ai` + `nb-eu-germany` → `https://nb-eu-germany.api.norbix.ai`.
 */
function composeRegionalUrl(region: string, defaultUrl: string): string {
  return defaultUrl.replace('://', `://${region}.`);
}

function redactSecret(secret: string): string {
  if (secret.length <= 8) return '********';
  return `${secret.slice(0, 3)}…${secret.slice(-3)}`;
}
