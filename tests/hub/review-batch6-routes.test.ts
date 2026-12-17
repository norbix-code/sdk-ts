import { describe, expect, it } from 'vitest';

import type { CodeMashApi2 } from '../../src/types/api2.dtos.js';
import type { CodeMashHub2 } from '../../src/types/hub2.dtos.js';
import { makeClient } from '../_helpers.js';

/**
 * Review batch 6 contract: the contacts list looks contacts up by exact ids
 * (`ct_…` contact ids or `usr_…` login ids), sent as one query entry per id;
 * the new read-only fields are on the types. Hand-written, so a regeneration
 * of the per-module tests keeps it. Every call goes to a mock fetch.
 */

const IDS = ['ct_3dmq99Q8Qqk93jitChgNGW', 'usr_2R5So1Lbfc7MNr5lkY522S'];

function sent(mock: ReturnType<typeof makeClient>['mock']) {
  const call = mock.lastCall!;
  const url = new URL(call.url);
  return { verb: call.method, path: url.pathname, ids: url.searchParams.getAll('ids'), url };
}

describe('review batch 6 contract', () => {
  it('hub.membership.getAllContacts: GET /membership/users with ids=…&ids=…', async () => {
    const { norbix, mock } = makeClient();
    await norbix.hub.membership.getAllContacts({ ids: IDS, pageSize: IDS.length });
    const { verb, path, ids, url } = sent(mock);
    expect({ verb, path, ids, pageSize: url.searchParams.get('pageSize') }).toEqual({
      verb: 'GET',
      path: '/v2/membership/users',
      ids: IDS,
      pageSize: '2',
    });
  });

  it('api.membership.getAllContacts: GET /membership/users with ids=…&ids=…', async () => {
    const { norbix, mock } = makeClient();
    await norbix.api.membership.getAllContacts({ ids: IDS });
    const { verb, path, ids } = sent(mock);
    expect({ verb, path, ids }).toEqual({ verb: 'GET', path: '/v2/membership/users', ids: IDS });
  });

  it('the new read-only fields are on the types', () => {
    const project: Pick<CodeMashHub2.ProjectDto, 'createdOn'> = {
      createdOn: '2026-12-16T10:00:00Z',
    };
    const row: Pick<CodeMashHub2.ProjectListItemDto, 'createdOn' | 'iconEnv'> = {
      createdOn: '2026-12-16T10:00:00Z',
      iconEnv: 'PROD',
    };
    const brand: Pick<CodeMashHub2.ProjectBrandDto, 'logoEnv' | 'iconEnv'> = {
      logoEnv: 'PROD',
      iconEnv: 'PROD',
    };
    const login: Pick<CodeMashApi2.AuthDto, 'provider'> = { provider: 'google' };
    const run: Pick<CodeMashHub2.MarketplaceFunctionRunDto, 'errorCode' | 'errorText'> = {
      errorCode: 'CM-ERRORS-CODE-001',
      errorText: 'The function failed.',
    };
    expect([project, row, brand, login, run]).toHaveLength(5);
  });
});
