import { describe, expect, it, vi } from 'vitest';

import type { NorbixError } from '../../src/client/errors.js';
import { Norbix } from '../../src/index.js';
import { NorbixSseClient, aiChatClient } from '../../src/sse/client.js';
import {
  NorbixRealtimeEvents,
  agentChannel,
  aiChatChannel,
  inAppChannel,
  projectChannel,
} from '../../src/sse/events.js';
import { readSse } from '../../src/sse/stream.js';
import type { NorbixRealtimeEnvelope } from '../../src/sse/types.js';

/** Build a Response whose body streams the given SSE text in N chunks. */
function sseResponse(text: string, chunkSize = 16): Response {
  const enc = new TextEncoder();
  const bytes = enc.encode(text);
  let offset = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(offset, offset + chunkSize));
      offset += chunkSize;
    },
  });
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

const ENV: NorbixRealtimeEnvelope = {
  channel: 'inapp',
  eventName: 'payments.order.paid',
  projectId: 'p1',
  notificationId: 'n1',
  createdAtUtc: '2026-06-18T00:00:00Z',
  payload: { type: 'promoPopup', title: 'Thanks!', couponCode: 'NEXT20' },
};

describe('channel helpers', () => {
  it('build project channel names the gateway authz parser accepts', () => {
    expect(inAppChannel('abc')).toBe('project:abc:inapp');
    expect(agentChannel('abc')).toBe('project:abc:agent');
    expect(projectChannel('abc', 'project')).toBe('project:abc:project');
  });
});

describe('readSse', () => {
  it('keeps one event when a CRLF is split across two chunks (a CR ends one chunk, its LF starts the next)', async () => {
    const enc = new TextEncoder();
    const chunks = ['id: 7\r\ndata: {"a":1,\r', '\ndata: "b":2}\r', '\n\r\n'];
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const c of chunks) controller.enqueue(enc.encode(c));
        controller.close();
      },
    });
    const fakeFetch = vi.fn().mockResolvedValue(new Response(stream, { status: 200 }));
    const messages: { event: string; data: string; id?: string }[] = [];

    await readSse(
      'https://api.test/event-stream',
      { method: 'GET' },
      { onMessage: (m) => messages.push(m) },
      fakeFetch as unknown as typeof fetch,
    );

    expect(messages).toEqual([{ event: 'message', data: '{"a":1,\n"b":2}', id: '7' }]);
  });

  it('parses a frame split across chunks and ignores heartbeats', async () => {
    const frame =
      `: heartbeat\n` +
      `event: cmd.payments.order.paid\n` +
      `id: 42\n` +
      `data: ${JSON.stringify(ENV)}\n\n`;

    const messages: { event: string; data: string; id?: string }[] = [];
    const fakeFetch = vi.fn().mockResolvedValue(sseResponse(frame, 8));

    await readSse(
      'https://hub.test/event-stream',
      { method: 'GET' },
      { onMessage: (m) => messages.push(m) },
      fakeFetch as unknown as typeof fetch,
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]!.event).toBe('cmd.payments.order.paid');
    expect(messages[0]!.id).toBe('42');
    expect(JSON.parse(messages[0]!.data).payload.type).toBe('promoPopup');
  });
});

