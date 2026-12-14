import { fromResponse } from '../client/errors.js';

/**
 * Minimal SSE wire parser over a `fetch` ReadableStream. Portable across
 * Node 18+ and browsers, and (unlike the browser `EventSource`) lets us send
 * an `Authorization` header. Zero deps.
 *
 * Parses the SSE framing only: `event:`, `data:`, `id:`, and the blank-line
 * dispatch. Comment lines (`:`) — used by ServiceStack heartbeats — are
 * ignored. Multi-line `data:` is joined with "\n" per the spec.
 */

export interface SseMessage {
  /** The `event:` field, or "message" when omitted. */
  event: string;
  /** Joined `data:` lines. */
  data: string;
  /** The last `id:` seen, if any. */
  id?: string;
}

export interface ReadSseOptions {
  signal?: AbortSignal;
  /** Called for each fully-parsed SSE message. */
  onMessage: (msg: SseMessage) => void;
  /** Called once when the response is open (status 200, stream started). */
  onOpen?: () => void;
}

/**
 * Open an SSE connection with `fetch` and pump parsed messages to
 * `onMessage` until the stream ends or `signal` aborts. Resolves when the
 * stream closes normally; rejects on network/HTTP error so the caller can
 * decide whether to reconnect.
 */
export async function readSse(
  url: string,
  init: RequestInit,
  options: ReadSseOptions,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const res = await fetchImpl(url, {
    ...init,
    headers: {
      Accept: 'text/event-stream',
      'Cache-Control': 'no-cache',
      ...(init.headers ?? {}),
    },
    signal: options.signal,
  });

  if (!res.ok) {
    // The gateway answers a refused subscription (401 / 403 / 404) with a JSON
    // body BEFORE the stream starts — e.g. `responseStatus.errorCode =
    // "AiChatChannelRefused"` for a chat channel that is not the caller's.
    // Keep that body: the client decides from `status` whether to retry, and
    // the caller reads `code` to learn why.
    throw await fromResponse(res, url);
  }
  if (!res.body) {
    throw new Error('SSE connect failed: response has no body stream');
  }

  options.onOpen?.();

  const reader = res.body.getReader();
  // End the read on abort even when the fetch implementation does not tie
  // the body to the signal (polyfills, test doubles): the pending read()
  // then resolves as done.
  const onAbort = () => {
    reader.cancel().catch(() => {});
  };
  if (options.signal?.aborted) onAbort();
  options.signal?.addEventListener('abort', onAbort, { once: true });
  const decoder = new TextDecoder();
  let buffer = '';

  // Per-event accumulators.
  let event = 'message';
  let dataLines: string[] = [];
  let lastId: string | undefined;

  const dispatch = () => {
    if (dataLines.length === 0 && event === 'message') {
      // Nothing meaningful (e.g. a stray blank line) — reset and skip.
      event = 'message';
      dataLines = [];
      return;
    }
    options.onMessage({ event, data: dataLines.join('\n'), id: lastId });
    event = 'message';
    dataLines = [];
  };

  const handleLine = (line: string) => {
    if (line === '') {
      dispatch();
      return;
    }
    if (line.startsWith(':')) {
      return; // comment / heartbeat
    }
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    // SSE: a single leading space after the colon is stripped.
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);

    switch (field) {
      case 'event':
        event = value;
        break;
      case 'data':
        dataLines.push(value);
        break;
      case 'id':
        lastId = value;
        break;
      // 'retry' ignored — reconnect policy is owned by the client.
    }
  };

  // A CR at the very end of a chunk may be the first half of a CRLF that the
  // next chunk completes. Turned into a line end on its own, the LF that
  // follows would read as a blank line and end the event early (and split a
  // multi-line `data:` in two), so it waits for the next chunk.
  let heldCr = false;
  const drain = () => {
    let idx: number;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      handleLine(line);
    }
  };

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        if (heldCr) {
          buffer += '\n';
          drain();
        }
        break;
      }
      let chunk = decoder.decode(value, { stream: true });
      if (heldCr) chunk = '\r' + chunk;
      heldCr = chunk.endsWith('\r');
      if (heldCr) chunk = chunk.slice(0, -1);
      buffer += chunk;

      // Normalize CRLF, split on newline, keep the trailing partial line.
      buffer = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      drain();
    }
  } finally {
    options.signal?.removeEventListener('abort', onAbort);
  }
}
