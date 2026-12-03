import { describe, expect, it } from 'vitest';

import { makeClient } from '../_helpers.js';

/**
 * Review batch 5 routes on the exact path, with the query (reads) or the JSON
 * body (writes): this month's account costs, the signed-in person's e-mail
 * choices, and the push devices list filtered by a push integration.
 * Hand-written, so a regeneration of the per-module tests keeps it. Every
 * call goes to a mock fetch.
 */

const PUSH_INTEGRATION = 'int_5mccYvvoQc5OKAbfSoPJcP';

function sent(mock: ReturnType<typeof makeClient>['mock']) {
  const call = mock.lastCall!;
  const url = new URL(call.url);
  return {
    verb: call.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams.entries()),
    body: call.body === undefined ? undefined : (JSON.parse(call.body) as unknown),
  };
}

describe('review batch 5 routes', () => {
  it('hub.account.getAccountCurrentMonthCosts: GET /account/costs/current-month', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.account.getAccountCurrentMonthCosts();
    expect(sent(mock)).toEqual({
      verb: 'GET',
      path: '/v2/account/costs/current-month',
      query: {},
      body: undefined,
    });
  });

  it('hub.account.getMyEmailPreferences: GET /account/me/email-preferences', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.account.getMyEmailPreferences();
    expect(sent(mock)).toEqual({
      verb: 'GET',
      path: '/v2/account/me/email-preferences',
      query: {},
      body: undefined,
    });
  });

  it('hub.account.updateMyEmailPreferences: PUT with both choices in the body', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.account.updateMyEmailPreferences({
      gettingStartedTips: false,
      newsAndOffers: true,
    });
    const { verb, path, body } = sent(mock);
    expect(verb).toBe('PUT');
    expect(path).toBe('/v2/account/me/email-preferences');
    expect(body).toMatchObject({ gettingStartedTips: false, newsAndOffers: true });
  });

  it('hub.account.updateMyEmailPreferences: a field left out is not sent', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.account.updateMyEmailPreferences({ newsAndOffers: false });
    const body = sent(mock).body as Record<string, unknown>;
    expect(body).toMatchObject({ newsAndOffers: false });
    expect('gettingStartedTips' in body).toBe(false);
  });

  it('hub.notifications.getPushDevices passes integrationId in the query', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.notifications.getPushDevices({ integrationId: PUSH_INTEGRATION });
    const { verb, path, query } = sent(mock);
    expect(verb).toBe('GET');
    expect(path).toBe('/v2/notifications/push/devices');
    expect(query).toMatchObject({ integrationId: PUSH_INTEGRATION });
  });
});
