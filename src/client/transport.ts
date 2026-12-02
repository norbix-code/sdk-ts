import {
  errorFromBody,
  fromResponse,
  isFailedBody,
  NorbixError,
  NorbixNetworkError,
  NorbixSessionExpiredError,
  NorbixTimeoutError,
} from './errors.js';
import type { ResolvedNorbixConfig } from './types.js';

export type HttpVerb = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Marks endpoints that require an `accountId` on the client. The auto-mapped
 * code passed `'account'` for any DTO implementing `IHasAccountId`; no method
 * uses it today. The special `'unauthenticated'` scope bypasses the auth
 * header check, used by the login flow which has no token yet, and by the
 * anonymous Hub routes (sign-up, invitation, regions, account verify).
 *
 * `'optional'`: auth is sent when the client has a token, never required —
 * used by the signed notification preview links. With a token the
 * `Authorization` header is set as usual; without one the request goes out
 * with no `Authorization` header and nothing is thrown.
 */
export type Scope = 'project' | 'account' | 'public' | 'unauthenticated' | 'optional';

export interface RequestOptions<TBody = unknown> {
  /** Which gateway (api2 or hub) the call targets. */
  target: 'api' | 'hub';
  /** Path template with `{version}` and any `{paramName}` placeholders. */
  path: string;
  /** HTTP verb. If multiple verbs were declared, the codegen picks the most idiomatic one. */
  method: HttpVerb;
  /** Whole request DTO. Path tokens, query string, and body are extracted from it. */
  request?: TBody;
  /** Names of properties on the request that should fill `{path}` tokens. */
  pathParams?: string[];
  /** Scoping requirement. `account` throws if `accountId` is not configured. */
  scope?: Scope;
  /** Per-call timeout override. */
  timeoutMs?: number;
  /** Per-call bearer token override, useful for SSR and multi-tenant request scopes. */
  bearerToken?: string;
  /**
   * Per-call environment override. Sent as the `norbix-env` header, selecting
   * which project environment the request targets. Falls back to the client's
   * configured `env`. `PROD` (the default) sends no header.
   */
  env?: string;
  /**
   * Per-call region override. Sent as the `nb-region` header (a region code,
   * e.g. `nb-eu-germany`). Falls back to the client's configured `region`.
   * There is no default region — when neither is set, no header is sent.
   * Affects the header only; it never changes the request URL.
   */
  region?: string;
  /**
   * Per-call language override, sent as `Accept-Language`. Falls back to the
   * client's configured `language`; when neither is set no header is sent.
   */
  language?: string;
  /**
   * How to read a successful response body. `json` (the default) parses it as
   * JSON. `binary` returns the raw bytes as a `Uint8Array` — for endpoints
   * that answer with a file rather than a document, such as a download or a
   * public file link. Parsing a PDF as JSON throws, which is why this exists
   * (10b-files slice SDK-2, finding F2).
   */
  responseType?: 'json' | 'binary';
  /**
   * A multipart body (file upload). When set it is sent as the request body
   * instead of JSON, and `fetch` writes the `Content-Type` with its boundary.
   * Fields of `request` still fill the path tokens.
   */
  formData?: FormData;
  /**
   * The call never carries a cookie — a sign-in that arrives with a session
   * cookie deletes that session. `browserSession` is the exception: the browser
   * must keep the answer's `Set-Cookie`, and rotating its one session is right.
   */
  omitCookies?: boolean;
  /** The call only means something with a cookie session; any other client gets an error. */
  requiresSession?: boolean;
  /** The call only means something with `browserSession`; any other client gets an error. */
  requiresBrowserSession?: boolean;
}

export interface RequestOverrideOptions {
  /** Per-call bearer token override, useful for SSR and multi-tenant request scopes. */
  bearerToken?: string;
  /** Per-call timeout override. */
  timeoutMs?: number;
  /**
   * Per-call environment override. Sent as the `norbix-env` header, overriding
   * the client's configured `env` for this single call. `PROD` sends no header.
   */
  env?: string;
  /**
   * Per-call region override. Sent as the `nb-region` header, overriding the
   * client's configured `region` for this single call. Affects the header
   * only — the request URL is never rewritten per call.
   */
  region?: string;
  /**
   * Per-call language override (`lt`, `lt-LT, en;q=0.8`), sent as the
   * `Accept-Language` header for this single call. Falls back to the client's
   * configured `language`.
   */
  language?: string;
}