describe('NorbixSseClient', () => {
  it('streamUrl encodes channels as a query param', () => {
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test/',
      channels: [inAppChannel('p1')],
      fetchImpl: (async () => new Response(null)) as unknown as typeof fetch,
    });
    const url = new URL(client.streamUrl());
    expect(url.pathname).toBe('/event-stream');
    expect(url.searchParams.get('channels')).toBe('project:p1:inapp');
  });

  it('dispatches a parsed envelope to onMessage and on(eventName)', async () => {
    const frame = `event: cmd.payments.order.paid\n` + `data: ${JSON.stringify(ENV)}\n\n`;

    // Resolve once, then keep the stream "open" (empty) so reconnect does not loop.
    const fakeFetch = vi
      .fn()
      .mockResolvedValueOnce(sseResponse(frame, 64))
      .mockResolvedValue(new Response(new ReadableStream({ start: () => {} })));

    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      token: 'jwt-abc',
      channels: [inAppChannel('p1')],
      reconnect: { enabled: false },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });

    const all: NorbixRealtimeEnvelope[] = [];
    const named: NorbixRealtimeEnvelope[] = [];
    const inapp: NorbixRealtimeEnvelope[] = [];
    client.onMessage((e) => {
      all.push(e);
    });
    client.on('payments.order.paid', (e) => {
      named.push(e);
    });
    client.onInApp((e) => {
      inapp.push(e);
    });

    await client.connect();
    await client.whenStopped();

    expect(all).toHaveLength(1);
    expect(named).toHaveLength(1);
    expect(inapp).toHaveLength(1);
    expect(all[0]!.eventName).toBe('payments.order.paid');
    expect(all[0]!.notificationId).toBe('n1');

    // Auth header sent.
    const init = fakeFetch.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer jwt-abc');
  });

  it('ignores non-JSON control frames without throwing', async () => {
    const frame = `event: ss-heartbeat\ndata: not-json\n\n`;
    const fakeFetch = vi
      .fn()
      .mockResolvedValueOnce(sseResponse(frame, 64))
      .mockResolvedValue(new Response(new ReadableStream({ start: () => {} })));

    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      reconnect: { enabled: false },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });

    const all: NorbixRealtimeEnvelope[] = [];
    client.onMessage((e) => {
      all.push(e);
    });
    await client.connect();

    expect(all).toHaveLength(0);
  });
});

describe('NorbixSseClient — refused connections', () => {
  const refusedBody = {
    responseStatus: {
      isSuccess: false,
      errors: [{ errorCode: 'AiChatChannelRefused', message: 'Channel is not yours' }],
    },
  };

  it('403 on connect: exactly one request, status "refused", connect() rejects with the errorCode', async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(refusedBody), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      token: 'user-jwt',
      channels: ['ai-chat:p1:someone-else'],
      reconnect: { enabled: true, baseDelayMs: 1, maxDelayMs: 2 },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    const statuses: string[] = [];
    const errors: unknown[] = [];
    client.onStatus((s) => statuses.push(s));
    client.onError((e) => errors.push(e));

    await expect(client.connect()).rejects.toMatchObject({
      status: 403,
      code: 'AiChatChannelRefused',
    });

    expect(fakeFetch).toHaveBeenCalledTimes(1);
    expect(statuses).toEqual(['connecting', 'refused']);
    expect(errors).toHaveLength(1);
    expect((errors[0] as NorbixError).code).toBe('AiChatChannelRefused');
  });

  it.each([401, 404])('%s on connect is final too (no retry)', async (status) => {
    const fakeFetch = vi.fn().mockResolvedValue(new Response('', { status, statusText: 'Nope' }));
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      reconnect: { enabled: true, baseDelayMs: 1, maxDelayMs: 2 },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    await expect(client.connect()).rejects.toMatchObject({ status });
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });

  it('a 5xx on connect still reconnects (second attempt opens the stream)', async () => {
    const fakeFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 503, statusText: 'Busy' }))
      .mockResolvedValueOnce(sseResponse(`event: cmd.x\ndata: ${JSON.stringify(ENV)}\n\n`, 64));
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      reconnect: { enabled: true, baseDelayMs: 1, maxDelayMs: 2 },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    const statuses: string[] = [];
    const got: NorbixRealtimeEnvelope[] = [];
    client.onStatus((s) => {
      statuses.push(s);
      // stop after the first successful stream ends, so the test does not loop
      if (s === 'open') setTimeout(() => client.close(), 0);
    });
    client.onMessage((e) => {
      got.push(e);
    });

    await client.connect();
    await client.whenStopped();

    expect(fakeFetch).toHaveBeenCalledTimes(2);
    expect(statuses.slice(0, 3)).toEqual(['connecting', 'reconnecting', 'open']);
    expect(got).toHaveLength(1);
  });
});

