import { describe, expect, it } from 'vitest';

import { Norbix } from '../../src/index.js';
import { CodeMashHub2 } from '../../src/types/hub2.dtos.js';
import { createMockFetch } from '../_helpers.js';

/**
 * Email Templates Library restyle: the system templates come in five themes,
 * Modern and Midnight next to Text, Branded and Creative. A list that carries
 * the new themes reads, and the theme filter sends them one entry per value.
 * Hand-written, so a regeneration of the per-module tests keeps it.
 */

const LIST = {
  list: {
    items: [
      { id: 'tpl_modern', displayName: 'Receipt', theme: 'Modern' },
      { id: 'tpl_midnight', displayName: 'Black Friday', theme: 'Midnight' },
    ],
    hasMore: false,
    hasPrevious: false,
  },
};

function client() {
  const mock = createMockFetch({ body: LIST });
  const norbix = new Norbix({
    bearerToken: 'test-token',
    projectId: 'test-project',
    apiVersion: 'v2',
    hubVersion: 'v2',
    baseUrl: { api: 'https://api.norbix.io', hub: 'https://hub.norbix.io' },
    fetch: mock.fetch,
  });
  return { norbix, mock };
}

describe('email library themes', () => {
  it('the theme enum lists all five values in order', () => {
    expect(Object.values(CodeMashHub2.SystemEmailTemplateTheme)).toEqual([
      'Text',
      'Branded',
      'Creative',
      'Modern',
      'Midnight',
    ]);
  });

  it('hub.notifications.getSystemEmailTemplates reads Modern and Midnight rows', async () => {
    const { norbix, mock } = client();
    const res = await norbix.hub.notifications.getSystemEmailTemplates({
      themes: [
        CodeMashHub2.SystemEmailTemplateTheme.Modern,
        CodeMashHub2.SystemEmailTemplateTheme.Midnight,
      ],
    });
    const url = new URL(mock.lastCall!.url);
    expect({
      verb: mock.lastCall!.method,
      path: url.pathname,
      themes: url.searchParams.getAll('themes'),
      read: res.list?.items.map((t) => t.theme),
    }).toEqual({
      verb: 'GET',
      path: '/v2/notifications/email/system-templates',
      themes: ['Modern', 'Midnight'],
      read: [
        CodeMashHub2.SystemEmailTemplateTheme.Modern,
        CodeMashHub2.SystemEmailTemplateTheme.Midnight,
      ],
    });
  });
});
