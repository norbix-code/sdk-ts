/**
 * The error body the Norbix gateways send.
 *
 * A failed answer always carries a `responseStatus` block. The gateway builds
 * it from its own `CodeMashResponseStatus` record, so the real message and the
 * real error code live **inside `responseStatus.errors[]`**, not at the top of
 * the block:
 *
 * ```json
 * {
 *   "responseStatus": {
 *     "isSuccess": false,
 *     "errors": [
 *       { "message": "File not found: \"a.txt\" ...",
 *         "errorCode": "CM-ERRORS-FILES-016",
 *         "context": { "Path": "a.txt", "Provider": "Local" } }
 *     ]
 *   }
 * }
 * ```
 *
 * Older / ServiceStack-shaped answers put `message` and `errorCode` at the top
 * of `responseStatus` and use `fieldName` on each error. Both shapes are read.
 */
export interface NorbixErrorItem {
  errorCode?: string;
  fieldName?: string;
  message?: string;
  /** Extra values the gateway attached to this error (`context` on the wire). */
  meta?: Record<string, string | null>;
}

export interface NorbixErrorPayload {
  /** `false` on a failed answer. The gateway sends it even with HTTP 200. */
  isSuccess?: boolean;
  errorCode?: string;
  message?: string;
  stackTrace?: string;
  errors?: NorbixErrorItem[];
  meta?: Record<string, string>;
}

/** Wire shape of one error inside `responseStatus.errors[]`. */
interface WireError {
  errorCode?: string | null;
  fieldName?: string | null;
  message?: string | null;
  context?: Record<string, string | null> | null;
  meta?: Record<string, string | null> | null;
}

export class NorbixError extends Error {
  /** HTTP status of the answer. `200` when the gateway failed with a 200 body. */
  public readonly status: number;
  public readonly code?: string;
  public readonly fieldErrors: NorbixErrorItem[];
  public readonly raw?: unknown;
  public readonly url?: string;
  /**
   * Seconds to wait before trying again, from the answer's `Retry-After`
   * header. Set when the gateway sent one — for example a 429
   * `CM-ERRORS-LOGGING-003` from `norbix.api.logs.writeLogs` when the
   * project's per-minute quota is used up. A POST is never retried by the SDK,
   * so the caller decides when to send again.
   */
  public readonly retryAfterSeconds?: number;

  constructor(opts: {
    message: string;
    status: number;
    code?: string;
    fieldErrors?: NorbixErrorItem[];
    raw?: unknown;
    url?: string;
    retryAfterSeconds?: number;
  }) {
    super(opts.message);
    this.name = 'NorbixError';
    this.status = opts.status;
    this.code = opts.code;
    this.fieldErrors = opts.fieldErrors ?? [];
    this.raw = opts.raw;
    this.url = opts.url;
    this.retryAfterSeconds = opts.retryAfterSeconds;
  }

  /** Same value as `status`. The name every Norbix SDK uses for it. */
  get httpStatus(): number {
    return this.status;
  }

  /** Same value as `code`. The name every Norbix SDK uses for it. */
  get errorCode(): string | undefined {
    return this.code;
  }

  /** Same list as `fieldErrors`. The name every Norbix SDK uses for it. */
  get errors(): NorbixErrorItem[] {
    return this.fieldErrors;
  }

  /** Same value as `raw` — the body as it arrived (parsed JSON, or the text). */
  get body(): unknown {
    return this.raw;
  }
}

export class NorbixNetworkError extends NorbixError {
  constructor(opts: { message: string; url?: string; raw?: unknown }) {
    super({
      message: opts.message,
      status: 0,
      code: 'NORBIX_NETWORK_ERROR',
      url: opts.url,
      raw: opts.raw,
    });
    this.name = 'NorbixNetworkError';
  }
}

export class NorbixTimeoutError extends NorbixError {
  constructor(opts: { message: string; url?: string; raw?: unknown }) {
    super({
      message: opts.message,
      status: 0,
      code: 'NORBIX_TIMEOUT',
      url: opts.url,
      raw: opts.raw,
    });
    this.name = 'NorbixTimeoutError';
  }
}