describe('end-user AI chat stream', () => {
  it('aiChatChannel builds "ai-chat:{projectId}:{authId}"', () => {
    expect(aiChatChannel('pr_x', 'usr_y')).toBe('ai-chat:pr_x:usr_y');
    expect(NorbixRealtimeEvents.AiChat.TurnToken).toBe('ai.chat.turn.token');
    expect(NorbixRealtimeEvents.AiChat.SessionRenamed).toBe('ai.chat.session.renamed');
  });

  it('aiChatClient subscribes to exactly that channel', () => {
    const client = aiChatClient({
      hubUrl: 'https://api.test',
      projectId: 'pr_x',
      authId: 'usr_y',
      fetchImpl: (async () => new Response(null)) as unknown as typeof fetch,
    });
    const url = new URL(client.streamUrl());
    expect(url.origin).toBe('https://api.test');
    expect(url.searchParams.get('channels')).toBe('ai-chat:pr_x:usr_y');
  });

  it('norbix.aiChat() opens GET {api}/event-stream?channels=ai-chat:{projectId}:{authId} and parses a turn', async () => {
    const env = (eventName: string, payload: Record<string, unknown>) =>
      JSON.stringify({
        channel: 'ai-chat',
        eventName,
        projectId: 'pr_x',
        createdAtUtc: '2026-11-18T10:00:00Z',
        payload,
      });
    const token2 = env('ai.chat.turn.token', { turnId: 'trn_1', text: 'has shipped.' });
    const split = token2.indexOf('"createdAtUtc"'); // between two members: the joined "\n" is JSON whitespace
    const body =
      ': heartbeat\n\n' +
      'event: cmd.onConnect\ndata: {"id":"sub_1"}\n\n' +
      `id: 1\nevent: cmd.ai.chat.turn.started\ndata: ${env('ai.chat.turn.started', { turnId: 'trn_1' })}\n\n` +
      `id: 2\nevent: cmd.ai.chat.turn.token\ndata: ${env('ai.chat.turn.token', { turnId: 'trn_1', text: 'Your order ' })}\n\n` +
      `id: 3\r\nevent: cmd.ai.chat.turn.token\r\ndata: ${token2.slice(0, split)}\r\ndata: ${token2.slice(split)}\r\n\r\n` +
      `id: 4\nevent:cmd.ai.chat.turn.completed\ndata:${env('ai.chat.turn.completed', { turnId: 'trn_1' })}\n\n`;
    const fakeFetch = vi.fn().mockResolvedValue(sseResponse(body, 7));
    const norbix = new Norbix({
      bearerToken: 'user-jwt',
      projectId: 'pr_x',
      baseUrl: { api: 'https://api.test', hub: 'https://hub.invalid' },
      fetch: fakeFetch as unknown as typeof fetch,
    });

    const stream = norbix.aiChat({ authId: 'usr_y', reconnect: { enabled: false } });
    const got: { eventName: string; turnId: unknown; text: unknown }[] = [];
    const completed: string[] = [];
    stream.onMessage((e) => {
      const payload = e.payload as { turnId?: unknown; text?: unknown } | null | undefined;
      got.push({ eventName: e.eventName, turnId: payload?.turnId, text: payload?.text });
    });
    stream.on(NorbixRealtimeEvents.AiChat.TurnCompleted, (e) => {
      completed.push(e.eventName);
    });
    await stream.connect();
    await stream.whenStopped();

    expect(fakeFetch).toHaveBeenCalledTimes(1);
    const [url, init] = fakeFetch.mock.calls[0]! as [string, RequestInit];
    const u = new URL(url);
    expect(u.origin).toBe('https://api.test');
    expect(u.pathname).toBe('/event-stream');
    expect(u.searchParams.get('channels')).toBe('ai-chat:pr_x:usr_y');
    expect([...u.searchParams.keys()].sort()).toEqual(['channels', 't']);
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer user-jwt');
    expect(headers.Accept).toBe('text/event-stream');
    expect(headers['Cache-Control']).toBe('no-cache');

    expect(got).toEqual([
      { eventName: 'ai.chat.turn.started', turnId: 'trn_1', text: undefined },
      { eventName: 'ai.chat.turn.token', turnId: 'trn_1', text: 'Your order ' },
      { eventName: 'ai.chat.turn.token', turnId: 'trn_1', text: 'has shipped.' },
      { eventName: 'ai.chat.turn.completed', turnId: 'trn_1', text: undefined },
    ]);
    expect(completed).toEqual(['ai.chat.turn.completed']);
  });

  it('norbix.aiChat() streams from the API host with the client token and project', async () => {
    const fakeFetch = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ responseStatus: { errors: [{ errorCode: 'AiChatChannelRefused' }] } }),
          { status: 403, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const norbix = new Norbix({
      bearerToken: 'user-jwt',
      projectId: 'pr_x',
      baseUrl: { api: 'https://api.test', hub: 'https://hub.test' },
      fetch: fakeFetch as unknown as typeof fetch,
    });
    const stream = norbix.aiChat({
      authId: 'usr_other',
      reconnect: { enabled: true, baseDelayMs: 1 },
    });
    await expect(stream.connect()).rejects.toMatchObject({ code: 'AiChatChannelRefused' });

    expect(fakeFetch).toHaveBeenCalledTimes(1);
    const [url, init] = fakeFetch.mock.calls[0]! as [string, RequestInit];
    expect(new URL(url).origin).toBe('https://api.test');
    expect(new URL(url).searchParams.get('channels')).toBe('ai-chat:pr_x:usr_other');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer user-jwt');
  });
});

