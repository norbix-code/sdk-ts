import { describe, expect, it } from 'vitest';

import { CodeModule } from '../../src/api/code.js';
import { NorbixError } from '../../src/index.js';
import { createMockFetch, expectedUrl, makeClient, stubRequestForPath } from '../_helpers.js';

/**
 * Auto-generated. Do not edit by hand — run `npm run generate-endpoints`
 * to refresh this file from the DTO definitions.
 *
 * Tests for api.code (12 endpoints).
 *
 * Each method is asserted against:
 *   - presence on the module (smoke check)
 *   - issued HTTP verb + URL with version segment substituted and path
 *     tokens interpolated from a stubbed request
 *   - auth, project, and (when applicable) account headers
 *   - account-scope guard: throws NORBIX_ACCOUNT_SCOPE_REQUIRED without accountId
 */
describe('api.code', () => {
  it('module exposes 12 method(s)', () => {
    const mock = createMockFetch();
    const mod = new CodeModule({} as never);
    void mod; // silence unused — we only need the type
    // Sanity check the auto-mapped surface exists on the namespaced client.
    const { norbix } = makeClient();
    const ns = (norbix.api as unknown as Record<string, unknown>)['code'] as Record<
      string,
      unknown
    >;
    expect(ns).toBeDefined();
    void mock;
    expect(typeof ns['invokeMarketplaceFunction']).toBe('function');
    expect(typeof ns['invokeCodeWorkflow']).toBe('function');
    expect(typeof ns['getCodeWorkflowWaitingRuns']).toBe('function');
    expect(typeof ns['resumeCodeWorkflowRun']).toBe('function');
    expect(typeof ns['openCodeWorkflowResumeLink']).toBe('function');
    expect(typeof ns['useCodeWorkflowResumeLink']).toBe('function');
    expect(typeof ns['getCodeWorkflowRuns']).toBe('function');
    expect(typeof ns['getCodeWorkflowRun']).toBe('function');
    expect(typeof ns['getCodeWorkflowRunLogs']).toBe('function');
    expect(typeof ns['resumeCodeWorkflowRunByKey']).toBe('function');
    expect(typeof ns['retryCodeWorkflowRunStep']).toBe('function');
    expect(typeof ns['cancelCodeWorkflowRun']).toBe('function');
  });

  it('invokeMarketplaceFunction: POST /{version}/code/marketplace/functions/{FunctionViewId}/invoke', async () => {
    const stub = stubRequestForPath(
      '/{version}/code/marketplace/functions/{FunctionViewId}/invoke',
    );
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/marketplace/functions/{FunctionViewId}/invoke',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['invokeMarketplaceFunction']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('POST');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('invokeMarketplaceFunction: an app signed in as a project user calls a function by its func_ id; the id goes in the path, the payload in the body', async () => {
    const { norbix, mock } = makeClient({});
    await norbix.api.code.invokeMarketplaceFunction({
      functionViewId: 'func_4wfmGwMTHP1hZwdfy1NQDe',
      payload: { text: 'house', target: 'lt', fallbackTarget: 'en' },
    });
    expect(mock.lastCall?.method).toBe('POST');
    expect(new URL(mock.lastCall!.url).pathname).toBe(
      '/v2/code/marketplace/functions/func_4wfmGwMTHP1hZwdfy1NQDe/invoke',
    );
    expect(JSON.parse(mock.lastCall!.body!)).toEqual({
      payload: { text: 'house', target: 'lt', fallbackTarget: 'en' },
    });
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
  });

  it("invokeMarketplaceFunction over a user's limit: one request, a NorbixError with 429, the code and when to try again", async () => {
    const limit =
      'One user may call this function 30 times a minute, and that is used up. Try again in 41 seconds.';
    const sent: string[] = [];
    const fetch = (async (input: string | URL | Request) => {
      sent.push(String(input));
      return new Response(
        JSON.stringify({
          isSuccess: false,
          output: { reason: 'limit', message: limit },
          responseStatus: {
            errorCode: 'CM-ERRORS-MARKETPLACE-055',
            message: limit,
            errors: [
              {
                errorCode: 'CM-ERRORS-MARKETPLACE-055',
                message: limit,
                context: { Limit: 'perMinute', Max: '30' },
              },
            ],
          },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '41' } },
      );
    }) as unknown as typeof globalThis.fetch;
    const { norbix } = makeClient({ fetch });

    const failure = await norbix.api.code
      .invokeMarketplaceFunction({
        functionViewId: 'func_1',
        payload: { text: 'house', target: 'lt' },
      })
      .then(
        () => undefined,
        (e: unknown) => e,
      );

    expect(failure).toBeInstanceOf(NorbixError);
    const error = failure as NorbixError;
    expect({
      status: error.status,
      code: error.code,
      retryAfterSeconds: error.retryAfterSeconds,
      message: error.message,
    }).toEqual({
      status: 429,
      code: 'CM-ERRORS-MARKETPLACE-055',
      retryAfterSeconds: 41,
      message: limit,
    });
    // A POST is not resent: the call is not paid twice.
    expect(sent).toHaveLength(1);
  });

  it('invokeCodeWorkflow: POST /{version}/code/workflows/{Id}/invoke', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/{Id}/invoke');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/{Id}/invoke',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['invokeCodeWorkflow']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('POST');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('getCodeWorkflowWaitingRuns: GET /{version}/code/workflows/runs', async () => {
    const stub = {};
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/runs',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['getCodeWorkflowWaitingRuns']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('GET');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('resumeCodeWorkflowRun: POST /{version}/code/workflows/runs/{RunId}/resume', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/runs/{RunId}/resume');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/runs/{RunId}/resume',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['resumeCodeWorkflowRun']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('POST');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('openCodeWorkflowResumeLink: GET /{version}/code/workflows/resume/{Token}', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/resume/{Token}');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/resume/{Token}',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['openCodeWorkflowResumeLink']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('GET');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('useCodeWorkflowResumeLink: POST /{version}/code/workflows/resume/{Token}', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/resume/{Token}');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/resume/{Token}',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['useCodeWorkflowResumeLink']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('POST');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('getCodeWorkflowRuns: GET /{version}/code/workflows/{Id}/runs', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/{Id}/runs');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/{Id}/runs',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['getCodeWorkflowRuns']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('GET');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('getCodeWorkflowRun: GET /{version}/code/workflows/runs/{RunId}', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/runs/{RunId}');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/runs/{RunId}',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['getCodeWorkflowRun']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('GET');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('getCodeWorkflowRunLogs: GET /{version}/code/workflows/runs/{RunId}/logs', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/runs/{RunId}/logs');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/runs/{RunId}/logs',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['getCodeWorkflowRunLogs']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('GET');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('resumeCodeWorkflowRunByKey: POST /{version}/code/workflows/{Id}/resume', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/{Id}/resume');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/{Id}/resume',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['resumeCodeWorkflowRunByKey']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('POST');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('retryCodeWorkflowRunStep: POST /{version}/code/workflows/runs/{RunId}/retry', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/runs/{RunId}/retry');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/runs/{RunId}/retry',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['retryCodeWorkflowRunStep']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('POST');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });

  it('cancelCodeWorkflowRun: POST /{version}/code/workflows/runs/{RunId}/cancel', async () => {
    const stub = stubRequestForPath('/{version}/code/workflows/runs/{RunId}/cancel');
    const expected = expectedUrl({
      baseUrl: 'https://api.norbix.io',
      path: '/{version}/code/workflows/runs/{RunId}/cancel',
      version: 'v2',
      stub,
    });
    const { norbix, mock } = makeClient({});
    const fn = (
      norbix.api as unknown as Record<
        string,
        Record<string, (a?: unknown, o?: unknown) => Promise<unknown>>
      >
    )['code']!['cancelCodeWorkflowRun']!;
    await fn(stub);
    expect(mock.lastCall).toBeDefined();
    expect(mock.lastCall?.method).toBe('POST');
    expect(mock.lastCall?.url.startsWith(expected)).toBe(true);
    expect(mock.lastCall?.headers.get('Authorization')).toBe('Bearer test-token');
    expect(mock.lastCall?.headers.get('norbix-project-id')).toBe('test-project');
  });
});
