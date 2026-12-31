import { NorbixError } from '../client/errors.js';

import { aiChatChannel, inAppChannel } from './events.js';
import { readSse, type SseMessage } from './stream.js';
import type {
  NorbixRealtimeEnvelope,
  NorbixRealtimeHandler,
  NorbixSseClientOptions,
  NorbixSseStatus,
} from './types.js';

const DEFAULT_VERSION = 'v3';
const DEFAULT_RECONNECT = { baseDelayMs: 500, maxDelayMs: 10_000, enabled: true };
/** The gateway's interval when cmd.onConnect names none (ServiceStack HeartbeatInterval). */
const DEFAULT_HEARTBEAT_MS = 5_000;

/**
 * Realtime / InApp client over SSE.
 *
 * ```ts
 * const sse = norbix.sse({ channels: [inAppChannel(projectId)] });
 * sse.onInApp((env) => console.log(env.eventName, env.payload));
 * await sse.connect(); // resolves once the stream is open
 * // ...
 * sse.close();
 * ```
 *
 * Wire format: the gateway (ServiceStack server events) sends each message
 * as `data: <selector> <json>`, e.g. `cmd.order.new {...}` or
 * `project:pr_x:inapp@cmd.order.new {...}`. The client reads the JSON after
 * the selector (a bare JSON `data:` line is accepted too). It also keeps the
 * subscription alive: the gateway drops a subscription that sends no
 * heartbeat for 30 s, so after `cmd.onConnect` the client calls the
 * heartbeat route at the interval the gateway asks for.
 *
 * Targeting (InApp plan §6b):
 *  - Pass `channels: [inAppChannel(projectId)]` for project/broadcast scope.
 *  - Pass NO channels and connect with a user token to receive only the
 *    events the gateway routes to that user (NotifyUserId). The two combine.
 *
 * Reconnect: on a dropped stream (network error, 5xx, clean server close)
 * the client reconnects with exponential backoff + jitter. A **401 / 403 /
 * 404 on connect is final**: the gateway refused the subscription (bad
 * token, a channel that is not yours, unknown route). The client sets the
 * status to `refused`, calls `onError` once, and `connect()` rejects with a
 * `NorbixError` whose `code` is the gateway's `responseStatus.errorCode`
 * (e.g. `AiChatChannelRefused`). It never retries a refusal. SSE has no server replay, so on (re)connect you should
 * ALSO fetch unread from the inbox (see the example) to catch up on anything
 * missed while disconnected — `Last-Event-Id` is sent as a hint but the
 * gateway does not replay a per-user backlog.
 */
export class NorbixSseClient {
  private readonly opts: Required<Pick<NorbixSseClientOptions, 'hubUrl'>> & NorbixSseClientOptions;
  private readonly fetchImpl: typeof fetch;
  private readonly reconnect: { baseDelayMs: number; maxDelayMs: number; enabled: boolean };

  private abort?: AbortController;
  private closed = false;
  private attempt = 0;
  private lastEventId?: string;
  private heartbeat?: ReturnType<typeof setInterval>;
  private subscriptionId?: string;
  private loop?: Promise<void>;
  private settleFirstOpen?: (err?: unknown) => void;

  private readonly handlers = new Set<NorbixRealtimeHandler>();
  private readonly eventHandlers = new Map<string, Set<NorbixRealtimeHandler>>();
  private statusHandler?: (s: NorbixSseStatus) => void;
  private errorHandler?: (err: unknown) => void;

  constructor(options: NorbixSseClientOptions) {
    if (!options.hubUrl) throw new Error('NorbixSseClient: hubUrl is required');
    this.opts = options as Required<Pick<NorbixSseClientOptions, 'hubUrl'>> &
      NorbixSseClientOptions;
    const f = options.fetchImpl ?? globalThis.fetch;
    if (typeof f !== 'function') {
      throw new Error(
        'NorbixSseClient: no fetch available. Pass options.fetchImpl on older runtimes.',
      );
    }
    this.fetchImpl = f;
    this.reconnect = { ...DEFAULT_RECONNECT, ...(options.reconnect ?? {}) };
  }

  /** Subscribe to every realtime envelope, regardless of event name. */
  onMessage(handler: NorbixRealtimeHandler): this {
    this.handlers.add(handler);
    return this;
  }

  /** Subscribe to a single event name, e.g. "payments.order.paid". */
  on(eventName: string, handler: NorbixRealtimeHandler): this {
    let set = this.eventHandlers.get(eventName);
    if (!set) {
      set = new Set();
      this.eventHandlers.set(eventName, set);
    }
    set.add(handler);
    return this;
  }

  /** Subscribe to all in-app envelopes (channel family "inapp"). */
  onInApp(handler: NorbixRealtimeHandler): this {
    return this.onMessage((env) => {
      if (env.channel === 'inapp') return handler(env);
    });
  }