/** A stream the test feeds and ends by hand. */
function openStream(): { response: Response; push: (text: string) => void; end: () => void } {
  const enc = new TextEncoder();
  let ctrl!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      ctrl = c;
    },
  });
  return {
    response: new Response(stream, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    }),
    push: (text) => ctrl.enqueue(enc.encode(text)),
    end: () => ctrl.close(),
  };
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

describe('NorbixSseClient — the gateway wire format (B1, 2026-12-14)', () => {
  // As the gateway (ServiceStack server events) writes them on production:
  // the selector, a space, then the JSON — never a bare JSON data line.
  const order = { ...ENV, eventName: 'order.new', notificationId: 'ntf_1' };
  const wire =
    `id: 1\ndata: cmd.onConnect {"id":"sub_1","userId":"usr_sam","heartbeatIntervalMs":"60000"}\n\n` +
    `id: 2\ndata: *@cmd.onJoin {"DisplayName":"Emma","userId":"usr_emma"}\n\n` +
    `id: 3\ndata: cmd.order.new ${JSON.stringify(order)}\n\n` +
    `id: 4\ndata: project:p1:inapp@cmd.order.new ${JSON.stringify({ ...order, notificationId: null })}\n\n`;

  it('delivers "cmd.<name> {json}" and "<channel>@cmd.<name> {json}" frames; control frames reach no handler', async () => {
    const fakeFetch = vi.fn().mockResolvedValueOnce(sseResponse(wire, 11));
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      reconnect: { enabled: false },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    const inApp: (string | null | undefined)[] = [];
    const named: string[] = [];
    client.onInApp((e) => {
      inApp.push(e.notificationId);
    });
    client.on('order.new', (e) => {
      named.push(e.eventName);
    });

    await client.connect();
    await client.whenStopped();

    expect(inApp).toEqual(['ntf_1', null]);
    expect(named).toEqual(['order.new', 'order.new']);
  });
});