export type TransportMiddleware = (ctx: {
  url: string;
  init: RequestInit;
  attempt: number;
  next: () => Promise<Response>;
}) => Promise<Response>;

/**
 * Tiny fetch-based transport. Handles:
 *  - bearer auth (JWT preferred, falls back to API key)
 *  - cookie sessions (`cfg.auth`), which never send a bearer token
 *  - project + account headers
 *  - path token interpolation
 *  - query-string vs body based on verb
 *  - timeout via AbortController
 *  - structured error parsing into NorbixError
 *
 * Keeps a reference to the resolved config object — the Norbix client
 * mutates fields on this object (bearerToken, projectId, accountId) so the
 * transport always sees the current state without rebuilding.
 */
export class Transport {
  constructor(private readonly cfg: ResolvedNorbixConfig) {}

  /**
   * The full URL of a `GET` route that a browser navigates to (a link or a
   * redirect, not a fetch). A navigation carries no headers, so the project id
   * and a non-PROD env go into the query string instead of `norbix-project-id`
   * and `norbix-env` (`?projectId=…&env=…`, env only when not PROD). Path tokens
   * are filled from `request`; its other fields follow as query parameters, in
   * order, and `undefined` is left out.
   */
  navigationUrl(opts: {
    target: 'api' | 'hub';
    path: string;
    request: Record<string, unknown>;
    env?: string;
  }): string {
    const env = opts.env ?? this.cfg.env;
    const request: Record<string, unknown> = { projectId: this.cfg.projectId };
    if (env && env !== 'PROD') request.env = env;
    for (const [key, value] of Object.entries(opts.request)) {
      if (value !== undefined) request[key] = value;
    }
    return buildUrlAndBody({
      // The project's own API host (support case sup_5mQE): the gateway runs
      // the social sign-in start AND its callback there, so the nonce cookie
      // this link sets comes back with the callback, and the host follows the
      // project's region. On the shared host a project processed in another
      // region is refused (CM-ERRORS-PROJECTS-040) before the start can run.
      baseUrl: opts.target === 'api' ? this.cfg.baseUrl.api : this.cfg.baseUrl.hub,
      path: opts.path,
      method: 'GET',
      version: opts.target === 'api' ? this.cfg.apiVersion : this.cfg.hubVersion,
      request,
      pathParams: [],
    }).url;
  }

  /**
   * Sessions (D18): an answer to a request that carried the stored bearer
   * token may bring a renewed one in `norbix-session-token`. Swap it in and
   * tell the app. Never for an API key, a per-call token, a cookie session,
   * or a token that was replaced while the request was in flight.
   */
  private takeSessionToken(res: Response, sentToken: string | undefined): void {
    if (this.cfg.auth || !sentToken || sentToken !== this.cfg.bearerToken) return;
    const renewed = res.headers?.get?.(SESSION_TOKEN_HEADER)?.trim();
    if (!renewed || renewed === sentToken) return;
    this.cfg.bearerToken = renewed;
    this.cfg.onSessionToken?.(renewed);
  }

