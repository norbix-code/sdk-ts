<!-- BEGIN: HERO -->
<p align="center">
  <a href="https://norbix.ai">
    <img src="https://norbix.ai/brand/wordmark.svg" alt="Norbix" height="64" />
  </a>
</p>

<div align="center">
  <h1>Norbix TypeScript SDK</h1>
  <p><strong>The MCP-native Backend-as-a-Service for the agentic era.</strong></p>

  <p>
    <a href="https://github.com/norbix-code/sdk-ts/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-blue.svg" /></a>
    <a href="https://github.com/norbix-code/sdk-ts/actions"><img alt="CI" src="https://github.com/norbix-code/sdk-ts/actions/workflows/ci.yml/badge.svg" /></a>
    <a href="https://www.npmjs.com/package/@norbix.ai/ts"><img alt="@norbix.ai/ts" src="https://img.shields.io/npm/v/@norbix.ai/ts.svg?label=@norbix.ai/ts&logo=npm" /></a>
    <a href="https://nodejs.org"><img alt="node" src="https://img.shields.io/badge/node-%3E=18-success?logo=node.js" /></a>
  </p>

  <p>
    <a href="#getting-started"><strong>Quickstart</strong></a>
    &nbsp;·&nbsp;
    <a href="https://norbix.ai">Website</a>
    &nbsp;·&nbsp;
    <a href="https://docs.norbix.ai">Docs</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/norbix-code/examples">Examples</a>
    &nbsp;·&nbsp;
    <a href="https://norbix.ai/blog">Blog</a>
    &nbsp;·&nbsp;
    <a href="https://x.com/norbix">X</a>
    &nbsp;·&nbsp;
    <a href="https://www.youtube.com/@norbix">YouTube</a>
    &nbsp;·&nbsp;
    <a href="https://norbix.ai/discord">Discord</a>
  </p>

  <p>
    <a href="https://www.youtube.com/watch?v=NORBIX_TS_DEMO_ID">
      <img src="https://norbix.ai/og/sdk-ts-video.png" alt="Watch the 90-second TypeScript SDK demo on YouTube" width="720" />
    </a>
  </p>
  <p><em>↑ 90-second demo — <a href="https://www.youtube.com/watch?v=NORBIX_TS_DEMO_ID">watch on YouTube</a></em></p>

  <hr />
</div>
<!-- END: HERO -->

<!-- BEGIN: WHAT_IS_NORBIX -->

## What is Norbix?

Norbix is a **Backend-as-a-Service** built for the agentic era. One platform exposes everything an app needs — auth, database, file storage, email, push, payments, code functions, logging — as both a typed SDK _and_ an MCP server, so a developer and their agent can call the same backend the same way.

