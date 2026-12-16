import { describe, expect, it } from 'vitest';

import type { CodeMashHub2 } from '../../src/types/hub2.dtos.js';
import { createMockFetch, makeClient } from '../_helpers.js';

/**
 * Campaign feat/composio (gateway Code.Marketplace.md §10.10, §10.11): routes 31
 * (categories) and 32 (discover), the browse `sources` filter, catalog paging and the
 * Composio key on Enable. Nothing leaves the process.
 */
const INTEGRATION = 'int_6Qp1dW2kRm8NsT4vYc0Hb';
const COMPOSIO = 'Composio' as CodeMashHub2.MarketplaceListingSource;

describe('hub.code Composio listings and discovery', () => {
  it('getMarketplaceCategories GETs the category list and reads the counts', async () => {
    const mock = createMockFetch({
      body: { totalListings: 1003, categories: [{ key: 'email', count: 363 }] },
    });
    const { norbix } = makeClient({ fetch: mock.fetch });

    const response = await norbix.hub.code.getMarketplaceCategories();

    const url = new URL(mock.lastCall!.url);
    expect(mock.lastCall!.method).toBe('GET');
    expect(url.pathname).toBe('/v2/code/marketplace/categories');
    expect([...url.searchParams.keys()]).toEqual([]);
    expect(response.totalListings).toBe(1003);
    expect(response.categories?.[0]?.key).toBe('email');
  });

  it('discoverMarketplace sends category and paging in the query and reads the three groups', async () => {
    const mock = createMockFetch({
      body: {
        ready: [{ listingViewId: 'ml_composio_gmail_v1' }],
        onConnection: [],
        notConnected: [{ listingViewId: 'ml_composio_outlook_v1' }],
        hasMore: true,
        startingAfter: 'tok_2',
      },
    });
    const { norbix } = makeClient({ fetch: mock.fetch });

    const page = await norbix.hub.code.discoverMarketplace({
      category: 'email',
      pageSize: 20,
      startingAfter: 'tok_1',
    });

    const url = new URL(mock.lastCall!.url);
    expect(mock.lastCall!.method).toBe('GET');
    expect(url.pathname).toBe('/v2/code/marketplace/discover');
    expect(url.searchParams.get('category')).toBe('email');
    expect(url.searchParams.get('pageSize')).toBe('20');
    expect(url.searchParams.get('startingAfter')).toBe('tok_1');
    expect(page.ready?.[0]?.listingViewId).toBe('ml_composio_gmail_v1');
    expect(page.notConnected).toHaveLength(1);
    expect(page.hasMore).toBe(true);
    expect(page.startingAfter).toBe('tok_2');
  });

  it('getMarketplaceListings sends the sources filter', async () => {
    const mock = createMockFetch({ body: { list: [] } });
    const { norbix } = makeClient({ fetch: mock.fetch });

    await norbix.hub.code.getMarketplaceListings({ sources: [COMPOSIO] });

    const url = new URL(mock.lastCall!.url);
    expect(url.pathname).toBe('/v2/code/marketplace/listings');
    expect(url.searchParams.toString()).toContain('Composio');
  });

  it('getMarketplaceFunctionCatalog sends pageSize, startingAfter and prefix', async () => {
    const mock = createMockFetch({ body: { functions: [], hasMore: false } });
    const { norbix } = makeClient({ fetch: mock.fetch });

    const response = await norbix.hub.code.getMarketplaceFunctionCatalog({
      integrationViewId: INTEGRATION,
      pageSize: 25,
      startingAfter: 'GMAIL_FETCH_EMAILS',
      prefix: 'GMAIL_',
    });

    const url = new URL(mock.lastCall!.url);
    expect(url.pathname).toBe(`/v2/code/marketplace/integrations/${INTEGRATION}/catalog`);
    expect(url.searchParams.get('pageSize')).toBe('25');
    expect(url.searchParams.get('startingAfter')).toBe('GMAIL_FETCH_EMAILS');
    expect(url.searchParams.get('prefix')).toBe('GMAIL_');
    expect(url.searchParams.has('integrationViewId')).toBe(false);
    expect(response.hasMore).toBe(false);
  });

  it('saveMarketplaceIntegration carries the Composio key in the body, never in the URL', async () => {
    const mock = createMockFetch({ body: { id: INTEGRATION } });
    const { norbix } = makeClient({ fetch: mock.fetch });

    await norbix.hub.code.saveMarketplaceIntegration({
      integration: {
        listingViewId: 'ml_composio_gmail_v1',
      } as CodeMashHub2.MarketplaceIntegrationDto,
      composioApiKey: 'placeholder-not-a-key',
      composioIntegrationName: 'Composio',
    });

    const call = mock.lastCall!;
    expect(call.method).toBe('POST');
    expect(call.url).not.toContain('placeholder-not-a-key');
    const body = JSON.parse((call.body as string | undefined) ?? '{}');
    expect(body.composioApiKey).toBe('placeholder-not-a-key');
    expect(body.composioIntegrationName).toBe('Composio');
    expect(body.integration.listingViewId).toBe('ml_composio_gmail_v1');
  });
});