export class NorbixAuthError extends NorbixError {
  constructor(opts: {
    message: string;
    status: number;
    code?: string;
    fieldErrors?: NorbixErrorItem[];
    url?: string;
    raw?: unknown;
    retryAfterSeconds?: number;
  }) {
    super({
      message: opts.message,
      status: opts.status,
      code: opts.code ?? 'NORBIX_AUTH_ERROR',
      fieldErrors: opts.fieldErrors ?? [],
      raw: opts.raw,
      url: opts.url,
      retryAfterSeconds: opts.retryAfterSeconds,
    });
    this.name = 'NorbixAuthError';
  }
}

/** The gateway's code for a session older than the login's current credentials. */
export const CREDENTIALS_CHANGED_ERROR_CODE = 'CM-ERRORS-MEMBERSHIP-USERS-050';

/**
 * The gateway's code for a password sign-in refused because the login's e-mail address is not
 * verified yet, while the project blocks sign-in until it is (HTTP 401). Show "check your inbox"
 * and offer `norbix.api.membership.resendEmailAddressVerification({ email })`.
 */
export const EMAIL_NOT_VERIFIED_ERROR_CODE = 'CM-ERRORS-MEMBERSHIP-USERS-052';

/** True when `error` is the "e-mail not verified" sign-in refusal ({@link EMAIL_NOT_VERIFIED_ERROR_CODE}). */
export function isEmailNotVerifiedError(error: unknown): error is NorbixError {
  if (!(error instanceof NorbixError)) return false;
  return [error.code, ...error.fieldErrors.map((e) => e.errorCode)].includes(
    EMAIL_NOT_VERIFIED_ERROR_CODE,
  );
}

/**
 * The answers of the second sign-in step of a project that asks for an e-mailed code after the
 * password (project setting `RequireSignInEmailCode`). All are HTTP 401 on the password sign-in.
 */
export const SIGN_IN_CODE_NEEDED_ERROR_CODE = 'CM-ERRORS-MEMBERSHIP-USERS-055';
export const SIGN_IN_CODE_WRONG_ERROR_CODE = 'CM-ERRORS-MEMBERSHIP-USERS-056';
export const SIGN_IN_CODE_LOCKED_ERROR_CODE = 'CM-ERRORS-MEMBERSHIP-USERS-057';
export const SIGN_IN_CODE_TOO_MANY_ERROR_CODE = 'CM-ERRORS-MEMBERSHIP-USERS-058';
export const SIGN_IN_CODE_CANNOT_SEND_ERROR_CODE = 'CM-ERRORS-MEMBERSHIP-USERS-059';

/**
 * What the second sign-in step said:
 * - `codeNeeded` — the password was right, a 6-digit code was e-mailed, nobody is signed in yet.
 *   Ask for the code and send the same user name and password again with `signInCode`.
 *   The same request without a code sends a new one (not within 30 seconds of the last).
 * - `wrongCode` — the code is wrong, used or older than 10 minutes. Let the user type again.
 * - `locked` — five wrong codes: code sign-in is locked for 30 minutes.
 * - `tooManyCodes` — five codes were sent within 30 minutes; wait before asking for another.
 * - `cannotSend` — the project cannot send the e-mail right now; nobody can sign in with a password.
 */
export type SignInCodeKind = 'codeNeeded' | 'wrongCode' | 'locked' | 'tooManyCodes' | 'cannotSend';

const SIGN_IN_CODE_KINDS: Record<string, SignInCodeKind> = {
  [SIGN_IN_CODE_NEEDED_ERROR_CODE]: 'codeNeeded',
  [SIGN_IN_CODE_WRONG_ERROR_CODE]: 'wrongCode',
  [SIGN_IN_CODE_LOCKED_ERROR_CODE]: 'locked',
  [SIGN_IN_CODE_TOO_MANY_ERROR_CODE]: 'tooManyCodes',
  [SIGN_IN_CODE_CANNOT_SEND_ERROR_CODE]: 'cannotSend',
};

