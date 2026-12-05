import { describe, expect, it } from 'vitest';

import { makeClient } from '../_helpers.js';

/**
 * marketingOptIn on the sign-up calls and the invitation finish: the
 * person agreed to news and offers. Leave it out and the person starts with
 * marketing off. Each call is checked for the verb, the full path and the
 * JSON body (the field is sent when given, and not sent when left out).
 * Hand-written, so a regeneration of the per-module tests keeps it. Every
 * call goes to a mock fetch.
 */

function sent(mock: ReturnType<typeof makeClient>['mock']) {
  const call = mock.lastCall!;
  const url = new URL(call.url);
  return {
    verb: call.method,
    path: url.pathname,
    body: (call.body === undefined ? {} : JSON.parse(call.body)) as Record<string, unknown>,
  };
}

const cases = [
  {
    name: 'saveEmailUser',
    path: '/v2/membership/auth/register/email',
    request: { email: 'ada@example.com', password: 'correct-horse-battery-staple' },
  },
  {
    name: 'saveUserNameUser',
    path: '/v2/membership/auth/register/user-name',
    request: { userName: 'ada', password: 'correct-horse-battery-staple' },
  },
  {
    name: 'savePhoneUser',
    path: '/v2/membership/auth/register/phone',
    request: { phone: '+447700900123' },
  },
  {
    name: 'finishInvitation',
    path: '/v2/membership/auth/invitation/finish',
    request: { token: 'tok_invite', password: 'correct-horse-battery-staple' },
  },
] as const;

type Call = (request: Record<string, unknown>) => Promise<unknown>;

function method(norbix: ReturnType<typeof makeClient>['norbix'], name: string): Call {
  return (norbix.api.membership as unknown as Record<string, Call>)[name]!;
}

describe('marketingOptIn on sign-up and invitation finish', () => {
  for (const c of cases) {
    it(`${c.name}: POST ${c.path} sends marketingOptIn: true`, async () => {
      const { norbix, mock } = makeClient();
      await method(norbix, c.name)({ ...c.request, marketingOptIn: true });
      const { verb, path, body } = sent(mock);
      expect(verb).toBe('POST');
      expect(path).toBe(c.path);
      expect(body).toMatchObject({ ...c.request, marketingOptIn: true });
    });

    it(`${c.name}: marketingOptIn: false is sent as false`, async () => {
      const { norbix, mock } = makeClient();
      await method(norbix, c.name)({ ...c.request, marketingOptIn: false });
      expect(sent(mock).body['marketingOptIn']).toBe(false);
    });

    it(`${c.name}: left out, marketingOptIn is not sent`, async () => {
      const { norbix, mock } = makeClient();
      await method(norbix, c.name)({ ...c.request });
      const { verb, path, body } = sent(mock);
      expect(verb).toBe('POST');
      expect(path).toBe(c.path);
      expect('marketingOptIn' in body).toBe(false);
    });
  }
});
