# Hub · Code

[← Back to Hub index](./_index.md) · [↑ Back to project README](../../README.md)

Accessed as `norbix.hub.code` on the [`Norbix`](../../README.md#authentication) client.

## Endpoints

| Method                                                                              | Verb     | Path                                                                                              | Scope     |
| ----------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------- | --------- |
| [`enableCode`](#enablecode)                                                         | `PUT`    | `/{version}/code/enable`                                                                          | `project` |
| [`disableCode`](#disablecode)                                                       | `PUT`    | `/{version}/code/disable`                                                                         | `project` |
| [`getCodeIntegrations`](#getcodeintegrations)                                       | `GET`    | `/{version}/code/integrations`                                                                    | `project` |
| [`getCodeIntegration`](#getcodeintegration)                                         | `GET`    | `/{version}/code/integrations/{id}`                                                               | `project` |
| [`saveCodeIntegration`](#savecodeintegration)                                       | `POST`   | `/{version}/code/integrations`                                                                    | `project` |
| [`testCodeIntegration`](#testcodeintegration)                                       | `POST`   | `/{version}/code/integrations/test`                                                               | `project` |
| [`confirmCodeIntegrationHumanDelivery`](#confirmcodeintegrationhumandelivery)       | `POST`   | `/{version}/code/integrations/confirm-human-delivery`                                             | `project` |
| [`deleteCodeIntegration`](#deletecodeintegration)                                   | `DELETE` | `/{version}/code/integrations/{Id}`                                                               | `project` |
| [`enableCodeIntegration`](#enablecodeintegration)                                   | `PUT`    | `/{version}/code/integrations/{Id}/enable`                                                        | `project` |
| [`disableCodeIntegration`](#disablecodeintegration)                                 | `PUT`    | `/{version}/code/integrations/{Id}/disable`                                                       | `project` |
| [`getMarketplaceListings`](#getmarketplacelistings)                                 | `GET`    | `/{version}/code/marketplace/listings`                                                            | `project` |
| [`getMarketplaceListingFunctionTokens`](#getmarketplacelistingfunctiontokens)       | `GET`    | `/{version}/code/marketplace/listings/{ListingViewId}/functions/{FunctionKey}/tokens`             | `project` |
| [`getMarketplaceListingTools`](#getmarketplacelistingtools)                         | `GET`    | `/{version}/code/marketplace/listings/{ListingViewId}/tools`                                      | `project` |
| [`getMarketplaceIntegrations`](#getmarketplaceintegrations)                         | `GET`    | `/{version}/code/marketplace/integrations`                                                        | `project` |
| [`getMarketplaceIntegration`](#getmarketplaceintegration)                           | `GET`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}`                                    | `project` |
| [`saveMarketplaceIntegration`](#savemarketplaceintegration)                         | `POST`   | `/{version}/code/marketplace/integrations`                                                        | `project` |
| [`deleteMarketplaceIntegration`](#deletemarketplaceintegration)                     | `DELETE` | `/{version}/code/marketplace/integrations/{IntegrationViewId}`                                    | `project` |
| [`enableMarketplaceIntegration`](#enablemarketplaceintegration)                     | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/enable`                             | `project` |
| [`disableMarketplaceIntegration`](#disablemarketplaceintegration)                   | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/disable`                            | `project` |
| [`getMarketplaceFunctions`](#getmarketplacefunctions)                               | `GET`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions`                          | `project` |
| [`getMarketplaceFunction`](#getmarketplacefunction)                                 | `GET`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}`         | `project` |
| [`saveMarketplaceFunction`](#savemarketplacefunction)                               | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions`                          | `project` |
| [`deleteMarketplaceFunction`](#deletemarketplacefunction)                           | `DELETE` | `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}`         | `project` |
| [`enableMarketplaceFunction`](#enablemarketplacefunction)                           | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}/enable`  | `project` |
| [`disableMarketplaceFunction`](#disablemarketplacefunction)                         | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}/disable` | `project` |
| [`getMarketplaceFunctionTokens`](#getmarketplacefunctiontokens)                     | `GET`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}/tokens`  | `project` |
| [`invokeMarketplaceFunction`](#invokemarketplacefunction)                           | `POST`   | `/{version}/code/marketplace/functions/{FunctionViewId}/invoke`                                   | `project` |
| [`getMarketplaceListing`](#getmarketplacelisting)                                   | `GET`    | `/{version}/code/marketplace/listings/{ListingViewId}`                                            | `project` |
| [`testMarketplaceIntegration`](#testmarketplaceintegration)                         | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/test`                               | `project` |
| [`saveCodeWorkflow`](#savecodeworkflow)                                             | `PUT`    | `/{version}/code/workflows`                                                                       | `project` |
| [`saveCodeWorkflowCanvas`](#savecodeworkflowcanvas)                                 | `PUT`    | `/{version}/code/workflows/{Id}/canvas`                                                           | `project` |
| [`setCodeWorkflowStartEvent`](#setcodeworkflowstartevent)                           | `PUT`    | `/{version}/code/workflows/{Id}/start-event`                                                      | `project` |
| [`publishCodeWorkflow`](#publishcodeworkflow)                                       | `POST`   | `/{version}/code/workflows/{Id}/publish`                                                          | `project` |
| [`getCodeWorkflowDraft`](#getcodeworkflowdraft)                                     | `GET`    | `/{version}/code/workflows/{Id}/draft`                                                            | `project` |
| [`discardCodeWorkflowDraft`](#discardcodeworkflowdraft)                             | `DELETE` | `/{version}/code/workflows/{Id}/draft`                                                            | `project` |
| [`getCodeWorkflowVersions`](#getcodeworkflowversions)                               | `GET`    | `/{version}/code/workflows/{Id}/versions`                                                         | `project` |
| [`getCodeWorkflowVersionDiff`](#getcodeworkflowversiondiff)                         | `GET`    | `/{version}/code/workflows/{Id}/versions/diff`                                                    | `project` |
| [`validateCodeWorkflow`](#validatecodeworkflow)                                     | `POST`   | `/{version}/code/workflows/validate`                                                              | `project` |
| [`getCodeWorkflows`](#getcodeworkflows)                                             | `GET`    | `/{version}/code/workflows`                                                                       | `project` |
| [`getCodeWorkflow`](#getcodeworkflow)                                               | `GET`    | `/{version}/code/workflows/{Id}`                                                                  | `project` |
| [`deleteCodeWorkflow`](#deletecodeworkflow)                                         | `DELETE` | `/{version}/code/workflows/{Id}`                                                                  | `project` |
| [`enableCodeWorkflow`](#enablecodeworkflow)                                         | `PUT`    | `/{version}/code/workflows/{Id}/enable`                                                           | `project` |
| [`disableCodeWorkflow`](#disablecodeworkflow)                                       | `PUT`    | `/{version}/code/workflows/{Id}/disable`                                                          | `project` |
| [`getCodeWorkflowSchema`](#getcodeworkflowschema)                                   | `GET`    | `/{version}/code/workflows/schema`                                                                | `project` |
| [`enableCodeWorkflows`](#enablecodeworkflows)                                       | `PUT`    | `/{version}/code/workflows/enable`                                                                | `project` |
| [`disableCodeWorkflows`](#disablecodeworkflows)                                     | `PUT`    | `/{version}/code/workflows/disable`                                                               | `project` |
| [`installMarketplaceWorkflow`](#installmarketplaceworkflow)                         | `POST`   | `/{version}/code/marketplace/listings/{ListingViewId}/install-workflow`                           | `project` |
| [`invokeCodeWorkflow`](#invokecodeworkflow)                                         | `POST`   | `/{version}/code/workflows/{Id}/invoke`                                                           | `project` |
| [`testCodeWorkflow`](#testcodeworkflow)                                             | `POST`   | `/{version}/code/workflows/{Id}/test`                                                             | `project` |
| [`getMarketplaceIntegrationAccess`](#getmarketplaceintegrationaccess)               | `GET`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/access`                             | `project` |
| [`setMarketplaceIntegrationRoleAccess`](#setmarketplaceintegrationroleaccess)       | `PUT`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/access/roles`                       | `project` |
| [`saveMarketplaceIntegrationCustomAccess`](#savemarketplaceintegrationcustomaccess) | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/access/roles/custom`                | `project` |
| [`getMarketplaceIntegrationTools`](#getmarketplaceintegrationtools)                 | `GET`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/tools`                              | `project` |
| [`startMarketplaceIntegrationSignIn`](#startmarketplaceintegrationsignin)           | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/oauth/start`                        | `project` |
| [`signOutMarketplaceIntegration`](#signoutmarketplaceintegration)                   | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/oauth/sign-out`                     | `project` |
| [`replaceMarketplaceIntegrationSecrets`](#replacemarketplaceintegrationsecrets)     | `PUT`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/secrets`                            | `project` |
| [`revealMarketplaceIntegrationSecrets`](#revealmarketplaceintegrationsecrets)       | `POST`   | `/{version}/code/marketplace/integrations/{IntegrationViewId}/secrets/reveal`                     | `project` |
| [`setMarketplaceIntegrationTokenMappings`](#setmarketplaceintegrationtokenmappings) | `PUT`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/token-mappings`                     | `project` |
| [`getMarketplaceFunctionCatalog`](#getmarketplacefunctioncatalog)                   | `GET`    | `/{version}/code/marketplace/integrations/{IntegrationViewId}/catalog`                            | `project` |
| [`getMarketplaceFunctionRuns`](#getmarketplacefunctionruns)                         | `GET`    | `/{version}/code/marketplace/functions/runs`                                                      | `project` |
| [`getMarketplaceCategories`](#getmarketplacecategories)                             | `GET`    | `/{version}/code/marketplace/categories`                                                          | `project` |
| [`discoverMarketplace`](#discovermarketplace)                                       | `GET`    | `/{version}/code/marketplace/discover`                                                            | `project` |
| [`getCodeFunctions`](#getcodefunctions)                                             | `GET`    | `/{version}/code/functions`                                                                       | `project` |
| [`getCodeFunctionEventSample`](#getcodefunctioneventsample)                         | `GET`    | `/{version}/code/functions/event-sample`                                                          | `project` |
| [`getCodeFunctionQualifiers`](#getcodefunctionqualifiers)                           | `GET`    | `/{version}/code/functions/qualifiers`                                                            | `project` |
| [`getCodeFunctionRuns`](#getcodefunctionruns)                                       | `GET`    | `/{version}/code/functions/runs`                                                                  | `project` |
| [`invokeCodeFunction`](#invokecodefunction)                                         | `POST`   | `/{version}/code/functions/invoke`                                                                | `project` |
| [`getCodeWorkflowWaitingRuns`](#getcodeworkflowwaitingruns)                         | `GET`    | `/{version}/code/workflows/runs`                                                                  | `project` |
| [`resumeCodeWorkflowRun`](#resumecodeworkflowrun)                                   | `POST`   | `/{version}/code/workflows/runs/{RunId}/resume`                                                   | `project` |
| [`openCodeWorkflowResumeLink`](#opencodeworkflowresumelink)                         | `GET`    | `/{version}/code/workflows/resume/{Token}`                                                        | `project` |
| [`useCodeWorkflowResumeLink`](#usecodeworkflowresumelink)                           | `POST`   | `/{version}/code/workflows/resume/{Token}`                                                        | `project` |
| [`getCodeWorkflowRuns`](#getcodeworkflowruns)                                       | `GET`    | `/{version}/code/workflows/{Id}/runs`                                                             | `project` |
| [`getCodeWorkflowRun`](#getcodeworkflowrun)                                         | `GET`    | `/{version}/code/workflows/runs/{RunId}`                                                          | `project` |
| [`getCodeWorkflowRunLogs`](#getcodeworkflowrunlogs)                                 | `GET`    | `/{version}/code/workflows/runs/{RunId}/logs`                                                     | `project` |
| [`resumeCodeWorkflowRunByKey`](#resumecodeworkflowrunbykey)                         | `POST`   | `/{version}/code/workflows/{Id}/resume`                                                           | `project` |
| [`retryCodeWorkflowRunStep`](#retrycodeworkflowrunstep)                             | `POST`   | `/{version}/code/workflows/runs/{RunId}/retry`                                                    | `project` |
| [`cancelCodeWorkflowRun`](#cancelcodeworkflowrun)                                   | `POST`   | `/{version}/code/workflows/runs/{RunId}/cancel`                                                   | `project` |

## Reference

### enableCode

`PUT` `/{version}/code/enable`

Enable the resource.

**Request DTO**: `CodeMashHub2.EnableCode`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.enableCode({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### disableCode

`PUT` `/{version}/code/disable`

Disable the resource.

**Request DTO**: `CodeMashHub2.DisableCode`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.disableCode({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### getCodeIntegrations

`GET` `/{version}/code/integrations`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeIntegrations`
**Response**: `CodeMashHub2.GetCodeIntegrationsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeIntegrations({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetCodeIntegrationsResponse
```

[↑ Top](#endpoints)

### getCodeIntegration

`GET` `/{version}/code/integrations/{id}`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeIntegration`
**Response**: `CodeMashHub2.GetCodeIntegrationResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeIntegration({
  id: 'id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetCodeIntegrationResponse
```

[↑ Top](#endpoints)

### saveCodeIntegration

`POST` `/{version}/code/integrations`

Upsert an item (create or update).

**Request DTO**: `CodeMashHub2.SaveCodeIntegration`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.saveCodeIntegration({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### testCodeIntegration

`POST` `/{version}/code/integrations/test`

Run a connection / delivery test against the integration.

**Request DTO**: `CodeMashHub2.TestCodeIntegration`
**Response**: `CodeMashHub2.TestCodeIntegrationResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.testCodeIntegration({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.TestCodeIntegrationResponse
```

[↑ Top](#endpoints)

### confirmCodeIntegrationHumanDelivery

`POST` `/{version}/code/integrations/confirm-human-delivery`

**Request DTO**: `CodeMashHub2.ConfirmCodeIntegrationHumanDeliveryRequest`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.confirmCodeIntegrationHumanDelivery({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### deleteCodeIntegration

`DELETE` `/{version}/code/integrations/{Id}`

Delete an item.

**Request DTO**: `CodeMashHub2.DeleteCodeIntegrationRequest`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.deleteCodeIntegration({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### enableCodeIntegration

`PUT` `/{version}/code/integrations/{Id}/enable`

Enable the resource.

**Request DTO**: `CodeMashHub2.EnableCodeIntegrationRequest`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.enableCodeIntegration({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### disableCodeIntegration

`PUT` `/{version}/code/integrations/{Id}/disable`

Disable the resource.

**Request DTO**: `CodeMashHub2.DisableCodeIntegrationRequest`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.disableCodeIntegration({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### getMarketplaceListings

`GET` `/{version}/code/marketplace/listings`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceListings`
**Response**: `CodeMashHub2.GetMarketplaceListingsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceListings({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceListingsResponse
```

[↑ Top](#endpoints)

### getMarketplaceListingFunctionTokens

`GET` `/{version}/code/marketplace/listings/{ListingViewId}/functions/{FunctionKey}/tokens`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceListingFunctionTokens`
**Response**: `CodeMashHub2.GetMarketplaceTokensResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceListingFunctionTokens({
  ListingViewId: 'ListingViewId-here',
  FunctionKey: 'FunctionKey-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceTokensResponse
```

[↑ Top](#endpoints)

### getMarketplaceListingTools

`GET` `/{version}/code/marketplace/listings/{ListingViewId}/tools`

A listing's tools, one page at a time, before any connection exists: a Composio listing's toolkit tools (key, name, one line, read-only or not) or another listing's functions. Sorted by key. `pageSize` is 1 to 100 (default 25); pass the last key of a page as `startingAfter` for the next one while `hasMore` is true; `prefix` keeps only tools whose key or name starts with it (any case).

**Request DTO**: `CodeMashHub2.GetMarketplaceListingTools`
**Response**: `CodeMashHub2.GetMarketplaceListingToolsResponse` (`tools`, `total`, `hasMore`)

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

let startingAfter: string | undefined;
do {
  const page = await norbix.hub.code.getMarketplaceListingTools({
    listingViewId: 'ml_composio_gmail',
    prefix: 'GMAIL_FETCH',
    pageSize: 50,
    startingAfter,
  });
  for (const t of page.tools ?? []) console.log(t.key, t.name);
  startingAfter = page.hasMore ? page.tools?.at(-1)?.key : undefined;
} while (startingAfter);
```

[↑ Top](#endpoints)

### getMarketplaceIntegrations

`GET` `/{version}/code/marketplace/integrations`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceIntegrations`
**Response**: `CodeMashHub2.GetMarketplaceIntegrationsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceIntegrations({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceIntegrationsResponse
```

[↑ Top](#endpoints)

### getMarketplaceIntegration

`GET` `/{version}/code/marketplace/integrations/{IntegrationViewId}`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceIntegration`
**Response**: `CodeMashHub2.GetMarketplaceIntegrationResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceIntegration({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceIntegrationResponse
```

[↑ Top](#endpoints)

### saveMarketplaceIntegration

`POST` `/{version}/code/marketplace/integrations`

Upsert an item (create or update).

**Request DTO**: `CodeMashHub2.SaveMarketplaceIntegration`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.saveMarketplaceIntegration({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### deleteMarketplaceIntegration

`DELETE` `/{version}/code/marketplace/integrations/{IntegrationViewId}`

Delete an item.

**Request DTO**: `CodeMashHub2.DeleteMarketplaceIntegration`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.deleteMarketplaceIntegration({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### enableMarketplaceIntegration

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/enable`

Enable the resource.

**Request DTO**: `CodeMashHub2.EnableMarketplaceIntegration`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.enableMarketplaceIntegration({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### disableMarketplaceIntegration

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/disable`

Disable the resource.

**Request DTO**: `CodeMashHub2.DisableMarketplaceIntegration`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.disableMarketplaceIntegration({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### getMarketplaceFunctions

`GET` `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceFunctions`
**Response**: `CodeMashHub2.GetMarketplaceFunctionsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceFunctions({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceFunctionsResponse
```

[↑ Top](#endpoints)

### getMarketplaceFunction

`GET` `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceFunction`
**Response**: `CodeMashHub2.GetMarketplaceFunctionResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceFunction({
  IntegrationViewId: 'IntegrationViewId-here',
  FunctionViewId: 'FunctionViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceFunctionResponse
```

[↑ Top](#endpoints)

### saveMarketplaceFunction

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions`

Upsert an item (create or update).

**Request DTO**: `CodeMashHub2.SaveMarketplaceFunction`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.saveMarketplaceFunction({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### deleteMarketplaceFunction

`DELETE` `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}`

Delete an item.

**Request DTO**: `CodeMashHub2.DeleteMarketplaceFunction`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.deleteMarketplaceFunction({
  IntegrationViewId: 'IntegrationViewId-here',
  FunctionViewId: 'FunctionViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### enableMarketplaceFunction

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}/enable`

Enable the resource.

**Request DTO**: `CodeMashHub2.EnableMarketplaceFunction`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.enableMarketplaceFunction({
  IntegrationViewId: 'IntegrationViewId-here',
  FunctionViewId: 'FunctionViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### disableMarketplaceFunction

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}/disable`

Disable the resource.

**Request DTO**: `CodeMashHub2.DisableMarketplaceFunction`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.disableMarketplaceFunction({
  IntegrationViewId: 'IntegrationViewId-here',
  FunctionViewId: 'FunctionViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### getMarketplaceFunctionTokens

`GET` `/{version}/code/marketplace/integrations/{IntegrationViewId}/functions/{FunctionViewId}/tokens`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceFunctionTokens`
**Response**: `CodeMashHub2.GetMarketplaceTokensResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceFunctionTokens({
  IntegrationViewId: 'IntegrationViewId-here',
  FunctionViewId: 'FunctionViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceTokensResponse
```

[↑ Top](#endpoints)

### invokeMarketplaceFunction

`POST` `/{version}/code/marketplace/functions/{FunctionViewId}/invoke`

**Request DTO**: `CodeMashHub2.InvokeMarketplaceFunction`
**Response**: `CodeMashHub2.InvokeMarketplaceFunctionResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.invokeMarketplaceFunction({
  FunctionViewId: 'FunctionViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.InvokeMarketplaceFunctionResponse
```

[↑ Top](#endpoints)

### getMarketplaceListing

`GET` `/{version}/code/marketplace/listings/{ListingViewId}`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceListing`
**Response**: `CodeMashHub2.GetMarketplaceListingResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceListing({
  ListingViewId: 'ListingViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceListingResponse
```

[↑ Top](#endpoints)

### testMarketplaceIntegration

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/test`

Run a connection / delivery test against the integration.

**Request DTO**: `CodeMashHub2.TestMarketplaceIntegration`
**Response**: `CodeMashHub2.TestMarketplaceIntegrationResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.testMarketplaceIntegration({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.TestMarketplaceIntegrationResponse
```

[↑ Top](#endpoints)

### saveCodeWorkflow

`PUT` `/{version}/code/workflows`

Upsert an item (create or update).

**Request DTO**: `CodeMashHub2.SaveCodeWorkflow`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.saveCodeWorkflow({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowResponse
```

[↑ Top](#endpoints)

### saveCodeWorkflowCanvas

`PUT` `/{version}/code/workflows/{Id}/canvas`

Saves where the Visual Builder draws each step (a JSON text). It changes only the layout, never the steps: no draft and no new version.

**Request DTO**: `CodeMashHub2.SaveCodeWorkflowCanvas`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
const result = await norbix.hub.code.saveCodeWorkflowCanvas({
  id: 'wf_…',
  canvas: JSON.stringify({ nodes: { send: { x: 240, y: 120 } } }),
});
```

[↑ Top](#endpoints)

### setCodeWorkflowStartEvent

`PUT` `/{version}/code/workflows/{Id}/start-event`

Beta. Sets the event that starts the workflow and saves it as a **draft** for you to check and publish. Publishing that version writes the trigger of the module for you; that trigger is linked to the workflow (`managedByWorkflowId`) and cannot be changed from the trigger routes (`CM-ERRORS-WORKFLOWS-052`). Disabling, enabling or deleting the workflow does the same to its trigger.

- `source`: `database` · `membership` · `files` · `payments` · `ai`; `event`: for example `database.record.inserted`, `membership.user.registered`, `payments.order.paid`; `schema`: the collection name (database only).
- `condition` (optional) reads `Old`, `New` and `Event`, like a trigger's activation code: `return New.status == "review";`. It is compiled when you save (`CM-ERRORS-WORKFLOWS-051`).
- The same start again saves nothing. A workflow that already has a different start is refused (`CM-ERRORS-WORKFLOWS-054`).
- The start can also be written straight into the definition as `trigger` with `saveCodeWorkflow`.

**Request DTO**: `CodeMashHub2.SetCodeWorkflowStartEvent`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
await norbix.hub.code.setCodeWorkflowStartEvent({
  id: 'wf_…',
  start: {
    source: 'database',
    event: 'database.record.inserted',
    schema: 'moto_listings',
    condition: 'return New.status == "review";',
  },
});
await norbix.hub.code.publishCodeWorkflow({ id: 'wf_…' }); // writes the trigger
```

[↑ Top](#endpoints)

### publishCodeWorkflow

`POST` `/{version}/code/workflows/{Id}/publish`

**Request DTO**: `CodeMashHub2.PublishCodeWorkflow`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.publishCodeWorkflow({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowResponse
```

[↑ Top](#endpoints)

### getCodeWorkflowDraft

`GET` `/{version}/code/workflows/{Id}/draft`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowDraft`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowDraft({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowResponse
```

[↑ Top](#endpoints)

### discardCodeWorkflowDraft

`DELETE` `/{version}/code/workflows/{Id}/draft`

**Request DTO**: `CodeMashHub2.DiscardCodeWorkflowDraft`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.discardCodeWorkflowDraft({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### getCodeWorkflowVersions

`GET` `/{version}/code/workflows/{Id}/versions`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowVersions`
**Response**: `CodeMashHub2.WorkflowVersionsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowVersions({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowVersionsResponse
```

[↑ Top](#endpoints)

### getCodeWorkflowVersionDiff

`GET` `/{version}/code/workflows/{Id}/versions/diff`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowVersionDiff`
**Response**: `CodeMashHub2.WorkflowVersionDiffResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowVersionDiff({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowVersionDiffResponse
```

[↑ Top](#endpoints)

### validateCodeWorkflow

`POST` `/{version}/code/workflows/validate`

**Request DTO**: `CodeMashHub2.ValidateCodeWorkflow`
**Response**: `CodeMashHub2.ValidateCodeWorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.validateCodeWorkflow({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.ValidateCodeWorkflowResponse
```

[↑ Top](#endpoints)

### getCodeWorkflows

`GET` `/{version}/code/workflows`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflows`
**Response**: `CodeMashHub2.WorkflowsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflows({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowsResponse
```

[↑ Top](#endpoints)

### getCodeWorkflow

`GET` `/{version}/code/workflows/{Id}`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflow`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflow({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowResponse
```

[↑ Top](#endpoints)

### deleteCodeWorkflow

`DELETE` `/{version}/code/workflows/{Id}`

Delete an item.

**Request DTO**: `CodeMashHub2.DeleteCodeWorkflow`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.deleteCodeWorkflow({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### enableCodeWorkflow

`PUT` `/{version}/code/workflows/{Id}/enable`

Enable the resource.

**Request DTO**: `CodeMashHub2.EnableCodeWorkflow`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.enableCodeWorkflow({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowResponse
```

[↑ Top](#endpoints)

### disableCodeWorkflow

`PUT` `/{version}/code/workflows/{Id}/disable`

Disable the resource.

**Request DTO**: `CodeMashHub2.DisableCodeWorkflow`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.disableCodeWorkflow({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowResponse
```

[↑ Top](#endpoints)

### getCodeWorkflowSchema

`GET` `/{version}/code/workflows/schema`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowSchema`
**Response**: `CodeMashHub2.WorkflowSchemaResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowSchema({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowSchemaResponse
```

[↑ Top](#endpoints)

### enableCodeWorkflows

`PUT` `/{version}/code/workflows/enable`

Enable the resource.

**Request DTO**: `CodeMashHub2.EnableCodeWorkflows`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.enableCodeWorkflows({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### disableCodeWorkflows

`PUT` `/{version}/code/workflows/disable`

Refused since 2026-11-17: workflows are part of every project and cannot be switched off — the call answers
`CM-ERRORS-WORKFLOWS-045` and changes nothing. The method stays so existing code still compiles. To stop
one workflow, use [`disableCodeWorkflow`](#disablecodeworkflow); [`enableCodeWorkflows`](#enablecodeworkflows)
still switches workflows back on for a project that was switched off before.

**Request DTO**: `CodeMashHub2.DisableCodeWorkflows`
**Response**: `CodeMashHub2.EmptyResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.disableCodeWorkflows({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyResponse
```

[↑ Top](#endpoints)

### installMarketplaceWorkflow

`POST` `/{version}/code/marketplace/listings/{ListingViewId}/install-workflow`

Beta: fill a workflow listing's references and save the result as a new workflow's draft. Nothing runs and nothing is published. A value for every reference the listing declares goes in `references`, by key: a missing or undeclared key is `CM-ERRORS-MARKETPLACE-036`, one error per key; a connector listing is `CM-ERRORS-MARKETPLACE-035`. The env is the client's (`norbix-env`).

**Request DTO**: `CodeMashHub2.InstallMarketplaceWorkflow`
**Response**: `CodeMashHub2.WorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

// Connector (the default) or Workflow; `workflow.references` names what to fill.
const { list } = await norbix.hub.code.getMarketplaceListings({ kind: 'Workflow' });

const result = await norbix.hub.code.installMarketplaceWorkflow({
  listingViewId: 'ml_workflow_order_thanks_v1',
  references: {
    orders: 'orders',
    thanks: 'tpl_6kbXOl8AX1HdVMyFwURznj',
    emailIntegration: 'int_6Qp1dW2kRm8NsT4vYc0Hb',
  },
});
// → typed as CodeMashHub2.WorkflowResponse
```

[↑ Top](#endpoints)

### invokeCodeWorkflow

`POST` `/{version}/code/workflows/{Id}/invoke`

**Request DTO**: `CodeMashHub2.InvokeCodeWorkflow`
**Response**: `CodeMashHub2.InvokeCodeWorkflowResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.invokeCodeWorkflow({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.InvokeCodeWorkflowResponse
```

[↑ Top](#endpoints)

### getMarketplaceIntegrationAccess

`GET` `/{version}/code/marketplace/integrations/{IntegrationViewId}/access`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceIntegrationAccess`
**Response**: `CodeMashHub2.GetMarketplaceIntegrationAccessResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceIntegrationAccess({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceIntegrationAccessResponse
```

[↑ Top](#endpoints)

### setMarketplaceIntegrationRoleAccess

`PUT` `/{version}/code/marketplace/integrations/{IntegrationViewId}/access/roles`

**Request DTO**: `CodeMashHub2.SetMarketplaceIntegrationRoleAccess`
**Response**: `CodeMashHub2.IdResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.setMarketplaceIntegrationRoleAccess({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.IdResponse
```

[↑ Top](#endpoints)

### saveMarketplaceIntegrationCustomAccess

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/access/roles/custom`

Upsert an item (create or update).

**Request DTO**: `CodeMashHub2.SaveMarketplaceIntegrationCustomAccess`
**Response**: `CodeMashHub2.SaveMarketplaceIntegrationCustomAccessResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.saveMarketplaceIntegrationCustomAccess({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.SaveMarketplaceIntegrationCustomAccessResponse
```

[↑ Top](#endpoints)

### getMarketplaceIntegrationTools

`GET` `/{version}/code/marketplace/integrations/{IntegrationViewId}/tools`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceIntegrationTools`
**Response**: `CodeMashHub2.GetMarketplaceIntegrationToolsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceIntegrationTools({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceIntegrationToolsResponse
```

[↑ Top](#endpoints)

### startMarketplaceIntegrationSignIn

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/oauth/start`

**Request DTO**: `CodeMashHub2.StartMarketplaceIntegrationSignIn`
**Response**: `CodeMashHub2.StartMarketplaceIntegrationSignInResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.startMarketplaceIntegrationSignIn({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.StartMarketplaceIntegrationSignInResponse
```

[↑ Top](#endpoints)

### signOutMarketplaceIntegration

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/oauth/sign-out`

**Request DTO**: `CodeMashHub2.SignOutMarketplaceIntegration`
**Response**: `CodeMashHub2.SignOutMarketplaceIntegrationResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.signOutMarketplaceIntegration({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.SignOutMarketplaceIntegrationResponse
```

[↑ Top](#endpoints)

### replaceMarketplaceIntegrationSecrets

`PUT` `/{version}/code/marketplace/integrations/{IntegrationViewId}/secrets`

Replace an existing item wholesale.

**Request DTO**: `CodeMashHub2.ReplaceMarketplaceIntegrationSecretsRequest`
**Response**: `CodeMashHub2.EmptyMarketplaceSecretsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.replaceMarketplaceIntegrationSecrets({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.EmptyMarketplaceSecretsResponse
```

[↑ Top](#endpoints)

### revealMarketplaceIntegrationSecrets

`POST` `/{version}/code/marketplace/integrations/{IntegrationViewId}/secrets/reveal`

Reveal the masked value.

**Request DTO**: `CodeMashHub2.RevealMarketplaceIntegrationSecretsRequest`
**Response**: `CodeMashHub2.RevealMarketplaceIntegrationSecretsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.revealMarketplaceIntegrationSecrets({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.RevealMarketplaceIntegrationSecretsResponse
```

[↑ Top](#endpoints)

### setMarketplaceIntegrationTokenMappings

`PUT` `/{version}/code/marketplace/integrations/{IntegrationViewId}/token-mappings`

**Request DTO**: `CodeMashHub2.SetMarketplaceIntegrationTokenMappingsRequest`
**Response**: `CodeMashHub2.SetMarketplaceIntegrationTokenMappingsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.setMarketplaceIntegrationTokenMappings({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.SetMarketplaceIntegrationTokenMappingsResponse
```

[↑ Top](#endpoints)

### getMarketplaceFunctionCatalog

`GET` `/{version}/code/marketplace/integrations/{IntegrationViewId}/catalog`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceFunctionCatalog`
**Response**: `CodeMashHub2.GetMarketplaceFunctionCatalogResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceFunctionCatalog({
  IntegrationViewId: 'IntegrationViewId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceFunctionCatalogResponse
```

[↑ Top](#endpoints)

### getMarketplaceFunctionRuns

`GET` `/{version}/code/marketplace/functions/runs`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetMarketplaceFunctionRuns`
**Response**: `CodeMashHub2.GetMarketplaceFunctionRunsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getMarketplaceFunctionRuns({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetMarketplaceFunctionRunsResponse
```

[↑ Top](#endpoints)

### getMarketplaceCategories

`GET` `/{version}/code/marketplace/categories`

The capability categories of the Code Marketplace (`email`, `crm`, `database`, …) with the number of listings in each, over what this host shows (Norbix, MCP and Composio listings). `totalListings` is the catalog size.

**Request DTO**: `CodeMashHub2.GetMarketplaceCategories`
**Response**: `CodeMashHub2.GetMarketplaceCategoriesResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const { totalListings, categories = [] } = await norbix.hub.code.getMarketplaceCategories();
// → typed as CodeMashHub2.GetMarketplaceCategoriesResponse
```

[↑ Top](#endpoints)

### discoverMarketplace

`GET` `/{version}/code/marketplace/discover`

The listings of one category or one vendor (exactly one of `category` / `vendor`), in three groups: `ready` (a function can run now), `onConnection` (connected, a function still has to be added) and `notConnected` (enable it first). Each group is capped; `hasMore` with `startingAfter` reads the next page. Discovery never calls Composio — it reads what is stored.

**Request DTO**: `CodeMashHub2.DiscoverMarketplace`
**Response**: `CodeMashHub2.DiscoverMarketplaceResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const page = await norbix.hub.code.discoverMarketplace({ category: 'email', pageSize: 20 });
// → typed as CodeMashHub2.DiscoverMarketplaceResponse
if (page.hasMore) {
  await norbix.hub.code.discoverMarketplace({
    category: 'email',
    pageSize: 20,
    startingAfter: page.startingAfter,
  });
}
```

[↑ Top](#endpoints)

### getCodeFunctions

`GET` `/{version}/code/functions`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeFunctions`
**Response**: `CodeMashHub2.GetCodeFunctionsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeFunctions({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetCodeFunctionsResponse
```

[↑ Top](#endpoints)

### getCodeFunctionEventSample

`GET` `/{version}/code/functions/event-sample`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeFunctionEventSample`
**Response**: `CodeMashHub2.GetCodeFunctionEventSampleResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeFunctionEventSample({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetCodeFunctionEventSampleResponse
```

[↑ Top](#endpoints)

### getCodeFunctionQualifiers

`GET` `/{version}/code/functions/qualifiers`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeFunctionQualifiers`
**Response**: `CodeMashHub2.GetCodeFunctionQualifiersResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeFunctionQualifiers({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetCodeFunctionQualifiersResponse
```

[↑ Top](#endpoints)

### getCodeFunctionRuns

`GET` `/{version}/code/functions/runs`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeFunctionRuns`
**Response**: `CodeMashHub2.GetCodeFunctionRunsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeFunctionRuns({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.GetCodeFunctionRunsResponse
```

[↑ Top](#endpoints)

### invokeCodeFunction

`POST` `/{version}/code/functions/invoke`

**Request DTO**: `CodeMashHub2.InvokeCodeFunction`
**Response**: `CodeMashHub2.InvokeCodeFunctionResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.invokeCodeFunction({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.InvokeCodeFunctionResponse
```

[↑ Top](#endpoints)

### getCodeWorkflowWaitingRuns

`GET` `/{version}/code/workflows/runs`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowWaitingRuns`
**Response**: `CodeMashHub2.WorkflowRunsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowWaitingRuns({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunsResponse
```

[↑ Top](#endpoints)

### resumeCodeWorkflowRun

`POST` `/{version}/code/workflows/runs/{RunId}/resume`

**Request DTO**: `CodeMashHub2.ResumeCodeWorkflowRun`
**Response**: `CodeMashHub2.WorkflowRunResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.resumeCodeWorkflowRun({
  RunId: 'RunId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunResponse
```

[↑ Top](#endpoints)

### openCodeWorkflowResumeLink

`GET` `/{version}/code/workflows/resume/{Token}`

**Request DTO**: `CodeMashHub2.OpenCodeWorkflowResumeLink`
**Response**: `CodeMashHub2.CodeWorkflowResumeLinkResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.openCodeWorkflowResumeLink({
  Token: 'Token-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.CodeWorkflowResumeLinkResponse
```

[↑ Top](#endpoints)

### useCodeWorkflowResumeLink

`POST` `/{version}/code/workflows/resume/{Token}`

**Request DTO**: `CodeMashHub2.UseCodeWorkflowResumeLink`
**Response**: `CodeMashHub2.WorkflowRunResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.useCodeWorkflowResumeLink({
  Token: 'Token-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunResponse
```

[↑ Top](#endpoints)

### getCodeWorkflowRuns

`GET` `/{version}/code/workflows/{Id}/runs`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowRuns`
**Response**: `CodeMashHub2.WorkflowRunsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowRuns({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunsResponse
```

[↑ Top](#endpoints)

### getCodeWorkflowRun

`GET` `/{version}/code/workflows/runs/{RunId}`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowRun`
**Response**: `CodeMashHub2.WorkflowRunResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowRun({
  RunId: 'RunId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunResponse
```

[↑ Top](#endpoints)

### testCodeWorkflow

`POST` `/{version}/code/workflows/{Id}/test`

Beta. Starts a run of the workflow with a test event, as the event would start it: a database record (`source: 'database'`, `collection`, `recordId`; `edits` laid over it for an update), a Membership user (`source: 'membership'`, `userId`) or a manual start (`source: 'manual'`, `payload` checked against the inputs). It runs the draft when there is one, else the latest published version (`runVersion` picks another). **The run is real**: its steps send, write and call like any run. Answers like `invokeCodeWorkflow` (`runId`, `status`).

**Request DTO**: `CodeMashHub2.TestCodeWorkflow`
**Response**: `CodeMashHub2.InvokeCodeWorkflowResponse`

```ts
const started = await norbix.hub.code.testCodeWorkflow({
  id: 'wf_…',
  source: 'database',
  event: 'database.record.updated',
  collection: 'moto_listings',
  recordId: 'rec_…',
  edits: { status: 'review' },
});
const run = await norbix.hub.code.workflows.waitForRun(started.runId!);
```

[↑ Top](#endpoints)

### getCodeWorkflowRunLogs

`GET` `/{version}/code/workflows/runs/{RunId}/logs`

Fetch a single item by ID.

**Request DTO**: `CodeMashHub2.GetCodeWorkflowRunLogs`
**Response**: `CodeMashHub2.WorkflowRunLogsResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.getCodeWorkflowRunLogs({
  RunId: 'RunId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunLogsResponse
```

[↑ Top](#endpoints)

### resumeCodeWorkflowRunByKey

`POST` `/{version}/code/workflows/{Id}/resume`

**Request DTO**: `CodeMashHub2.ResumeCodeWorkflowRunByKey`
**Response**: `CodeMashHub2.WorkflowRunResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.resumeCodeWorkflowRunByKey({
  Id: 'Id-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunResponse
```

[↑ Top](#endpoints)

### retryCodeWorkflowRunStep

`POST` `/{version}/code/workflows/runs/{RunId}/retry`

**Request DTO**: `CodeMashHub2.RetryCodeWorkflowRunStep`
**Response**: `CodeMashHub2.WorkflowRunResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.retryCodeWorkflowRunStep({
  RunId: 'RunId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunResponse
```

[↑ Top](#endpoints)

### cancelCodeWorkflowRun

`POST` `/{version}/code/workflows/runs/{RunId}/cancel`

**Request DTO**: `CodeMashHub2.CancelCodeWorkflowRun`
**Response**: `CodeMashHub2.WorkflowRunResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.hub.code.cancelCodeWorkflowRun({
  RunId: 'RunId-here',
  // Other fields: see CodeMash type for the full request shape.
});
// → typed as CodeMashHub2.WorkflowRunResponse
```

[↑ Top](#endpoints)

<!-- @hand-written:begin -->

## Cloud functions

`hub.code.getCodeFunctions`, `getCodeFunctionQualifiers`, `invokeCodeFunction`, `getCodeFunctionEventSample` and `getCodeFunctionRuns` above are the Hub side: the functions a Code integration may call, their aliases and versions, a call by hand, a sample envelope and the last runs of a trigger or task.

The function side — parsing the envelope your function receives, the typed views on `data`, and a `Norbix` client for the run-as user — is `parseFunctionEvent` from the package root:

```ts
import { parseFunctionEvent } from '@norbix.ai/ts';

export const handler = async (raw: unknown) => {
  const event = parseFunctionEvent(raw);
  const { old, new: next } = event.asDatabaseRecordChange<{ status: string }>();
  const norbix = event.createClient(); // bearer = context.runAs.accessToken, baseUrl = context.hubUrl / apiUrl
  // …
};
```

→ [`docs/code-functions.md`](../code-functions.md)

## Composio listings and discovery

Every [Composio](https://composio.dev) toolkit is a Code Marketplace listing (`source: 'Composio'`, `sourceRef: { toolkit, version, toolsCount }`, transport `Composio`), every Composio tool a function you can add. Composio runs with **your own** Composio key, stored once as a Code integration with provider `Composio`.

- Browse: `getMarketplaceListings({ sources: ['Composio'] })` filters by source (`Norbix`, `Mcp`, `Composio`).
- Find a tool for a job: `getMarketplaceCategories()`, then `discoverMarketplace({ category })` or `({ vendor })`.
- Enable a Composio listing with a new key: `saveMarketplaceIntegration({ integration, composioApiKey, composioIntegrationName })`. The key is write-only: it is never read back. Or pick an existing Composio Code integration.
- Add a function: `getMarketplaceFunctionCatalog({ integrationViewId, pageSize, startingAfter, prefix })` pages through the tools (`hasMore`); the connection carries `composioToolkitVersion`, the version the functions are pinned to.

```ts
import type { CodeMashHub2 } from '@norbix.ai/ts/types/hub';

const { categories = [] } = await norbix.hub.code.getMarketplaceCategories();
const found = await norbix.hub.code.discoverMarketplace({ category: 'email' });
const composio = await norbix.hub.code.getMarketplaceListings({
  sources: ['Composio' as CodeMashHub2.MarketplaceListingSource],
});

const { id } = await norbix.hub.code.saveMarketplaceIntegration({
  integration: { listingViewId: 'ml_composio_gmail_v1' } as CodeMashHub2.MarketplaceIntegrationDto,
  composioApiKey: process.env.COMPOSIO_API_KEY, // never hard-code the key
  composioIntegrationName: 'Composio',
});
const { hasMore } = await norbix.hub.code.getMarketplaceFunctionCatalog({
  integrationViewId: id,
  pageSize: 25,
  prefix: 'GMAIL_',
});
```

## Marketplace function runs

Each call of a marketplace function becomes one run row: an invoke (user, API key, AI), a trigger run or a scheduler fire. `getMarketplaceFunctionRuns` lists them — pass exactly one of `functionId` (every source, newest first, up to 50), `triggerId` or `taskId`. A row carries `status` (`ok` / `failed` / `skipped`, empty on rows written before the field existed), `durationMs`, `source`, `event`, `correlationId` and `hasDetails`.

The input, steps and response of a run are written to the project log, under the row's `correlationId`, only while the environment's Norbix Logging is on — then the row says `hasDetails: true`. Read them with `getMarketplaceFunctionRunDetails` (hand-written helper over `hub.logs.getLogsByCorrelationId`, `GET /{version}/logs/audit?targetCorrelationId=…`):

```ts
const { runs = [] } = await norbix.hub.code.getMarketplaceFunctionRuns({
  functionId: 'func_…',
  limit: 10,
});
for (const run of runs) {
  if (!run.hasDetails || !run.correlationId) continue; // logs were off for this run
  const { items = [] } = await norbix.hub.code.getMarketplaceFunctionRunDetails(run.correlationId);
  // items: marketplace:run:started (meta.input) → marketplace:run:step … → completed | failed | skipped
}
```

### Workflows (beta): wait for a run, read a step's output

Workflows are in beta; bugs may occur. `invokeCodeWorkflow` waits at most `waitSeconds` (0–30) and answers `202` with the `runId` when the run is still `running` or `waiting`. `workflows.waitForRun` (hand-written) then reads `GET /{version}/code/workflows/runs/{runId}` every `pollMs` (default 1 000) until the run is `succeeded`, `failed`, `cancelled` or `waiting`, and throws `NorbixTimeoutError` (`raw` = the last run) after `timeoutMs` (default 60 000). The run it returns has `stepOutput<T>(stepId)`: the output of the latest succeeded execution of that step (highest pass, then highest attempt), `undefined` when none.

```ts
const started = await norbix.hub.code.invokeCodeWorkflow({
  id: 'wf_…',
  payload: { orderId: 'o-1' },
  waitSeconds: 0,
});
const run = await norbix.hub.code.workflows.waitForRun(started.runId!, {
  timeoutMs: 120_000,
  pollMs: 2_000,
});
if (run.status === 'succeeded') {
  const total = run.stepOutput<{ sum: number }>('total');
}
```

`stepOutput(run, stepId)` is also exported for a run read with `getCodeWorkflowRun`.

**Group approval.** A `wait` step with `require` (`"all"` or a number) asks several people, and each one answers once with `resumeCodeWorkflowRun` (or `resumeCodeWorkflowRunByKey`, or the Api host's `api.code.resumeCodeWorkflowRun` for an app user). The call records the caller's answer and returns the run **still `waiting`** until enough people have answered, so do not read `waiting` after a resume as a failure. Read `run.waitingOn[]`: `require` is how many approvals are needed, `answers` (`{ userId, decision, at }`) who has answered, and `assignees` everyone asked. The same person answering twice is `CM-ERRORS-WORKFLOWS-016`.

```ts
const { run } = await norbix.hub.code.resumeCodeWorkflowRun({
  runId: 'wfr_…',
  stepId: 'approve',
  decision: 'approved',
});
const wait = run?.waitingOn.find((w) => w.stepId === 'approve');
if (run?.status === 'waiting' && wait?.require) {
  const approvals = (wait.answers ?? []).filter((a) => a.decision === 'approved').length;
  console.log(`${approvals} of ${wait.require} approvals`);
}
```

<!-- @hand-written:end -->