It runs two ways: as a fully **managed cloud** at [`cloud.norbix.ai`](https://cloud.norbix.ai) (zero DevOps), or as **enterprise** in your VPC. Same modules, same APIs, same SDKs — pick the runway, not the runtime.

This repo is the **TypeScript SDK** — one package on npm (`@norbix.ai/ts`) that exposes both the runtime **API** and the configuration **Hub** as separate import paths so you only ship the surface you actually use. Plus a third surface, the [Norbix MCP server](#norbix-mcp--same-modules-agent-native), that exposes the same modules to your IDE. Works in Node 18+ and modern browsers.

<!-- END: WHAT_IS_NORBIX -->

<!-- BEGIN: API_VS_HUB -->

## Two surfaces in one package — API or Hub?

Norbix has two surfaces, and each is its own import path. The npm package is one (`@norbix.ai/ts`), but tree-shaking is per-subpath — pick the one that matches what your code is doing. Most apps need only the API in production code; the Hub is for admin tooling, internal dashboards, and infrastructure-as-code.

|                      | **`@norbix.ai/ts/api`**                                                                                           | **`@norbix.ai/ts/hub`**                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Surface**          | Runtime — what your app does at request time                                                                      | Control plane — how Norbix is configured                                                                   |
| **Scope**            | Project-scoped data                                                                                               | Project & account configuration                                                                            |
| **Default base URL** | `https://api.norbix.ai`                                                                                           | `https://hub.norbix.ai`                                                                                    |
| **Typical caller**   | Your app's backend, your mobile app, your AI agent                                                                | Your admin UI, your CLI, your IaC scripts                                                                  |
| **Examples**         | Sign in users · query collections · send transactional email · charge a card · invoke a function · run an AI chat | Define schemas · configure an SMTP provider · invite a teammate · open a billing portal · set up a webhook |

```sh
# One install — pick the import path you need
npm install @norbix.ai/ts
```

```ts
// App / runtime code
import { Norbix } from '@norbix.ai/ts';

// Both surfaces are reachable from one client:
norbix.api.database.find({ collectionName: 'orders' });
norbix.hub.database.getAllDatabaseSchemas();
```

Both surfaces share the same authentication model, the same error model, and the same configuration shape. Want a third option that's not a package at all? See [Norbix MCP](#norbix-mcp--same-modules-agent-native) — same modules, exposed to your IDE.

<!-- END: API_VS_HUB -->

<!-- BEGIN: GETTING_STARTED -->

## Getting started

The Getting Started examples below use the **API** surface because that's what most apps need first. The Hub follows the same shape — see [Hub example](#hub-example) below.

### Install

```sh
npm install @norbix.ai/ts
```

### Three real things in 30 lines

The examples below assume an API key from the [Norbix Cloud Dashboard](https://cloud.norbix.ai) and a project ID. The same code works against enterprise deployments — only the base URL changes (see [Authentication & configuration](#authentication--configuration)).

#### 1. Register a user

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix({
  apiKey: process.env.NORBIX_API_KEY,
  projectId: 'proj_123',
});

const user = await norbix.api.membership.saveEmailUser({
  email: 'ada@example.com',
  password: 'correct-horse-battery-staple',
  firstName: 'Ada',
  lastName: 'Lovelace',
  marketingOptIn: true, // the person ticked "send me news and offers"
});

console.log(user.id);
```

`marketingOptIn` (also on `saveUserNameUser`, `savePhoneUser` and `finishInvitation`): the person agreed to news and offers. Leave it out and the person starts with marketing off. E-mails about the account itself are always sent.

#### 2. Insert a record

```ts
const order = await norbix.api.database.insertOne({
  collectionName: 'orders',
  document: {
    userId: user.id,
    amount: 4900,
    currency: 'EUR',
    status: 'pending',
    items: [
      { sku: 'NBX-T-SHIRT', qty: 1, price: 2900 },
      { sku: 'NBX-MUG', qty: 1, price: 2000 },
    ],
    createdAt: new Date().toISOString(),
  },
});

console.log(order.id);
```

That's the loop — auth and data — using two real modules behind one client. The same modules are exposed as MCP tools, so any MCP-native agent can drive the same flow. Email/push/payments and other configurable surfaces live on the **Hub** — see [Hub example](#hub-example).

> **Want it in your language?** See the [Norbix SDKs](#norbix-sdks) family below — every SDK exposes the same module names and method shapes.

<!-- END: GETTING_STARTED -->

<!-- BEGIN: AUTH_AND_CONFIG -->

## Authentication & configuration

Both surfaces share the same configuration shape. The only difference is the **default base URL**: the API surface points at `https://api.norbix.ai`, the Hub surface points at `https://hub.norbix.ai`.

### Auth modes

The SDK has two token modes, sent as `Authorization: Bearer <token>`, and [cookie sessions](#cookie-sessions), which send no token. If both tokens are configured, the JWT wins. With neither configured, the SDK throws `NORBIX_NOT_AUTHENTICATED` on the first call.

| Mode           | When to use                                    | How                                                                           |
| -------------- | ---------------------------------------------- | ----------------------------------------------------------------------------- |
| **API key**    | Server-to-server, scripts, scheduled jobs, IaC | `apiKey: '...'` or `NORBIX_API_KEY` env                                       |
| **JWT bearer** | Logged-in user session                         | `bearerToken: '...'`, `NORBIX_BEARER_TOKEN` env, or `await norbix.login(...)` |

```ts
// Service mode — long-lived API key
const norbix = new Norbix({ apiKey: '<api_key>', projectId: 'proj_123' });

// User mode — exchange credentials for a JWT
const norbix = new Norbix({ projectId: 'proj_123' });
const { userId } = await norbix.login({ userName: 'alice@team.io', password: 'secret' }); // usr_…
```

**After a sign-out the API key is not used.** A server app often has `NORBIX_API_KEY` in its environment and also builds a client for a person (`bearerToken`, or `login`). When that person's token is cleared with `norbix.logout()` or `norbix.setBearerToken(undefined)`, the client drops its API key too. Calls that need a sign-in then throw `NORBIX_NOT_AUTHENTICATED` and send nothing, `isAuthenticated()` is `false`, and open routes go out with no `Authorization` header. So a signed-out person can never read data with the server's key. To use a key again, call `norbix.setApiKey(key)`; to sign in again, call `login` or `setBearerToken(token)`. A client that never held a token is not changed: `logout()` on a key-only client keeps the key.

#### Sessions

A project user's sign-in lives a **sliding 12 hours**, or a **sliding 30 days** with `rememberMe: true`, and never more than **90 days** from the sign-in. "Sliding" means each use moves the end, so an idle sign-in ends 6–12 hours (or 15–30 days) after its last call. A social sign-in counts as remembered.

- **`rememberMe`.** `norbix.login`, `api.auth.signIn` and `api.auth.browserSignIn` take `rememberMe` (default `false`) and send it.
- **Sign-in code (a code by e-mail after the password).** A project can ask every password sign-in for a 6-digit code sent to the login's e-mail address (project setting `RequireSignInEmailCode`, `norbix.hub.membership.updateAuthorizationSettings({ setting: 'RequireSignInEmailCode', requireSignInEmailCode: true })`). There are no extra routes. The first `norbix.login`, `api.auth.signIn` or `api.auth.browserSignIn` call (right password, no code) fails with `NorbixSignInCodeError`, `kind: 'codeNeeded'`: nobody is signed in, a code is in the mailbox, and `sentTo` is the masked address to show. Send the same user name and password again with `signInCode`. The same call without a code sends a new one (nothing new is sent within 30 seconds). A login with no e-mail address is not asked. Keep the password in memory only while the code screen is open.

  ```ts
  import { isSignInCodeError } from '@norbix.ai/ts';

  try {
    await norbix.login({ userName, password });
  } catch (error) {
    if (!isSignInCodeError(error)) throw error;
    // error.kind: 'codeNeeded' | 'wrongCode' | 'locked' | 'tooManyCodes' | 'cannotSend'
    if (error.kind === 'codeNeeded') showCodeScreen(error.sentTo); // "to•••@example.com"
  }
  // later, with the code the user typed:
  await norbix.login({ userName, password, signInCode: '123456' });
  ```

  | `kind`         | gateway code (HTTP 401)          | what to do                                                                          |
  | -------------- | -------------------------------- | ----------------------------------------------------------------------------------- |
  | `codeNeeded`   | `CM-ERRORS-MEMBERSHIP-USERS-055` | ask for the code; `method` is `EmailCode`, `sentTo` the masked address              |
  | `wrongCode`    | `…-056`                          | wrong, used or older than 10 minutes: let the user type again or ask for a new code |
  | `locked`       | `…-057`                          | five wrong codes: code sign-in is locked for 30 minutes                             |
  | `tooManyCodes` | `…-058`                          | five codes sent within 30 minutes: wait before asking for another                   |
  | `cannotSend`   | `…-059`                          | the project cannot send the e-mail right now                                        |

- **The token is renewed for you.** When less than half of a token's time is left, an answer carries a fresh token in the `norbix-session-token` header. If the request carried the client's stored bearer token (from `bearerToken`, `login` or `setBearerToken`), the SDK uses the new token from then on and calls `onSessionToken`, so you can save it. The old token keeps working until it expires. An API key, a per-call `bearerToken` and a cookie session are never swapped; `with()` does not copy the callback.

```ts
const norbix = new Norbix({
  projectId: 'proj_123',
  bearerToken: savedToken,
  onSessionToken: (token) => localStorage.setItem('norbix-token', token),
});
```

A cookie session is renewed by the server alone; the SDK does nothing.

#### Cookie sessions

For an app whose own backend or browser holds a Norbix session instead of a JWT. Set `auth`; it cannot be combined with `apiKey` or `bearerToken`, and `NORBIX_API_KEY` / `NORBIX_BEARER_TOKEN` are ignored.

```ts
// Node: one client per user or per request, never shared
const anon = new Norbix({ projectId, env: 'TEST', auth: { type: 'none' } });
const { sessionId, userId } = await anon.api.auth.signIn({ userName, password });

const user = new Norbix({ projectId, env: 'TEST', auth: { type: 'session', sessionId } });
await user.api.membership.getUser({ id: userId });
await user.api.auth.signOut(); // ends the session on the server

// Browser, same-site hosts only: the browser keeps the cookie
const browser = new Norbix({ projectId, auth: { type: 'browserSession' } });
const { userId } = await browser.api.auth.browserSignIn({ userName, password });
await browser.api.auth.signOut();
```

| `auth.type`      | Where   | What is sent                                        |
| ---------------- | ------- | --------------------------------------------------- |
| `none`           | Node    | nothing: anonymous calls and `signIn`               |
| `session`        | Node    | `Cookie: ss-id=<sessionId>`                         |
| `browserSession` | Browser | the browser's own cookie (`credentials: 'include'`) |

In all three no `Authorization` header leaves the client, redirects are not followed (`NORBIX_UNEXPECTED_REDIRECT`), `retry.maxRetries` defaults to 0, and neither `refreshBearerToken` nor `onSessionToken` is called.

- **`browserSignIn` keeps the session out of JavaScript.** It answers `{ userId, displayName, credentialVersion }` and needs no session id in the answer, so your backend can hold the id in an `HttpOnly` cookie and return only public user data. Point `baseUrl.api` at that backend.
- **Social sign-in can end in the same session.** `api.auth.exchangeSocialCodeForSession` (server) and `exchangeSocialCodeForBrowserSession` (browser) trade the social one-time code for this cookie session instead of a JWT; see [docs/api/auth.md](docs/api/auth.md#social-sign-in-with-a-cookie-session).
- **No JWT is issued.** `signIn` and `browserSignIn` ask the gateway for none. `signIn` answers `{ sessionId, userId, credentialVersion }` and sends no cookie from a Node client: a sign-in that arrives with a session cookie deletes that session. `norbix.login()` is refused on these clients.
- **`passwordChangeRequired: true` means: ask for a new password.** When the typed password breaks the project's current password rules (the rules got stricter after the password was set), `signIn` and `browserSignIn` still succeed and their answer has `passwordChangeRequired: true`. The user is signed in: send them to your change-password screen. When the password passes the rules the key is absent. `norbix.login()` passes the raw answer on: there the same signal is `meta.passwordChangeRequired === 'true'`.
- **`signOut` is remote, `logout()` is local.** `api.auth.signOut()` ends the session on the server, and a session that has already ended counts as success. `norbix.logout()` only clears a local JWT and sends nothing. A JWT from the same sign-in is **not** revoked by `signOut`; it lives until it expires or the password changes.
- **A 401 is `NorbixSessionExpiredError`** (a `NorbixAuthError`). `reason` is `'credentialsChanged'` after a password change or reset (`CM-ERRORS-MEMBERSHIP-USERS-050`), otherwise `'expired'`. Another device may need up to 60 seconds to see a password change.
- **Streams are not covered.** `sse()`, `inbox()` and `aiChat()` authenticate with a token, which these clients do not have.
- `onRequest` sees the `Cookie` header in `session` mode, so do not log headers.

**Social sign-in.** Google, Apple, Microsoft, GitHub, Facebook, X and Okta, for project users. The project's enabled providers are in the public config (`auth.socialSignIn`: `provider`, `displayName`, `startPath`, `startUrl`, and `callbackUrl` = the redirect URI to register at the provider). The browser goes to `api.auth.redirectToSocialSignIn(provider, { returnUrl })` (PKCE by default: the verifier stays in `sessionStorage`, only its challenge travels), and your return page calls `api.auth.completeSocialSignIn()`, which trades the one-time code and the verifier for a JWT (`{ bearerToken, userId, displayName, expiresAt, credentialVersion }`; it lives like a remembered sign-in, see [Sessions](#sessions); no refresh token). The start can also be a plain `<a href="{startUrl}&returnUrl=…">` link; only the return page needs code. React Native / Expo, the native way: sign in with the provider's own library (`expo-apple-authentication`, `@react-native-google-signin/google-signin`, `react-native-fbsdk-next`) and send the token with `api.auth.signInWithIdToken(provider, { idToken, rawNonce })` (`createNonce()` makes the nonce). The browser way: `const { url, codeVerifier } = await api.auth.beginSocialSignIn(provider, { returnUrl: 'com.example.app://auth/callback' })` (an address saved in Membership → App return addresses), open `url` with `expo-web-browser` `openAuthSessionAsync(url, returnUrl)`, then `api.auth.completeSocialSignInFromUrl(session.url, { codeVerifier })`. Both need a `crypto.getRandomValues` polyfill and have not been run on a device yet. A signed-in user links another provider with `api.membership.redirectToLinkIdentity` and `completeLinkIdentity` (or `startLinkIdentity` / `finishLinkIdentity` with `codeChallenge` / `codeVerifier` from `createPkcePair()`). A PKCE mismatch is `CM-ERRORS-MEMBERSHIP-058`, a bad challenge `-059`. The exchange sends no credentials, even when the client has a key or a JWT: the gateway refuses an old token on any route. The start route (a redirect) and the provider callback have no method on purpose; the endpoint generator is not in this repository and does not skip them yet, so after `npm run generate-endpoints` remove `startSocialSignIn` and `socialSignInCallback` from `src/api/membership.ts` again. Details: [docs/api/auth.md](docs/api/auth.md#social-sign-in).

```ts
norbix.api.auth.redirectToSocialSignIn('google', {
  returnUrl: `${location.origin}/oauth/callback`,
});
// on /oauth/callback
const done = await norbix.api.auth.completeSocialSignIn();
if (done.kind === 'signedIn') norbix.setBearerToken(done.result.bearerToken);
```

**Service-user API keys.** A key issued to a service user (`ak-…`) is just another `apiKey` — the SDK sends it as `Authorization: Bearer ak-…`, which the gateway accepts like `X-Api-Key`. Issuing a key (`norbix.hub.membership.issueServiceUserApiKey`) answers with `id`, `environment` and the `key` itself — shown **once**, store it then.

**Project users get no refresh token.** Sign-in answers a project user with a bearer token and `userId` (`usr_…`), but no `refreshToken`, and the SDK never keeps the credentials. When the token expires, the next call fails with a `NorbixError` of status 401 — show your sign-in screen and call `login(...)` again:

```ts
try {
  await norbix.collection('orders').find();
} catch (err) {
  if (err instanceof NorbixError && err.status === 401) showSignIn();
}
```

### Default base URLs

When you install the package, no base URL is required — the SDK points at Norbix Cloud by default.

| Surface          | Default base URL        |
| ---------------- | ----------------------- |
| **`norbix.api`** | `https://api.norbix.ai` |
| **`norbix.hub`** | `https://hub.norbix.ai` |

### Overriding the base URL

Override the base URL when Norbix answers on a custom domain or runs locally. Pass it as a constructor option, or set the corresponding env var. Two real-world examples:

```ts
// A custom domain
const norbix = new Norbix({
  apiKey: process.env.NORBIX_API_KEY,
  projectId: 'proj_123',
  apiBaseUrl: 'https://api.norbix.isidos.lt',
  hubBaseUrl: 'https://hub.norbix.isidos.lt',
});

// Local development against a Norbix instance on localhost
const norbix = new Norbix({
  apiKey: 'sk_dev_local',
  projectId: 'proj_dev',
  apiBaseUrl: 'http://localhost:5000',
  hubBaseUrl: 'http://localhost:5001',
});
```

Or via environment variables (no code change required):

```sh
NORBIX_API_KEY=sk_live_...
NORBIX_PROJECT_ID=proj_123
NORBIX_ACCOUNT_ID=acc_456            # optional, sent as the norbix-account-id header
NORBIX_REGION=nb-eu-germany          # optional, pins requests to a Norbix region (see Regions)
NORBIX_LANGUAGE=lt                   # optional, sent as Accept-Language (see Language)
NORBIX_API_URL=https://api.norbix.ai            # override for a custom domain, e.g. https://api.norbix.isidos.lt
NORBIX_HUB_URL=https://hub.norbix.ai            # override for a custom domain, e.g. https://hub.norbix.isidos.lt
```

```ts
const norbix = new Norbix(); // reads everything from env, including the overridden URLs
```

The SDK does **not** load `.env` files itself — use `node --env-file=.env` (Node 20+) or `import 'dotenv/config'` in your app's bootstrap. In the browser (where `process` doesn't exist) env loading is a silent no-op.

### Regions

Norbix Cloud is multi-region. A region is identified by a **region code** such as `nb-eu-germany`, and the SDK lets you pin requests to one in three ways — constructor option, environment variable, or at runtime:

```ts
// 1. Constructor option
const norbix = new Norbix({
  apiKey: process.env.NORBIX_API_KEY,
  projectId: 'proj_123',
  region: 'nb-eu-germany',
});

// 2. NORBIX_REGION env var — picked up when the option is not set
//    NORBIX_REGION=nb-eu-germany
const norbix = new Norbix();

// 3. Switch at runtime
norbix.setRegion('nb-us-east');
norbix.getRegion(); // 'nb-us-east'
norbix.setRegion(undefined); // clear — back to no region
```

And a fourth way: every endpoint method accepts a per-call `region` override on its second argument, just like `bearerToken` and `timeoutMs`:

```ts
await norbix.api.database.find({ collectionName: 'orders' }, { region: 'nb-us-east' });

await norbix.hub.account.getProjects({}, { region: 'nb-us-east' });
```

**How a region affects the request.** The resolved region (per-call override → client `region` → `NORBIX_REGION`) is sent as the `nb-region` header. There is **no default region** — when nothing is set, no header is sent and the backend routes to the project's primary region. No region configured means requests are byte-identical to the pre-regions behavior.

**Regional base URLs.** When the client uses the SDK's built-in default base URLs, setting a client-level region also composes the regional Hub URL by prefixing the region code as a subdomain — `https://hub.norbix.ai` becomes `https://nb-eu-germany.hub.norbix.ai`. `setRegion(...)` re-composes the URL, and `setRegion(undefined)` restores the default. API calls go to the project's own host (see [Project host](#project-host)), which already points at the project's region, so no region label is added there. Two rules to remember:

- A custom Hub URL (or `NORBIX_HUB_URL`) is **never rewritten** — with a region set, only the `nb-region` header is added. For the API URL see [Project host](#project-host).
- A **per-call** `region` override affects the **header only** — it never changes the request URL.

**Managing a project's regions.** The Hub's `regions` module lists the regions available to the account and updates the set of regions a project spans (one primary + any additional):

```ts
// List available regions — each item carries { id, continent, name }
const { items } = await norbix.hub.regions.list();

// Change the project's primary region / the regions it spans
await norbix.hub.regions.updateProjectRegions({
  projectId: 'proj_123',
  primaryRegion: 'nb-eu-germany',
  additionalRegions: ['nb-us-east'],
});
```

`hub.account.createProject` accepts the same `primaryRegion` / `additionalRegions` fields, project DTOs report `primaryRegion`, `additionalRegions`, and the combined `regions[]`, and the `echo` endpoint lists the regions a deployment exposes with their regional endpoints. Full reference: [`docs/hub/regions.md`](./docs/hub/regions.md).

### Project host

Every project has its own API host: `pr-<32 hex>.api.norbix.ai`, where the label is the project id written as hex. With the default base URL the SDK sends every API call there — data, files, membership, sign-in, notifications, payments, the AI chat stream — and still sends the `norbix-project-id` header. The host is built from the project id on the client, with no extra call, and its DNS record follows the project's region.

```ts
import { Norbix, projectHostLabel } from '@norbix.ai/ts';

const norbix = new Norbix({ apiKey, projectId: 'pr_5XvmrTA6JVggZdmEE5bGdm' });
await norbix.api.database.find({ collectionName: 'orders' });
// → https://pr-022c4aca9f9e4df787ab0a20c83c44b6.api.norbix.ai/v3/...

projectHostLabel('pr_5XvmrTA6JVggZdmEE5bGdm'); // 'pr-022c4aca9f9e4df787ab0a20c83c44b6'
projectApiBaseUrl('https://{projectHostLabel}.api.example.com', 'pr_5XvmrTA6JVggZdmEE5bGdm');
// { project: 'https://pr-022c….api.example.com', shared: 'https://api.example.com' }
```

Which address a project's API calls use, from the API base URL the client has:

| base URL                                                                           | calls go to                                |
| ---------------------------------------------------------------------------------- | ------------------------------------------ |
| none (the default), `https://api.norbix.ai`, `https://nb-eu-germany.api.norbix.ai` | `https://pr-<hex>.api.norbix.ai`           |
| a template, `https://{projectHostLabel}.api.example.com`                           | `https://pr-<hex>.api.example.com`         |
| a project's host already, `https://pr-<hex>.api.example.com`                       | the same, with the current project's label |
| anything else (`https://api.example.com`, staging, localhost)                      | as given                                   |

An install on its own domain gives its template in `GET /v3/echo` → `apiUrlTemplate` when it serves project hosts; put that as `baseUrl.api` (or `NORBIX_API_URL`). Without it the install's plain address is used as given.

What does not change:

- Hub calls stay on `https://hub.norbix.ai` (or the regional Hub host, or your own Hub URL).
- The social sign-in link (`api.auth.socialSignInUrl`) is on the project's own host too: the gateway runs the start and the provider's callback there, in the project's region (see [docs/api/auth.md](docs/api/auth.md#social-sign-in)).
- A project id that is not a Norbix id (`pr_…`) keeps the shared host.

`setScope({ projectId })` moves the calls to the new project's host. If your network allows outgoing calls by host name, allow `*.api.norbix.ai`.

### Language

The only language input is the standard **`Accept-Language`** header. Set it once on the client, switch it at runtime, or override it per call — a single tag or a weighted list:

```ts
const norbix = new Norbix({ projectId: 'proj_123', apiKey, language: 'lt-LT, en;q=0.8' });
norbix.setLanguage('de'); // every later call
await norbix.collection('articles').find({}, { language: 'en' }); // this call only
norbix.setLanguage(undefined); // stop sending it
```

Resolution: per-call `language` → client `language` / `setLanguage` → `NORBIX_LANGUAGE`. With none of them, no header is sent and the project's **default language** applies; the same happens when nothing in the list matches a project language. The gateway answers with `Content-Language` (the language it used) and `Vary: Accept-Language`; read it with the `onResponse` hook:

```ts
new Norbix({
  projectId,
  apiKey,
  onResponse: ({ contentLanguage }) => console.log(contentLanguage),
});
```

To read **every** translation instead of one language, pass `allLanguages: true` on record reads (`find`, `findOne`, `findOwn` — also on `norbix.collection(...)`) and term reads (`findTerms`, `findTermTree`, …); translated fields then come back as full translation objects.

> **Removed:** the `cultureCode` request field and the `CultureCode` / `norbix-language` headers. The gateway ignores them; use `language` instead.

### SSR / multi-tenant safe usage

For per-request scoping (different bearer tokens per request), pass the token as a per-call override on the second argument instead of mutating a shared singleton with `setBearerToken(...)`:

```ts
await norbix.api.database.find(
  { collectionName: 'orders' },
  { bearerToken: requestUserToken, timeoutMs: 5_000 },
);
```

Every generated endpoint method accepts the same `{ bearerToken?, timeoutMs?, env?, region? }` options as its second argument.

> **Project vs account scope.** `projectId` is required by the API surface. `accountId` is optional: when set, the client sends it as the `norbix-account-id` header. Sign-up (`hub.account.createAccount`), accepting an invitation (`hub.account.createTeamMemberFromInvitation`), listing regions (`hub.account.getAccountRegions` / `hub.regions.list`) and verifying the account (`hub.account.verifyAccount`, which takes `accountId` in its request) need no token and no `accountId` — they are sent with no `Authorization` header. Where the installation asks for an e-mail sign-in code (the managed service does), the sign-up answer has no `auth`: its `meta` says a 6-digit code was e-mailed (`method: "EmailCode"`, `sentTo`: the masked address). Sign in with the same e-mail and password plus `meta.signInCode` — the right code signs in and also verifies the account's e-mail, so no separate verification link is needed.

<!-- END: AUTH_AND_CONFIG -->

<!-- BEGIN: MODULES -->

## Modules

The SDK is a thin client over the Norbix gateway. Every module below resolves to a typed namespace on the client _and_ an MCP tool group, so the same surface is reachable from code or from an agent. Per-module reference pages live in [`/docs`](./docs) and on [docs.norbix.ai](https://docs.norbix.ai).

### `norbix.api` — runtime, project-scoped

Default base URL: `https://api.norbix.ai`. **8 modules · 66 endpoints.**

| Module           | Purpose                                                                                       | Reference                                                |
| ---------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 🔐 `auth`        | Sign-in flows. Most apps prefer `norbix.login(...)`.                                          | [`docs/api/auth.md`](./docs/api/auth.md)                 |
| 👤 `membership`  | User CRUD, registration, login, passkeys, email verification, magic links, roles, preferences | [`docs/api/membership.md`](./docs/api/membership.md)     |
| 🗄️ `database`    | Collections, find/insert/update/delete, aggregate, taxonomies                                 | [`docs/api/database.md`](./docs/api/database.md)         |
| 📁 `files`       | Signed upload URLs, download, file info, file by id, listing, integration test                | [`docs/api/files.md`](./docs/api/files.md)               |
| 🔑 `apikeys`     | List + regenerate per-environment API keys                                                    | [`docs/api/apikeys.md`](./docs/api/apikeys.md)           |
| 🪪 `accessToken` | Refresh-token exchange                                                                        | [`docs/api/access_token.md`](./docs/api/access_token.md) |
| 🩺 `echo`        | Gateway smoke check                                                                           | [`docs/api/echo.md`](./docs/api/echo.md)                 |
| 📊 `logs`        | Write your app's own log lines (`write` / `writeLogs`) to the project's Logs                  | [`docs/api/logs.md`](./docs/api/logs.md)                 |

> Email/push/SMS notifications, payments, and code execution are configured on the **Hub** surface and surfaced at runtime through integration triggers — they are not separate API modules. File storage now has its own `files` API module: it issues signed upload URLs so clients upload binary content directly to storage, never streaming bytes through the Norbix API.

→ [Full API index](./docs/api/_index.md)

The Database calls follow rules the gateway checks (bulk writes with an empty filter need `allRecords: true`, `expandReferences` for `{ id, display }` references, nested documents and `arrayFilters`, the typed schema field DTOs, the error codes of each refusal) — see [`docs/database-rules.md`](./docs/database-rules.md).

### `norbix.hub` — control plane, configuration

Default base URL: `https://hub.norbix.ai`. **18 modules · 315 endpoints.**

| Module                    | Purpose                                                                 | Reference                                                  |
| ------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------- |
| 🏢 `account`              | Account profile, status, projects, regions, team, billing, verification | [`docs/hub/account.md`](./docs/hub/account.md)             |
| 🌍 `regions`              | List available Norbix regions, update the regions a project spans       | [`docs/hub/regions.md`](./docs/hub/regions.md)             |
| 🗄️ `database`             | Schemas, integrations, saved aggregates, taxonomies, triggers           | [`docs/hub/database.md`](./docs/hub/database.md)           |
| 📁 `files`                | File-storage integrations, triggers, module settings                    | [`docs/hub/files.md`](./docs/hub/files.md)                 |
| 📧 `notifications`        | Email, push & SMS templates, integrations, campaigns, contacts, devices | [`docs/hub/notifications.md`](./docs/hub/notifications.md) |
| 📨 `email`                | Email module switches                                                   | [`docs/hub/email.md`](./docs/hub/email.md)                 |
| 💳 `payments`             | Payment integrations, triggers, tests, module settings                  | [`docs/hub/payments.md`](./docs/hub/payments.md)           |
| 🤖 `ai`                   | LLM and MCP integration configuration and tests                         | [`docs/hub/ai.md`](./docs/hub/ai.md)                       |
| 📊 `logs`                 | Read logs (list, one entry, trail), settings, integrations and tests    | [`docs/hub/logs.md`](./docs/hub/logs.md)                   |
| 👥 `membership`           | Roles, policies, users, preferences, integrations, triggers             | [`docs/hub/membership.md`](./docs/hub/membership.md)       |
| ⏰ `scheduler`            | Scheduler module, tasks and their run history                           | [`docs/hub/scheduler.md`](./docs/hub/scheduler.md)         |
| 🪝 `webhooks`             | Webhook integrations, destinations, tests, module settings              | [`docs/hub/webhooks.md`](./docs/hub/webhooks.md)           |
| 📥 `webhooks` (receiver)  | Verify & handle inbound Norbix webhook POSTs at your endpoint           | [`docs/webhooks-receiver.md`](./docs/webhooks-receiver.md) |
| ⚡ `code`                 | Code integrations (AWS Lambda, Azure, Google), functions, invoke, runs  | [`docs/hub/code.md`](./docs/hub/code.md)                   |
| ⚡ `code` (function side) | Parse the envelope your cloud function receives, call Norbix back       | [`docs/code-functions.md`](./docs/code-functions.md)       |
| 🔐 `auth`                 | Hub-side sign-in flows                                                  | [`docs/hub/auth.md`](./docs/hub/auth.md)                   |
| 🔑 `apikeys`              | List + regenerate Hub API keys                                          | [`docs/hub/apikeys.md`](./docs/hub/apikeys.md)             |
| 🪪 `accessToken`          | Refresh-token exchange                                                  | [`docs/hub/access_token.md`](./docs/hub/access_token.md)   |
| 🩺 `echo`                 | Gateway smoke check                                                     | [`docs/hub/echo.md`](./docs/hub/echo.md)                   |
| 📦 `resources`            | Resolve resource references                                             | [`docs/hub/resources.md`](./docs/hub/resources.md)         |
| 🚦 `triggers`             | Triggers that need attention (for example a missing provider)           | [`docs/hub/triggers.md`](./docs/hub/triggers.md)           |

→ [Full Hub index](./docs/hub/_index.md)

<!-- END: MODULES -->

<!-- BEGIN: HUB_EXAMPLE -->

## End-user AI chat (`norbix.api.ai`) and project AI settings (`norbix.hub.ai`, `norbix.hub.account`)

A signed-in project user (`bearerToken` from `norbix.login`) can talk to the
project's AI assistant. The turn call answers at once with a `turnId`; the
answer streams over SSE on the user's own channel `ai-chat:{projectId}:{authId}`.

```ts
const { isAvailable } = await norbix.api.ai.getEndUserChatAvailability();
const { id: sessionId } = await norbix.api.ai.createEndUserChatSession({ title: 'Help' });

const stream = norbix.aiChat({ authId }); // API host, this user's channel
stream.on('ai.chat.turn.token', (e) => process.stdout.write(String(e.payload?.text ?? '')));
stream.on('ai.chat.turn.completed', () => stream.close());
await stream.connect(); // rejects with code "AiChatChannelRefused" if the channel is not yours — no retry

await norbix.api.ai.startEndUserChatTurn({ sessionId, message: 'What can you do?' });
```

Sessions, entries, feedback, attachments and memory: `listEndUserChatSessions`,
`getEndUserChatEntries`, `setEndUserChatEntryFeedback`, `uploadEndUserChatAttachment`,
`listEndUserChatMemory`, `forgetEndUserChatMemory` — see [`docs/api/ai.md`](./docs/api/ai.md).

**Held actions.** A tool that changes something (sends, pays, creates,
deletes) is not run by the assistant: it lands in the chat as an
`action.pending` entry with the tool and its exact arguments, and runs only
when the signed-in user decides — never on the model's word:

```ts
// entry.kind === 'action.pending' && entry.status === 'open'
const { status } = await norbix.api.ai.decideEndUserChatAction({
  sessionId,
  entryId: entry.id,
  decision: 'apply', // or 'dismiss' — runs nothing
});
// status: 'applied' | 'failed' | 'skipped'; a second decision is refused (409)
```

Project owners configure the assistant and the providers on the Hub:

```ts
await norbix.hub.account.updateProjectAiSettings({ projectId, ...settings });
await norbix.hub.account.createProjectAiAssistant({
  projectId,
  name: 'Support bot',
  instructions: '…',
});
const usage = await norbix.hub.account.getProjectAiUsage({ projectId }); // wallet usage
await norbix.hub.ai.saveEmbeddingIntegration({
  provider: 'OpenAi',
  model: 'text-embedding-3-small',
  apiKey,
});
await norbix.hub.ai.setLlmIntegrationAsDefault({ id: llmIntegrationId });
```

Full lists: [`docs/hub/ai.md`](./docs/hub/ai.md), [`docs/hub/account.md`](./docs/hub/account.md).

## Push for end users (`norbix.notifications.push`)

A signed-in project user registers this device for push and reads their own push messages. The calls run on the API host with the user's token (they wrap the generated `norbix.api.notifications.*` methods).

```ts
const { id } = await norbix.notifications.push.registerDevice({
  provider: 'expo', // expo | fcm | apns
  token: expoPushToken,
  platform: 'ios', // ios | android | web
  osName: 'iOS',
  osVersion: '18.1',
  appVersion: '2.4.1',
  deviceName: "Anna's iPhone",
  modelName: 'iPhone 15',
  brand: 'Apple',
  manufacturer: 'Apple',
  installationId,
  locale: 'lt-LT',
  timeZone: 'Europe/Vilnius',
}); // id: pnd_…

await norbix.notifications.push.listDevices();
await norbix.notifications.push.removeDevice(id);
await norbix.notifications.push.removeDeviceByToken(expoPushToken); // e.g. on sign-out

const page = await norbix.notifications.push.listMessages({ unreadOnly: true, pageSize: 20 });
await norbix.notifications.push.markMessageRead(page.list?.items?.[0]?.id ?? '');
await norbix.notifications.push.markAllMessagesRead();
```

## Hub example

The Hub surface follows the same shape as the API surface — same constructor, same auth, same client. Use it from admin tooling, internal dashboards, or IaC scripts.

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix({
  apiKey: process.env.NORBIX_API_KEY,
  accountId: 'acc_456',
});

// Define a database schema for a new collection
await norbix.hub.database.saveDatabaseSchema({
  collectionName: 'orders',
  fields: [
    { name: 'userId', type: 'string', required: true, indexed: true },
    { name: 'amount', type: 'integer', required: true },
    { name: 'currency', type: 'string', required: true },
    { name: 'status', type: 'string', required: true, enum: ['pending', 'paid', 'refunded'] },
    { name: 'createdAt', type: 'datetime', required: true },
  ],
});

// Invite a teammate
await norbix.hub.account.sendInviteToTeamMember({
  email: 'maya@team.io',
  role: 'developer',
});
```

## Campaigns and triggers (`norbix.hub.notifications`, `norbix.hub.triggers`)

A campaign is sent through one provider integration, and the gateway requires
its id. Pick it with `getEmailIntegrations` / `getPushIntegrations` /
`getSmsIntegrations`. For Email and Push it goes inside `campaign`; for SMS it
is a top-level `integrationId` (not the same field as `databaseIntegrationId`).

```ts
await norbix.hub.notifications.createEmailCampaign({
  campaign: {
    source: 'Email',
    templateId: emailTemplateId,
    integrationId: emailIntegrationId, // required
    recipients: ['ann@example.com'],
  },
});

await norbix.hub.notifications.createPushCampaign({
  campaign: { source: 'AllUsers', templateId: pushTemplateId, integrationId: pushIntegrationId },
});

await norbix.hub.notifications.createSmsCampaign({
  templateId: smsTemplateId,
  integrationId: smsIntegrationId, // required: the SMS provider
  deliveryType: 'PhoneNumbers',
  phoneNumbers: { phoneNumbers: ['+37060000000'] },
});
```

An Email / Push / SMS trigger action needs `integrationId` too, and can set
`language` (one template translation for every recipient) and `initiatorId`.
Two helpers show what to fix before it fails:

```ts
// Triggers of one type that need attention, with the reason
const { items } = await norbix.hub.triggers.getTriggersNeedingAttention({ triggerType: 'Schema' });

// Templates that would miss a translation if the project languages changed
const { templates } = await norbix.hub.account.checkProjectLanguages({
  projectId,
  defaultLanguage: 'en',
  languages: ['en', 'lt'],
});
```

<!-- END: HUB_EXAMPLE -->

<!-- BEGIN: WEBHOOKS_RECEIVER -->

## Inbound webhooks

When Norbix POSTs signed events to your endpoint, use `@norbix.ai/ts/webhooks` — not
`hub.webhooks` (that module configures destinations).

```ts
import {
  NORBIX_WEBHOOK_EVENT_NAMES,
  NorbixWebhookEvents,
  NorbixWebhookReceiver,
} from '@norbix.ai/ts/webhooks';

const receiver = new NorbixWebhookReceiver(); // NORBIX_WEBHOOK_SIGNING_SECRET from env

receiver.on(NorbixWebhookEvents.Membership.UserRegistered, (user, event) => {
  console.log('registered', user.email ?? user.userName);
});

receiver.onAll(NORBIX_WEBHOOK_EVENT_NAMES, (e) => console.log(e));

await receiver.handle({ rawBody: req.rawBody, headers: req.headers });
```

De-duplicate on `event.eventId`: it is the same for every delivery of one
change (plain + schema Webhook trigger). `event.deliveryId` (envelope `id`)
only repeats on a retry.

→ [`docs/webhooks-receiver.md`](./docs/webhooks-receiver.md)

<!-- END: WEBHOOKS_RECEIVER -->

<!-- BEGIN: CODE_FUNCTIONS -->

## Cloud functions

When a trigger or a scheduled task runs **your** function on AWS Lambda, Azure Functions or
Google Cloud Functions, the function receives one JSON envelope — the event, its data, a
short-lived token for the run-as user and your config. `parseFunctionEvent` turns it into a
typed `CodeFunctionEvent` (or throws on an unknown `specVersion`), the views
`asDatabaseRecordChange<T>()` / `asUserChange()` / `asFileChange()` / `asPayment()` /
`asScheduledTask()` / `payload<T>()` type the `data` slot, and `createClient()` gives you a
`Norbix` client that acts as the run-as user against the Norbix that called you
(`clientOptions()` returns the constructor options instead). The Hub side — list the functions
an integration may call, their aliases, invoke one by hand, fetch a sample envelope, read the
last runs — is `norbix.hub.code.getCodeFunctions` / `getCodeFunctionQualifiers` /
`invokeCodeFunction` / `getCodeFunctionEventSample` / `getCodeFunctionRuns`.

```ts
import { parseFunctionEvent } from '@norbix.ai/ts';

export const handler = async (raw: unknown) => {
  const event = parseFunctionEvent(raw);
  if (event.event !== 'database.record.updated') return { ok: true };
  const { old, new: next } = event.asDatabaseRecordChange<{ _id: string; status: string }>();
  if (old?.status !== next?.status) {
    await event.createClient().api.database.insertOne({
      collectionName: 'order_events',
      document: JSON.stringify({
        orderId: next?._id,
        status: next?.status,
        eventId: event.eventId,
      }),
    });
  }
  return { ok: true };
};
```

→ [`docs/code-functions.md`](./docs/code-functions.md)

<!-- END: CODE_FUNCTIONS -->

<!-- BEGIN: COMPOSIO -->

## Composio listings and discovery (`norbix.hub.code`)

Composio toolkits (Gmail, HubSpot, Jira …) are Code Marketplace listings with `source: 'Composio'`, run with your own Composio key. `getMarketplaceCategories()` lists the capability categories and the catalog size; `discoverMarketplace({ category | vendor, pageSize, startingAfter })` answers what is `ready`, `onConnection` and `notConnected`. Browse filters by `sources`, the function catalog pages with `pageSize` / `startingAfter` / `prefix`, and Enable takes the write-only `composioApiKey` and `composioIntegrationName`.

```ts
import type { CodeMashHub2 } from '@norbix.ai/ts/types/hub';

const { totalListings, categories = [] } = await norbix.hub.code.getMarketplaceCategories();
const { ready = [], notConnected = [] } = await norbix.hub.code.discoverMarketplace({
  category: 'crm',
});
const composio = await norbix.hub.code.getMarketplaceListings({
  sources: ['Composio' as CodeMashHub2.MarketplaceListingSource],
});
```

A listing's tools before you connect it: `getMarketplaceListingTools({ listingViewId, prefix, pageSize, startingAfter })` pages them by key (`tools`, `total`, `hasMore`).

→ [`docs/hub/code.md`](./docs/hub/code.md#composio-listings-and-discovery)

<!-- END: COMPOSIO -->

<!-- BEGIN: MCP -->

## Norbix MCP — same modules, agent-native

Norbix ships an MCP (Model Context Protocol) server that exposes every API and Hub module as agent-callable tools. Same surface as this SDK, just over a different transport — when you connect the Norbix MCP to your IDE, the agent in your editor can read your project, run scripts, and call Norbix the same way your app does.

**What it gives you:**

- **Total SDK & API knowledge.** The Norbix MCP knows every module, every method, every request/response type — across _all_ Norbix SDKs (TypeScript, .NET, Python, Dart, Kotlin, Swift) and the underlying gateway. Ask "how do I send a templated email from the .NET SDK?" in your IDE chat and the agent answers from the same source the docs are generated from.
- **Code-aware actions.** Connect it to your repo and the agent can update project constants, regenerate types after a Hub schema change, scaffold a new module integration, run a Norbix CLI command, or open a PR — without leaving the chat. Run a script or talk to it; same surface, two interaction modes.
- **Drop-in IDE setup.** One config block in your IDE's MCP settings and you're done. The MCP server runs locally and proxies to your Cloud / enterprise Norbix instance using the same `NORBIX_API_URL` / `NORBIX_HUB_URL` env vars as the SDK.

**Setup in your IDE:**

| IDE                    | Setup guide                                                                      |
| ---------------------- | -------------------------------------------------------------------------------- |
| **Claude Code**        | [`docs.norbix.ai/mcp/claude-code`](https://docs.norbix.ai/mcp/claude-code)       |
| **Cursor**             | [`docs.norbix.ai/mcp/cursor`](https://docs.norbix.ai/mcp/cursor)                 |
| **Windsurf**           | [`docs.norbix.ai/mcp/windsurf`](https://docs.norbix.ai/mcp/windsurf)             |
| **Codex**              | [`docs.norbix.ai/mcp/codex`](https://docs.norbix.ai/mcp/codex)                   |
| **Claude Desktop**     | [`docs.norbix.ai/mcp/claude-desktop`](https://docs.norbix.ai/mcp/claude-desktop) |
| **VS Code (Continue)** | [`docs.norbix.ai/mcp/vscode`](https://docs.norbix.ai/mcp/vscode)                 |
| **Zed**                | [`docs.norbix.ai/mcp/zed`](https://docs.norbix.ai/mcp/zed)                       |

→ [Full MCP documentation](https://docs.norbix.ai/mcp) · [Why MCP?](https://docs.norbix.ai/mcp/why)

<!-- END: MCP -->

<!-- BEGIN: SDK_FAMILY -->

## Norbix SDKs

Same modules, same method shapes, every language. Each row links to the repo for that language. Package shape varies per language ecosystem norm — TypeScript, Python, Dart, and Kotlin ship a single package; .NET and Swift ship two surfaces (NuGet packages / SwiftPM library products) inside one repo.

| Language          | Package                                   | Repo                                                                | Status         |
| ----------------- | ----------------------------------------- | ------------------------------------------------------------------- | -------------- |
| TypeScript / Node | `@norbix.ai/ts`                           | [norbix-code/sdk-ts](https://github.com/norbix-code/sdk-ts)         | ✅ Stable      |
| .NET              | `Norbix.Api` + `Norbix.Hub`               | [norbix-code/sdk-net](https://github.com/norbix-code/sdk-net)       | ✅ Stable      |
| Python            | `norbix`                                  | [norbix-code/sdk-python](https://github.com/norbix-code/sdk-python) | 🚧 In progress |
| Dart / Flutter    | `norbix`                                  | [norbix-code/sdk-dart](https://github.com/norbix-code/sdk-dart)     | 🚧 In progress |
| Kotlin            | `ai.norbix:norbix-kotlin`                 | [norbix-code/sdk-kotlin](https://github.com/norbix-code/sdk-kotlin) | 🚧 In progress |
| Swift             | `Norbix` (libs: `NorbixApi`, `NorbixHub`) | [norbix-code/sdk-swift](https://github.com/norbix-code/sdk-swift)   | 🚧 In progress |
| Go                | `github.com/norbix-code/sdk-go/v2`        | [norbix-code/sdk-go](https://github.com/norbix-code/sdk-go)         | 🚧 In progress |

<!-- END: SDK_FAMILY -->

<!-- BEGIN: INSTALL_NORBIX -->

## Install Norbix

Two ways to run the backend this SDK talks to. Pick by who owns the infrastructure and how strict the compliance bar is.

### A. Try it on Norbix Cloud — fastest

Zero DevOps. Spin up a managed project on [`cloud.norbix.ai`](https://cloud.norbix.ai), grab an API key, point the SDK at it. The default base URLs (`https://api.norbix.ai` and `https://hub.norbix.ai`) already point at Cloud — no override needed. **7-day free trial, no credit card.**

```sh
# 1. Sign up at https://cloud.norbix.ai
# 2. Create a project, copy the API key + project ID
export NORBIX_API_KEY=sk_live_...
export NORBIX_PROJECT_ID=proj_...
# 3. Run any of the examples above. You're done.
```

→ [Sign up](https://cloud.norbix.ai) · [Cloud docs](https://docs.norbix.ai/cloud)

### B. Enterprise — your cloud, your compliance

Run Norbix in your VPC or dedicated infrastructure. SOC2-ready, GDPR/HIPAA-compatible, full audit trails, custom SLA, dedicated support, deployment review with the Norbix team. Same APIs as Cloud — just behind your perimeter. Override the SDK's base URL to your private endpoint.

→ [Contact sales](https://norbix.ai/enterprise) · [Enterprise docs](https://docs.norbix.ai/enterprise)

<!-- END: INSTALL_NORBIX -->

<!-- BEGIN: ERROR_HANDLING -->

## Error handling

```ts
import { NorbixError } from '@norbix.ai/ts';

try {
  await norbix.api.database.find({ collectionName: 'orders' });
} catch (err) {
  if (err instanceof NorbixError) {
    // httpStatus / errorCode / errors are the names every Norbix SDK uses.
    // status / code / fieldErrors are the same values, kept for older code.
    console.log(err.httpStatus, err.errorCode, err.message);
    for (const e of err.errors) console.log(e.errorCode, e.fieldName, e.message);
    console.log(err.body); // the answer exactly as it arrived
  }
  throw err;
}
```

When the answer carries a `Retry-After` header (a 429 from
`norbix.api.logs.write` when the project's per-minute log quota is used up),
`err.retryAfterSeconds` holds it in seconds. The SDK retries a 429 by itself
only for GET and DELETE; anything else is yours to send again.

`message` and `errorCode` are the gateway's own. The gateway puts them inside
`responseStatus.errors[]`, so a `NorbixError` reads that list first, takes the
first entry for `message` / `errorCode`, and keeps every entry in `errors`.
Only when the body has no `responseStatus` are the top-level `message` and
`errorCode` read. `Request failed (HTTP <status>)` is the last fallback, used
when the body says nothing (for example a 500 page that is not JSON).

| Code                            | Meaning                                                           |
| ------------------------------- | ----------------------------------------------------------------- |
| `NORBIX_NOT_AUTHENTICATED`      | No `apiKey`, `bearerToken`, or env var, and `login()` not called. |
| `NORBIX_ACCOUNT_SCOPE_REQUIRED` | Account-scoped call made without `accountId` (no method today).   |
| `NORBIX_MISSING_PATH_PARAM`     | A `{token}` in the route was not provided on the request.         |
| `NORBIX_NETWORK_ERROR`          | Fetch failed (network, CORS, timeout).                            |

### Breaking change in 2.0.0 — a refused call now throws

The gateway answers a business refusal (an unknown id, a rule that says no)
with **HTTP 200** and `responseStatus.isSuccess = false`. Until 2.0.0 the SDK
handed that answer back as a normal value, so code carried on as if the call
had worked. From 2.0.0 such an answer throws a `NorbixError` with
`httpStatus = 200` and the gateway's message and error code.

If your code checked `res.responseStatus.isSuccess` itself, move that check
into a `try / catch`:

```ts
// before
const res = await norbix.api.files.getFileInfo({ filesIntegrationId, path });
if (!res.responseStatus.isSuccess) handleFailure(res.responseStatus.errors);

// after
try {
  const res = await norbix.api.files.getFileInfo({ filesIntegrationId, path });
} catch (err) {
  if (err instanceof NorbixError) handleFailure(err.errors);
}
```

Endpoints that answer with raw bytes rather than a document — `download`, the
public file link, the upload and download content links — are not JSON and are
unchanged.

<!-- END: ERROR_HANDLING -->

<!-- BEGIN: COMMUNITY_AND_SUPPORT -->

## Community & support

- [**Documentation**](https://docs.norbix.ai). Best for: building, integrating, and reference.
- [**GitHub Discussions**](https://github.com/norbix-code/sdk-ts/discussions). Best for: technical Q&A, feature requests, sharing what you built.
- [**GitHub Issues**](https://github.com/norbix-code/sdk-ts/issues). Best for: bugs and reproducible errors in this SDK.
- [**Discord**](https://norbix.ai/discord). Best for: real-time chat with the team and the community.
- [**Email support**](mailto:support@norbix.ai). Best for: account, billing, and infrastructure issues that aren't public.

<!-- END: COMMUNITY_AND_SUPPORT -->

<!-- BEGIN: RESOURCES -->

## Resources

[Website](https://norbix.ai) · [Cloud Dashboard](https://cloud.norbix.ai) · [Docs](https://docs.norbix.ai) · [API](https://api.norbix.ai) · [Hub](https://hub.norbix.ai) · [MCP](https://docs.norbix.ai/mcp) · [Blog](https://norbix.ai/blog) · [Discord](https://norbix.ai/discord) · [X](https://x.com/norbix) · [YouTube](https://www.youtube.com/@norbix) · [LinkedIn](https://www.linkedin.com/company/norbix)

<!-- END: RESOURCES -->

<!-- BEGIN: DEVELOPMENT -->

## Development

```sh
npm install
npm run lint
npm run typecheck
npm test
npm run build
```

Conventional commits are required. Use `npm run commit` for a guided flow. Pushes to `main` are released to npm by [semantic-release](https://github.com/semantic-release/semantic-release) with provenance enabled. `next` and `beta` branches publish prereleases.

The SDK module classes (`src/api/*`, `src/hub/*`), their tests, and per-module docs are generated from the gateway DTOs by an internal maintenance workflow. Generated artifacts are committed to git and consumed by CI as-is — CI never regenerates. The generation scripts themselves are dev-only and gitignored (see `.gitignore`).

<!-- END: DEVELOPMENT -->

<!-- BEGIN: SECURITY -->

## Security

Found something? Don't open a public issue. See [`SECURITY.md`](./SECURITY.md) and email `security@norbix.ai`. We respond within one business day.

<!-- END: SECURITY -->

<!-- BEGIN: CONTRIBUTING -->

## Contributing

Issues, PRs, and design partners welcome. Start with [`CONTRIBUTING.md`](./CONTRIBUTING.md) for branching, local dev, and how to add a module. Bigger ideas land in [Discussions](https://github.com/norbix-code/sdk-ts/discussions) before they land in code.

<!-- END: CONTRIBUTING -->

<!-- BEGIN: LICENSE -->

## License

[MIT](./LICENSE) © Norbix

<!-- END: LICENSE -->

## <!-- BEGIN: FOOTER -->

<p align="center">
  <a href="https://norbix.ai"><img src="https://norbix.ai/brand/wordmark.svg" alt="Norbix" height="32" /></a>
</p>
<p align="center"><em>The MCP-native Backend-as-a-Service for the agentic era.</em></p>
<p align="center">
  <a href="https://norbix.ai">norbix.ai</a> ·
  <a href="https://cloud.norbix.ai">cloud.norbix.ai</a> ·
  <a href="https://docs.norbix.ai">docs.norbix.ai</a> ·
  <a href="https://docs.norbix.ai/mcp">MCP</a> ·
  <a href="https://norbix.ai/discord">Discord</a> ·
  <a href="https://x.com/norbix">X</a> ·
  <a href="https://www.youtube.com/@norbix">YouTube</a>
</p>

<p align="center">
  <a href="https://github.com/norbix-code/sdk-ts/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=norbix-code/sdk-ts" alt="Contributors" width="600" />
  </a>
</p>
<!-- END: FOOTER -->