describe('NorbixSseClient — connect() resolves on open (B4, 2026-12-14)', () => {
  it('resolves while the stream stays open; later envelopes still arrive; close() stops it', async () => {
    const live = openStream();
    const fakeFetch = vi.fn().mockResolvedValueOnce(live.response);
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    const statuses: string[] = [];
    const got: string[] = [];
    client.onStatus((s) => statuses.push(s));
    client.onInApp((e) => {
      got.push(e.eventName);
    });

    await client.connect(); // used to hang here for as long as the stream was open
    expect(statuses).toEqual(['connecting', 'open']);

    live.push(`data: cmd.order.new ${JSON.stringify({ ...ENV, eventName: 'order.new' })}\n\n`);
    await tick(5);
    expect(got).toEqual(['order.new']);

    client.close();
    await client.whenStopped();
    expect(statuses).toEqual(['connecting', 'open', 'closed']);
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });

  it('close() before the stream opened resolves connect()', async () => {
    const fakeFetch = vi.fn().mockReturnValue(new Promise<Response>(() => {}));
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    const pending = client.connect();
    client.close();
    await expect(pending).resolves.toBeUndefined();
  });

  it('a refusal on a later reconnect does not reject connect() nor escape as an unhandled rejection', async () => {
    const first = openStream();
    const fakeFetch = vi
      .fn()
      .mockResolvedValueOnce(first.response)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ responseStatus: { errors: [{ errorCode: 'ProjectChannelRefused' }] } }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      );
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      reconnect: { enabled: true, baseDelayMs: 1, maxDelayMs: 2 },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    const statuses: string[] = [];
    const errors: unknown[] = [];
    client.onStatus((s) => statuses.push(s));
    client.onError((e) => errors.push(e));
    const unhandled: unknown[] = [];
    const onUnhandled = (e: unknown) => unhandled.push(e);
    process.on('unhandledRejection', onUnhandled);
    try {
      await client.connect();
      first.end(); // the server drops the stream; the reconnect is refused
      await client.whenStopped();
      await tick(5);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }

    expect(statuses).toEqual(['connecting', 'open', 'reconnecting', 'refused']);
    expect((errors as NorbixError[]).map((e) => e.code)).toEqual(['ProjectChannelRefused']);
    expect(unhandled).toEqual([]);
  });

  it('a refusal before the stream opened still rejects connect() with the gateway code', async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ responseStatus: { errors: [{ errorCode: 'ProjectChannelRefused' }] } }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      channels: [inAppChannel('pr_AnotherShop')],
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    await expect(client.connect()).rejects.toMatchObject({
      status: 403,
      code: 'ProjectChannelRefused',
    });
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });
});

describe('NorbixSseClient — heartbeat keeps the subscription (B1, 2026-12-14)', () => {
  it('after cmd.onConnect, POSTs {hubUrl}/event-heartbeat?id=… with the token at the interval the gateway asks for', async () => {
    const live = openStream();
    const calls: { url: string; method?: string; auth?: string }[] = [];
    const fakeFetch = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({
        url,
        method: init?.method,
        auth: (init?.headers as Record<string, string>)?.Authorization,
      });
      return url.includes('/event-stream') ? live.response : new Response('', { status: 200 });
    });
    // A page that reaches the hub through a proxy path: the absolute
    // heartbeatUrl the gateway sends is not reachable from it.
    const client = new NorbixSseClient({
      hubUrl: 'http://localhost:5180/nbx-hub',
      token: 'jwt-sam',
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    await client.connect();
    live.push(
      `data: cmd.onConnect {"id":"sub 9","heartbeatUrl":"https://nb-us-virginia.hub.norbix.ai/event-heartbeat?id=sub%209","heartbeatIntervalMs":"10"}\n\n`,
    );
    await tick(45);
    client.close();
    await client.whenStopped();
    const afterClose = calls.length;
    await tick(30);

    const heartbeats = calls.filter((c) => c.url.includes('/event-heartbeat'));
    expect(heartbeats.length).toBeGreaterThanOrEqual(2);
    expect(new Set(heartbeats.map((c) => `${c.method} ${c.url} ${c.auth}`))).toEqual(
      new Set(['POST http://localhost:5180/nbx-hub/event-heartbeat?id=sub%209 Bearer jwt-sam']),
    );
    // close() unregisters once and the heartbeat stops.
    expect(calls.filter((c) => c.url.includes('/event-unregister')).map((c) => c.url)).toEqual([
      'http://localhost:5180/nbx-hub/event-unregister?id=sub%209',
    ]);
    expect(calls.length).toBe(afterClose);
  });

  it('a heartbeat the gateway no longer knows (404) restarts the stream without an onError', async () => {
    const first = openStream();
    const second = openStream();
    const streams = [first.response, second.response];
    const fakeFetch = vi.fn(async (url: string) =>
      url.includes('/event-stream') ? streams.shift()! : new Response('', { status: 404 }),
    );
    const client = new NorbixSseClient({
      hubUrl: 'https://hub.test',
      reconnect: { enabled: true, baseDelayMs: 1, maxDelayMs: 2 },
      fetchImpl: fakeFetch as unknown as typeof fetch,
    });
    const statuses: string[] = [];
    const errors: unknown[] = [];
    client.onStatus((s) => statuses.push(s));
    client.onError((e) => errors.push(e));
    await client.connect();
    first.push(`data: cmd.onConnect {"id":"sub_1","heartbeatIntervalMs":"5"}\n\n`);
    await tick(40);
    client.close();
    await client.whenStopped();

    expect(statuses.slice(0, 4)).toEqual(['connecting', 'open', 'reconnecting', 'open']);
    expect(errors).toEqual([]);
  });
});