  /** Connection lifecycle notifications. */
  onStatus(handler: (status: NorbixSseStatus) => void): this {
    this.statusHandler = handler;
    return this;
  }

  /** Connect errors (each failed attempt before a reconnect). */
  onError(handler: (err: unknown) => void): this {
    this.errorHandler = handler;
    return this;
  }

  /**
   * Open the stream. Resolves once the first connection is open; the stream
   * then keeps running in the background (with reconnect) until `close()`.
   * Rejects — without any retry — when the gateway refuses the subscription
   * (401 / 403 / 404) before it opened, and with the first error when
   * reconnect is off and the first attempt fails. `close()` before the stream
   * opened resolves it. A refusal or failure after the stream opened never
   * rejects: it is reported through `onError` and `onStatus`.
   */
  connect(): Promise<void> {
    if (this.loop && !this.closed) {
      // Already running: resolve with the running stream.
      return Promise.resolve();
    }
    this.closed = false;
    this.attempt = 0;
    const firstOpen = new Promise<void>((resolve, reject) => {
      this.settleFirstOpen = (err?: unknown) => {
        this.settleFirstOpen = undefined;
        if (err === undefined) resolve();
        else reject(err);
      };
    });
    // The loop never rejects: everything it meets is settled into firstOpen,
    // onError or onStatus, so a later refusal cannot become an unhandled rejection.
    this.loop = this.runLoop().catch((err) => {
      this.errorHandler?.(err);
    });
    return firstOpen;
  }

  /**
   * Resolves when the background stream stops for good: after `close()`, a
   * refusal, or — with reconnect off — when the stream ends. Never rejects.
   * (Before 4.94, `connect()` itself waited this long.)
   */
  whenStopped(): Promise<void> {
    return this.loop ?? Promise.resolve();
  }

  /** Stop the stream and disable reconnect. */
  close(): void {
    this.closed = true;
    this.stopHeartbeat();
    this.unregister();
    this.abort?.abort();
    this.setStatus('closed');
    this.settleFirstOpen?.();
  }

  /** The full stream URL including channels query. */
  streamUrl(): string {
    const version = this.opts.hubVersion ?? DEFAULT_VERSION;
    const base = this.opts.hubUrl.replace(/\/+$/, '');
    const url = new URL(`${base}/event-stream`);
    // ServiceStack reads channels from the query string.
    const channels = this.opts.channels ?? [];
    if (channels.length > 0) url.searchParams.set('channels', channels.join(','));
    // Stable id so the same logical client is recognizable in subscriber lists.
    url.searchParams.set('t', String(Date.now()));
    void version; // version is part of API paths; stream path is unversioned
    return url.toString();
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = {};
    const token = this.opts.token ?? this.opts.getToken?.();
    if (token) h['Authorization'] = `Bearer ${token}`;
    if (this.lastEventId) h['Last-Event-Id'] = this.lastEventId;
    return h;
  }

  private async runLoop(): Promise<void> {
    while (!this.closed) {
      this.abort = new AbortController();
      this.setStatus(this.attempt === 0 ? 'connecting' : 'reconnecting');
      try {
        await readSse(
          this.streamUrl(),
          { method: 'GET', headers: this.headers() },
          {
            signal: this.abort.signal,
            onOpen: () => {
              this.attempt = 0;
              this.setStatus('open');
              this.settleFirstOpen?.();
            },
            onMessage: (msg) => this.dispatch(msg),
          },
          this.fetchImpl,
        );
        // Stream ended cleanly (server closed). Reconnect unless closed.
      } catch (err) {
        if (this.closed) break;
        // Our own abort after a failed heartbeat is a restart, not an error.
        if (!this.abort.signal.aborted) this.errorHandler?.(err);
        if (isRefusal(err)) {
          // The gateway said no before the stream started. Retrying would
          // only repeat the same 401 / 403 / 404 forever.
          this.closed = true;
          this.stopHeartbeat();
          this.setStatus('refused');
          this.settleFirstOpen?.(err);
          return;
        }
        if (!this.reconnect.enabled) {
          this.settleFirstOpen?.(err);
        }
      } finally {
        this.stopHeartbeat();
        this.subscriptionId = undefined;
      }

      if (this.closed) break;
      if (!this.reconnect.enabled) {
        // Ended by itself and nothing will reopen it.
        this.closed = true;
        this.setStatus('closed');
        this.settleFirstOpen?.(new Error('NorbixSseClient: the stream ended before it opened'));
        break;
      }
      await this.sleep(this.backoffMs());
      this.attempt += 1;
    }
  }