/**
 * A password sign-in (`norbix.login`, `api.auth.signIn`, `api.auth.browserSignIn`) stopped at
 * the second step. It is still a `NorbixAuthError` (HTTP 401), so older `catch` blocks keep
 * working; `kind` says which answer it is. For `codeNeeded`, `method` is how the code travels
 * (`EmailCode`) and `sentTo` is the masked address (`to•••@example.com`) to show the user.
 *
 * The SDK never keeps the password: the app holds it in memory until the code is typed.
 */
export class NorbixSignInCodeError extends NorbixAuthError {
  public readonly kind: SignInCodeKind;
  /** How the code travels. `EmailCode` today. Set for `codeNeeded`. */
  public readonly method?: string;
  /** The masked address the code went to. Set for `codeNeeded`. */
  public readonly sentTo?: string;

  constructor(from: NorbixError, kind: SignInCodeKind, meta: Record<string, unknown> = {}) {
    super({
      message: from.message,
      status: from.status,
      code: from.code,
      fieldErrors: from.fieldErrors,
      url: from.url,
      raw: from.raw,
      retryAfterSeconds: from.retryAfterSeconds,
    });
    this.name = 'NorbixSignInCodeError';
    this.kind = kind;
    this.method = textOrUndefined(meta['method']);
    this.sentTo = textOrUndefined(meta['sentTo']);
  }
}

/** True when `error` is an answer of the second sign-in step ({@link NorbixSignInCodeError}). */
export function isSignInCodeError(error: unknown): error is NorbixSignInCodeError {
  return error instanceof NorbixSignInCodeError;
}

/**
 * A cookie-session client got a 401. `reason` tells the two cases apart:
 * `expired` (signed out, timed out, or never valid) and `credentialsChanged`
 * (the password was changed or reset after this session signed in). In both
 * cases the session is over and the user has to sign in again.
 */
export class NorbixSessionExpiredError extends NorbixAuthError {
  public readonly reason: 'expired' | 'credentialsChanged';

  constructor(from: NorbixError) {
    super({
      message: from.message,
      status: from.status,
      code: from.code,
      fieldErrors: from.fieldErrors,
      url: from.url,
      raw: from.raw,
      retryAfterSeconds: from.retryAfterSeconds,
    });
    this.name = 'NorbixSessionExpiredError';
    const codes = [from.code, ...from.fieldErrors.map((e) => e.errorCode)];
    this.reason = codes.includes(CREDENTIALS_CHANGED_ERROR_CODE) ? 'credentialsChanged' : 'expired';
  }
}