describe('norbix.sse()', () => {
  function realtimeClient(config: { bearerToken?: string } = {}) {
    const calls: { url: URL; method?: string; auth?: string }[] = [];
    const streams: ReturnType<typeof openStream>[] = [];
    const fakeFetch = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({
        url: new URL(url),
        method: init?.method,
        auth: (init?.headers as Record<string, string>)?.Authorization,
      });
      if (!url.includes('/event-stream')) return new Response('', { status: 200 });
      const stream = openStream();
      streams.push(stream);
      return stream.response;
    });
    const norbix = new Norbix({
      projectId: 'pr_x',
      baseUrl: { api: 'https://api.test', hub: 'https://hub.invalid' },
      fetch: fakeFetch as unknown as typeof fetch,
      ...config,
    });
    const opened = () => calls.filter((c) => c.url.pathname === '/event-stream');
    return { norbix, calls, streams, opened };
  }

  it('opens, keeps alive and closes the stream on the API host, never on the Hub', async () => {
    const { norbix, calls, streams } = realtimeClient({ bearerToken: 'user-jwt' });
    const stream = norbix.sse({ channels: [inAppChannel('pr_x')] });
    await stream.connect();
    streams[0]!.push(`data: cmd.onConnect {"id":"sub_1","heartbeatIntervalMs":"5"}\n\n`);
    await tick(40);
    stream.close();
    await stream.whenStopped();

    expect(calls[0]!.url.origin).toBe('https://api.test');
    expect(calls[0]!.url.pathname).toBe('/event-stream');
    expect(calls[0]!.url.searchParams.get('channels')).toBe('project:pr_x:inapp');
    expect(new Set(calls.map((c) => `${c.method} ${c.url.origin}${c.url.pathname}`))).toEqual(
      new Set([
        'GET https://api.test/event-stream',
        'POST https://api.test/event-heartbeat',
        'POST https://api.test/event-unregister',
      ]),
    );
  });

  it('reads the client token again when it reconnects', async () => {
    const { norbix, streams, opened } = realtimeClient({ bearerToken: 'old-jwt' });
    const stream = norbix.sse({ reconnect: { baseDelayMs: 1, maxDelayMs: 2 } });
    await stream.connect();
    norbix.setBearerToken('new-jwt');
    streams[0]!.end();
    await vi.waitFor(() => expect(opened()).toHaveLength(2));
    stream.close();
    await stream.whenStopped();

    expect(opened().map((c) => c.auth)).toEqual(['Bearer old-jwt', 'Bearer new-jwt']);
  });

  it('keeps a token passed in the options, also after the client token changes', async () => {
    const { norbix, streams, opened } = realtimeClient({ bearerToken: 'client-jwt' });
    const stream = norbix.sse({ token: 'own-jwt', reconnect: { baseDelayMs: 1, maxDelayMs: 2 } });
    await stream.connect();
    norbix.setBearerToken('new-jwt');
    streams[0]!.end();
    await vi.waitFor(() => expect(opened()).toHaveLength(2));
    stream.close();
    await stream.whenStopped();

    expect(opened().map((c) => c.auth)).toEqual(['Bearer own-jwt', 'Bearer own-jwt']);
  });
});