  /** The heartbeat / unregister route of this hub for the current subscription. */
  private subscriptionRoute(path: 'event-heartbeat' | 'event-unregister'): string | undefined {
    if (!this.subscriptionId) return undefined;
    // Built from hubUrl, not from the absolute URL the gateway sends, so a
    // page that reaches the hub through a proxy path keeps working.
    const base = this.opts.hubUrl.replace(/\/+$/, '');
    return `${base}/${path}?id=${encodeURIComponent(this.subscriptionId)}`;
  }

  private startHeartbeat(connectArgs: Record<string, unknown>): void {
    this.stopHeartbeat();
    const id = connectArgs.id;
    if (typeof id !== 'string' || id.length === 0) return;
    this.subscriptionId = id;
    const asked = Number(connectArgs.heartbeatIntervalMs);
    const intervalMs = Number.isFinite(asked) && asked > 0 ? asked : DEFAULT_HEARTBEAT_MS;
    const abort = this.abort;
    this.heartbeat = setInterval(() => {
      const url = this.subscriptionRoute('event-heartbeat');
      if (!url) return;
      this.fetchImpl(url, { method: 'POST', headers: this.headers() }).then(
        (res) => {
          // The gateway no longer knows this subscription: open a new one.
          if (!res.ok) abort?.abort();
        },
        () => {
          /* a missed heartbeat is retried at the next tick */
        },
      );
    }, intervalMs);
    // Never keep a Node process alive just for heartbeats.
    (this.heartbeat as { unref?: () => void }).unref?.();
  }

  private stopHeartbeat(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = undefined;
  }

  private unregister(): void {
    const url = this.subscriptionRoute('event-unregister');
    this.subscriptionId = undefined;
    if (!url) return;
    this.fetchImpl(url, { method: 'POST', headers: this.headers() }).catch(() => {
      /* best effort: the gateway drops an idle subscription anyway */
    });
  }

  private dispatch(msg: SseMessage): void {
    if (msg.id) this.lastEventId = msg.id;

    const frame = parseFrame(msg);
    if (!frame) return; // not a JSON message (e.g. a control frame)

    if (frame.command === 'onConnect') {
      this.startHeartbeat(frame.body as Record<string, unknown>);
      return;
    }

    const envelope = frame.body as NorbixRealtimeEnvelope;
    if (!envelope || typeof envelope.eventName !== 'string') return;

    for (const h of this.handlers) void h(envelope);
    const named = this.eventHandlers.get(envelope.eventName);
    if (named) for (const h of named) void h(envelope);
  }

  private backoffMs(): number {
    const exp = Math.min(this.reconnect.maxDelayMs, this.reconnect.baseDelayMs * 2 ** this.attempt);
    // Full jitter.
    return Math.random() * exp;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private setStatus(s: NorbixSseStatus): void {
    this.statusHandler?.(s);
  }
}

/**
 * One SSE message as the gateway sends it: `data: <selector> <json>`, where
 * the selector is `cmd.<name>` or `<channel>@cmd.<name>`. A bare JSON `data:`
 * (the selector in `event:`) is accepted too. Null when the body is not JSON.
 */
export function parseFrame(msg: SseMessage): { command?: string; body: unknown } | null {
  const data = msg.data.trimStart();
  let selector = msg.event;
  let json = data;
  if (!data.startsWith('{') && !data.startsWith('[')) {
    const space = data.indexOf(' ');
    if (space <= 0) return null;
    selector = data.slice(0, space);
    json = data.slice(space + 1);
  }
  let body: unknown;
  try {
    body = JSON.parse(json);
  } catch {
    return null;
  }
  const at = selector.lastIndexOf('@');
  const cmd = at >= 0 ? selector.slice(at + 1) : selector;
  const command = cmd.startsWith('cmd.') ? cmd.slice('cmd.'.length) : undefined;
  return { command, body };
}

/** 401 / 403 / 404 on connect: the subscription was refused, not interrupted. */
function isRefusal(err: unknown): err is NorbixError {
  return (
    err instanceof NorbixError && (err.status === 401 || err.status === 403 || err.status === 404)
  );
}

/** Convenience: build a client already subscribed to a project's in-app channel. */
export function inAppClient(
  options: Omit<NorbixSseClientOptions, 'channels'> & { projectId: string },
): NorbixSseClient {
  return new NorbixSseClient({
    ...options,
    channels: [inAppChannel(options.projectId)],
  });
}

/**
 * Convenience: a client subscribed to one user's end-user AI chat channel.
 * `hubUrl` here is the **API** host (the chat stream is served there with the
 * project user's token); `norbix.aiChat(...)` fills it in for you.
 */
export function aiChatClient(
  options: Omit<NorbixSseClientOptions, 'channels'> & { projectId: string; authId: string },
): NorbixSseClient {
  return new NorbixSseClient({
    ...options,
    channels: [aiChatChannel(options.projectId, options.authId)],
  });
}