export class NorbixValidationError extends NorbixError {
  constructor(opts: {
    message: string;
    status: number;
    code?: string;
    fieldErrors?: NorbixErrorItem[];
    url?: string;
    raw?: unknown;
    retryAfterSeconds?: number;
  }) {
    super({
      message: opts.message,
      status: opts.status,
      code: opts.code ?? 'NORBIX_VALIDATION_ERROR',
      fieldErrors: opts.fieldErrors ?? [],
      raw: opts.raw,
      url: opts.url,
      retryAfterSeconds: opts.retryAfterSeconds,
    });
    this.name = 'NorbixValidationError';
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** The `responseStatus` block of a body, whatever the casing of the key. */
function responseStatusOf(raw: unknown): Record<string, unknown> | undefined {
  if (!isRecord(raw)) return undefined;
  for (const key of Object.keys(raw)) {
    if (key.toLowerCase() === 'responsestatus') {
      const rs = raw[key];
      return isRecord(rs) ? rs : undefined;
    }
  }
  return undefined;
}

function textOrUndefined(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

function toItem(e: unknown): NorbixErrorItem {
  if (!isRecord(e)) return { message: typeof e === 'string' ? e : undefined };
  const w = e as WireError;
  const meta = (w.context ?? w.meta) as Record<string, string | null> | null | undefined;
  return {
    errorCode: textOrUndefined(w.errorCode),
    // The gateway names the field of a schema error in the error's context.
    fieldName: textOrUndefined(w.fieldName) ?? textOrUndefined(meta?.['FieldName']),
    message: textOrUndefined(w.message),
    meta: meta ?? undefined,
  };
}

/**
 * `true` when the gateway said the call failed inside the body.
 *
 * The gateway answers a business refusal — an unknown id, a rule that says no —
 * with **HTTP 200** and `responseStatus.isSuccess = false`. Without this check
 * the SDK would hand such an answer back as a value and the caller would carry
 * on as if the call had worked (10b-files, issue #67).
 */
export function isFailedBody(raw: unknown): boolean {
  const rs = responseStatusOf(raw);
  return isRecord(rs) && rs['isSuccess'] === false;
}

/**
 * Read a parsed error body into message / code / error list.
 *
 * Order: `responseStatus.errors[]` first (that is where the gateway puts the
 * real text), then the top of `responseStatus`, then the top of the body, and
 * only when everything is empty the generic fallback text.
 */
export function readErrorBody(
  raw: unknown,
  status: number,
): { message: string; code?: string; fieldErrors: NorbixErrorItem[] } {
  const rs = responseStatusOf(raw);
  const source = rs ?? (isRecord(raw) ? raw : undefined);

  const listRaw = source?.['errors'];
  const fieldErrors = Array.isArray(listRaw) ? listRaw.map(toItem) : [];
  const first = fieldErrors.find((e) => e.message !== undefined || e.errorCode !== undefined);

  // `source` is `responseStatus` when the body has one, the body itself when it
  // has none — so the top-level fields are read only in the second case, and
  // the generic text only when nothing else said anything.
  const message =
    first?.message ?? textOrUndefined(source?.['message']) ?? `Request failed (HTTP ${status})`;

  const code = first?.errorCode ?? textOrUndefined(source?.['errorCode']);

  return { message, code, fieldErrors };
}

/** Build the right NorbixError for a status + an already parsed body. */
export function errorFromBody(args: {
  status: number;
  raw: unknown;
  url?: string;
  retryAfterSeconds?: number;
}): NorbixError {
  const { message, code, fieldErrors } = readErrorBody(args.raw, args.status);
  const opts = {
    message,
    status: args.status,
    code,
    fieldErrors,
    raw: args.raw,
    url: args.url,
    retryAfterSeconds: args.retryAfterSeconds,
  };

  if (args.status === 401) {
    const kind = [code, ...fieldErrors.map((e) => e.errorCode)]
      .map((c) => (c ? SIGN_IN_CODE_KINDS[c] : undefined))
      .find((k) => k !== undefined);
    if (kind) {
      // `method` / `sentTo` travel in `responseStatus.meta`; an error's own `context` is read too.
      const top = responseStatusOf(args.raw)?.['meta'];
      const meta = {
        ...(fieldErrors.find((e) => e.meta)?.meta ?? {}),
        ...(isRecord(top) ? top : {}),
      };
      return new NorbixSignInCodeError(new NorbixAuthError(opts), kind, meta);
    }
  }
  if (args.status === 401 || args.status === 403) return new NorbixAuthError(opts);
  if (args.status === 400) return new NorbixValidationError(opts);
  return new NorbixError(opts);
}

/** Parse a fetch Response body into a NorbixError. Best-effort, never throws. */
export async function fromResponse(res: Response, url: string): Promise<NorbixError> {
  let raw: unknown = undefined;

  try {
    const text = await res.text();
    if (text) {
      try {
        raw = JSON.parse(text);
      } catch {
        raw = text;
      }
    }
  } catch {
    // ignore — an unreadable body still gives the status
  }

  return errorFromBody({
    status: res.status,
    raw,
    url,
    retryAfterSeconds: retryAfterSecondsOf(res.headers?.get?.('retry-after') ?? undefined),
  });
}

/**
 * A `Retry-After` header as whole seconds: the number itself, or the seconds
 * until an HTTP date (never below 0). `undefined` when absent or unreadable.
 */
export function retryAfterSecondsOf(value: string | null | undefined): number | undefined {
  if (value === null || value === undefined || value.trim() === '') return undefined;
  const s = Number(value);
  if (Number.isFinite(s) && s >= 0) return Math.ceil(s);
  const at = Date.parse(value);
  if (!Number.isNaN(at)) return Math.max(0, Math.ceil((at - Date.now()) / 1000));
  return undefined;
}