  async send<TResponse>(opts: RequestOptions): Promise<TResponse> {
    if (opts.scope === 'account' && !this.cfg.accountId) {
      throw new NorbixError({
        message:
          'This endpoint is account-scoped. Pass `accountId` to the Norbix client to call it.',
        status: 0,
        code: 'NORBIX_ACCOUNT_SCOPE_REQUIRED',
      });
    }

    const authMode = this.cfg.auth?.type;
    if (opts.requiresSession && authMode !== 'session' && authMode !== 'browserSession') {
      throw new NorbixError({
        message:
          'This call needs a cookie session. Use `auth: { type: "session", sessionId }` or `auth: { type: "browserSession" }`; `norbix.logout()` clears a local JWT.',
        status: 0,
        code: 'NORBIX_AUTH_CONFIG',
      });
    }
    if (opts.requiresBrowserSession && authMode !== 'browserSession') {
      throw new NorbixError({
        message:
          'This call is for the browser. Use `auth: { type: "browserSession" }`, or `api.auth.signIn` on a server.',
        status: 0,
        code: 'NORBIX_AUTH_CONFIG',
      });
    }
    if (authMode && opts.bearerToken) {
      throw new NorbixError({
        message: `A per-call \`bearerToken\` cannot be used with \`auth: { type: "${authMode}" }\`.`,
        status: 0,
        code: 'NORBIX_AUTH_CONFIG',
      });
    }

    const baseUrl = opts.target === 'api' ? this.cfg.baseUrl.api : this.cfg.baseUrl.hub;
    const version = opts.target === 'api' ? this.cfg.apiVersion : this.cfg.hubVersion;

    const { url, body: jsonBody } = buildUrlAndBody({
      baseUrl,
      path: opts.path,
      method: opts.method,
      version,
      request: (opts.request ?? {}) as Record<string, unknown>,
      pathParams: opts.pathParams ?? [],
    });

    const headers = new Headers({
      Accept: 'application/json',
      ...this.cfg.defaultHeaders,
    });

    // The token this request carries, to tell later whether it was the
    // stored bearer token (the only one a renewal may replace).
    let sentToken: string | undefined;

    if (authMode) {
      // Nothing from `defaultHeaders` may stand in for the session below.
      headers.delete('Authorization');
      headers.delete('Cookie');
      if (this.cfg.auth?.type === 'session' && opts.scope !== 'unauthenticated') {
        headers.set('Cookie', `ss-id=${this.cfg.auth.sessionId}`);
      }
    } else if (opts.scope === 'optional') {
      // Signed-link endpoints: the link itself is the key. Send a token when
      // there is one (a signed-in member), never demand one.
      const token = opts.bearerToken ?? this.cfg.bearerToken ?? this.cfg.apiKey;
      if (token) headers.set('Authorization', `Bearer ${token}`);
      sentToken = token;
    } else if (opts.scope !== 'unauthenticated') {
      const token = opts.bearerToken ?? this.cfg.bearerToken ?? this.cfg.apiKey;
      if (!token) {
        throw new NorbixError({
          message:
            'Norbix is not authenticated. Provide `apiKey` / `bearerToken`, set NORBIX_API_KEY in env, or call `norbix.login(...)` before making requests.',
          status: 0,
          code: 'NORBIX_NOT_AUTHENTICATED',
        });
      }
      headers.set('Authorization', `Bearer ${token}`);
      sentToken = token;
    }

    // Tenant scope headers. `norbix-project-id` / `norbix-account-id` are the
    // canonical gateway contract (AuthStatics.ProjectIdHeaderKey) — the
    // credentials auth provider ONLY reads these to pick the project scope.
    if (this.cfg.projectId) headers.set('norbix-project-id', this.cfg.projectId);
    if (this.cfg.accountId) headers.set('norbix-account-id', this.cfg.accountId);

    // Environment selector. Per-call override wins over the client default.
    // `PROD` is the backend default, so we omit the header for it to keep
    // production requests byte-identical to the pre-environments behavior.
    const env = opts.env ?? this.cfg.env;
    if (env && env !== 'PROD') headers.set('norbix-env', env);

    // Region selector. Per-call override wins over the client default. Unlike
    // env there is no default region — the header is injected only when a
    // region is resolved, so region-less traffic stays byte-identical.
    const region = opts.region ?? this.cfg.region;
    if (region) headers.set('nb-region', region);

    // Language. `Accept-Language` is the gateway's only language input; the
    // per-call value wins over the client default, and nothing is sent when
    // neither is set (the project's default language then applies).
    const language = opts.language ?? this.cfg.language;
    if (language) headers.set('Accept-Language', language);

    if (opts.omitCookies) headers.delete('Cookie');

    const body: BodyInit | undefined = opts.formData ?? jsonBody;
    if (jsonBody !== undefined && !opts.formData) headers.set('Content-Type', 'application/json');

    const credentials: RequestCredentials | undefined =
      authMode === 'browserSession' ? 'include' : authMode || opts.omitCookies ? 'omit' : undefined;

    const timeoutMs = opts.timeoutMs ?? this.cfg.timeoutMs;

    const isIdempotent = opts.method === 'GET' || opts.method === 'DELETE';
    const maxRetries = isIdempotent ? this.cfg.retry.maxRetries : 0;

    let didRefresh = false;
    let attempt = 0;
    // Total attempts = 1 + maxRetries
    while (true) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const startedAt = Date.now();

      this.cfg.onRequest?.({ url, method: opts.method, headers });

      let res: Response | undefined;
      let durationMs = 0;
      let payload: string | ArrayBuffer | undefined;
      let failure: NorbixError | undefined;
      let fetchErr: unknown = undefined;
      try {
        const init: RequestInit = {
          method: opts.method,
          headers,
          body,
          signal: controller.signal,
          ...(credentials ? { credentials } : {}),
          ...(authMode ? { redirect: 'manual' as const } : {}),
        };
        let next: () => Promise<Response> = async () => this.cfg.fetch(url, init);
        for (const mw of this.cfg.middleware ?? []) {
          const prev = next;
          next = () => mw({ url, init, attempt, next: prev });
        }
        res = await next();
        durationMs = Date.now() - startedAt;
        // The body is read before the timer is cleared: a server can send the
        // headers and stall, and only the abort ends that read.
        if (res.ok) {
          if (res.status !== 204) {
            payload = opts.responseType === 'binary' ? await res.arrayBuffer() : await res.text();
          }
        } else if (!authMode || !isRedirect(res)) {
          failure = await fromResponse(res, url);
        }
      } catch (err) {
        fetchErr = err;
      } finally {
        clearTimeout(timer);
      }

      if (res) {
        this.cfg.onResponse?.({
          url,
          status: res.status,
          durationMs,
          contentLanguage: res.headers?.get?.('content-language') ?? undefined,
        });
        this.takeSessionToken(res, sentToken);
      }

      if (res && fetchErr === undefined) {
        if (authMode && isRedirect(res)) {
          throw new NorbixError({
            message: `Norbix answered a redirect (HTTP ${res.status}); a session client does not follow redirects.`,
            status: res.status,
            code: 'NORBIX_UNEXPECTED_REDIRECT',
            url,
          });
        }

        // Optional 401 refresh flow: refresh once, then retry the original request.
        // An `'optional'` call sent without a token got its 401 from the link
        // (bad or expired), not from a stale token — refreshing cannot fix it.
        if (
          res.status === 401 &&
          !didRefresh &&
          !authMode &&
          opts.scope !== 'unauthenticated' &&
          (opts.scope !== 'optional' || headers.has('Authorization')) &&
          typeof this.cfg.refreshBearerToken === 'function'
        ) {
          const nextToken = await this.cfg.refreshBearerToken({ url, status: 401 });
          if (nextToken) {
            this.cfg.bearerToken = nextToken;
            headers.set('Authorization', `Bearer ${nextToken}`);
            sentToken = nextToken;
            didRefresh = true;
            continue;
          }
        }

        if (res.ok) {
          if (payload === undefined) return undefined as TResponse;
          if (opts.responseType === 'binary') {
            return new Uint8Array(payload as ArrayBuffer) as TResponse;
          }
          if (!payload) return undefined as TResponse;
          const parsed: unknown = JSON.parse(payload as string);
          // A 2xx does not mean the call worked. The gateway answers a
          // business refusal with HTTP 200 and
          // `responseStatus.isSuccess = false`; that is a failure and the
          // caller must see it as one (10b-files, issue #67).
          if (isFailedBody(parsed)) throw errorFromBody({ status: res.status, raw: parsed, url });
          return parsed as TResponse;
        }

        // Non-OK: retry transient codes for idempotent methods.
        if (isRetryableStatus(res.status) && attempt < maxRetries) {
          const delay = retryDelayMs({
            attempt,
            baseDelayMs: this.cfg.retry.baseDelayMs,
            maxDelayMs: this.cfg.retry.maxDelayMs,
            retryAfter: res.headers.get('retry-after') ?? undefined,
          });
          await sleep(delay);
          attempt++;
          continue;
        }

        const holdsSession = authMode === 'session' || authMode === 'browserSession';
        if (res.status === 401 && holdsSession && opts.scope !== 'unauthenticated') {
          throw new NorbixSessionExpiredError(failure!);
        }
        throw failure!;
      }

      // Network/timeout errors: retry only for idempotent requests.
      const isAbort =
        controller.signal.aborted ||
        (fetchErr instanceof DOMException && fetchErr.name === 'AbortError');
      const reason = isAbort
        ? `Request timed out after ${timeoutMs}ms`
        : fetchErr instanceof Error
          ? fetchErr.message
          : 'Network error';

      if (attempt < maxRetries) {
        const delay = retryDelayMs({
          attempt,
          baseDelayMs: this.cfg.retry.baseDelayMs,
          maxDelayMs: this.cfg.retry.maxDelayMs,
          retryAfter: undefined,
        });
        await sleep(delay);
        attempt++;
        continue;
      }

      throw isAbort
        ? new NorbixTimeoutError({ message: reason, url, raw: fetchErr })
        : new NorbixNetworkError({ message: reason, url, raw: fetchErr });
    }
  }
}

