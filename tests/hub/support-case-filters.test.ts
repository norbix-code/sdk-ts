import { describe, expect, it } from 'vitest';

import type { CodeMashHub2 } from '../../src/types/hub2.dtos.js';
import { makeClient } from '../_helpers.js';

/**
 * Project home contract (gateway home-health-support): the support case list
 * takes a project and a "needs you" filter as query values, and every case
 * row says who wrote last. Hand-written, so a regeneration of the per-module
 * tests keeps it. Every call goes to a mock fetch.
 */

const PROJECT = 'pr_3dmq99Q8Qqk93jitChgNGW';

describe('support case list filters', () => {
  it('hub.support.getSupportCases: GET /support/cases with projectId and needsCustomer', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.support.getSupportCases({ projectId: PROJECT, needsCustomer: true });
    const call = mock.lastCall!;
    const url = new URL(call.url);
    expect({
      verb: call.method,
      path: url.pathname,
      projectId: url.searchParams.get('projectId'),
      needsCustomer: url.searchParams.get('needsCustomer'),
    }).toEqual({
      verb: 'GET',
      path: '/v2/support/cases',
      projectId: PROJECT,
      needsCustomer: 'true',
    });
  });

  it('without the filters the list sends neither', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.support.getSupportCases({});
    const url = new URL(mock.lastCall!.url);
    expect(url.searchParams.has('projectId')).toBe(false);
    expect(url.searchParams.has('needsCustomer')).toBe(false);
  });

  it('the case and the list row say who wrote last', () => {
    const kinds: CodeMashHub2.SupportMessageAuthorKind[] = [
      'Customer' as CodeMashHub2.SupportMessageAuthorKind,
      'Staff' as CodeMashHub2.SupportMessageAuthorKind,
      'Ai' as CodeMashHub2.SupportMessageAuthorKind,
      'System' as CodeMashHub2.SupportMessageAuthorKind,
    ];
    const row: Pick<CodeMashHub2.SupportCaseListProjection, 'lastMessageAuthorKind'> = {
      lastMessageAuthorKind: kinds[1],
    };
    const dto: Pick<CodeMashHub2.SupportCaseDto, 'lastMessageAuthorKind'> = {
      lastMessageAuthorKind: kinds[2],
    };
    expect([row.lastMessageAuthorKind, dto.lastMessageAuthorKind]).toEqual(['Staff', 'Ai']);
  });
});