/** The response header that carries a renewed bearer token. */
export const SESSION_TOKEN_HEADER = 'norbix-session-token';

/** A browser hides a `redirect: 'manual'` answer behind `opaqueredirect`, status 0. */
function isRedirect(res: Response): boolean {
  return res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400);
}

function isRetryableStatus(status: number): boolean {
  // 429 + transient server errors
  return status === 429 || (status >= 500 && status <= 599);
}

function retryDelayMs(args: {
  attempt: number;
  baseDelayMs: number;
  maxDelayMs: number;
  retryAfter: string | undefined;
}): number {
  const retryAfter = parseRetryAfterMs(args.retryAfter);
  if (retryAfter !== undefined) return clamp(retryAfter, 0, args.maxDelayMs);

  // Exponential backoff with jitter.
  const exp = args.baseDelayMs * Math.pow(2, args.attempt);
  const jitter = Math.random() * args.baseDelayMs;
  return clamp(Math.round(exp + jitter), 0, args.maxDelayMs);
}

function parseRetryAfterMs(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const s = Number(value);
  if (Number.isFinite(s) && s >= 0) return Math.round(s * 1000);
  const dt = Date.parse(value);
  if (!Number.isNaN(dt)) {
    return Math.max(0, dt - Date.now());
  }
  return undefined;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

async function sleep(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((r) => setTimeout(r, ms));
}

function buildUrlAndBody(args: {
  baseUrl: string;
  path: string;
  method: HttpVerb;
  version: string;
  request: Record<string, unknown>;
  pathParams: string[];
}): { url: string; body: string | undefined } {
  let path = args.path.replace('{version}', encodeURIComponent(args.version));

  const consumedFromBody = new Set<string>();
  const tokenRegex = /\{([^/{}]+)\}/g;
  path = path.replace(tokenRegex, (_match, token: string) => {
    // A trailing `*` marks a wildcard segment (ServiceStack's `{Name*}`): the
    // value is a whole relative path and its slashes are real separators, so
    // each segment is encoded on its own. Without this, `a/b.pdf` would be
    // sent as `a%2Fb.pdf` and the route would not match.
    const isWildcard = token.endsWith('*');
    const token_ = isWildcard ? token.slice(0, -1) : token;
    const key = resolveRequestKey(args.request, token_);
    const value = key === undefined ? undefined : args.request[key];
    if (value === undefined || value === null) {
      throw new NorbixError({
        message: `Missing path parameter "${token_}" for ${args.path}`,
        status: 0,
        code: 'NORBIX_MISSING_PATH_PARAM',
      });
    }
    consumedFromBody.add(key!);
    return isWildcard
      ? String(value).split('/').map(encodeURIComponent).join('/')
      : encodeURIComponent(String(value));
  });
  for (const p of args.pathParams) {
    const key = resolveRequestKey(args.request, p.endsWith('*') ? p.slice(0, -1) : p);
    if (key !== undefined) consumedFromBody.add(key);
  }

  const remaining: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args.request)) {
    if (consumedFromBody.has(k)) continue;
    if (v === undefined) continue;
    remaining[k] = v;
  }

  const url = joinUrl(args.baseUrl, path);

  if (args.method === 'GET' || args.method === 'DELETE') {
    const qs = toQueryString(remaining);
    return { url: qs ? `${url}?${qs}` : url, body: undefined };
  }
  const body = Object.keys(remaining).length > 0 ? JSON.stringify(remaining) : undefined;
  return { url, body };
}

/**
 * The field on the request that fills a `{token}` in a route.
 *
 * The routes are copied from the gateway exactly as it spells them, and the
 * gateway spells some tokens with a capital — `{Id}`, `{PublicId}`,
 * `{Name*}` — while the field on the request object is always camelCase
 * (`id`, `publicId`, `name`). An exact lookup therefore misses, and the call
 * fails with "Missing path parameter" even though the caller passed the
 * value. Match on the exact name first, then ignoring case.
 *
 * Returns undefined when the request has no such field, which is the caller's
 * signal to raise `NORBIX_MISSING_PATH_PARAM`.
 */
function resolveRequestKey(request: Record<string, unknown>, token: string): string | undefined {
  if (token in request) return token;
  const lower = token.toLowerCase();
  for (const key of Object.keys(request)) {
    if (key.toLowerCase() === lower) return key;
  }
  return undefined;
}

function joinUrl(base: string, path: string): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${b}${p}`;
}

function toQueryString(obj: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      for (const item of v)
        parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(stringify(item))}`);
    } else if (typeof v === 'object') {
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(JSON.stringify(v))}`);
    } else {
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(stringify(v))}`);
    }
  }
  return parts.join('&');
}

function stringify(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return String(v);
}
