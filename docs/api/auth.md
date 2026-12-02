# API · Auth

[← Back to API index](./_index.md) · [↑ Back to project README](../../README.md)

Sign-in / sign-out and federated provider flows. Most apps prefer `norbix.login(...)` over calling these directly.

Accessed as `norbix.api.auth` on the [`Norbix`](../../README.md#authentication) client.

## Endpoints

| Method                          | Verb   | Path       | Scope     |
| ------------------------------- | ------ | ---------- | --------- |
| [`authenticate`](#authenticate) | `POST` | `/v3/auth` | `project` |

## Reference

### authenticate

`POST` `/v3/auth`

Authenticate the user. The SDK exposes `norbix.login(...)` as a higher-level helper.

**Request DTO**: `CodeMashApi2.Authenticate`
**Response**: `CodeMashApi2.AuthenticateResponse`

```ts
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix();

const result = await norbix.api.auth.authenticate({
  // See CodeMash type for the full request shape.
});
// → typed as CodeMashApi2.AuthenticateResponse
```

[↑ Top](#endpoints)

<!-- @hand-written:begin -->

### signIn

`POST` `/v3/auth`

Sign in for a [cookie session](../../README.md#cookie-sessions). Answers `{ sessionId, userId, credentialVersion }`. The JWT of the answer is dropped, and no cookie is sent from a Node client.

```ts
const anon = new Norbix({ projectId, auth: { type: 'none' } });
const { sessionId, passwordChangeRequired } = await anon.api.auth.signIn({ userName, password });
const user = new Norbix({ projectId, auth: { type: 'session', sessionId } });
if (passwordChangeRequired) {
  // Signed in, but the password breaks the project's current rules: send the user to change it.
}
```

`passwordChangeRequired: true` is set when the typed password breaks the project's current password rules. The sign-in already succeeded; send the user to change their password. The key is absent when the password passes. `browserSignIn` answers it the same way.

`rememberMe: true` (on `signIn` and `browserSignIn`, default `false`) keeps the session a sliding 30 days instead of 12 hours, never more than 90 days from the sign-in. See [Sessions](../../README.md#sessions).

### signOut

`POST` `/v3/auth/logout`

Ends this client's session on the server. A session that has already ended counts as success. Needs a `session` or `browserSession` client. A JWT from the same sign-in is not revoked. `norbix.logout()` is different: it only clears a local token.

```ts
await user.api.auth.signOut();
```

### Social sign-in

Sign a project user in with Google, Apple, Microsoft, GitHub, Facebook, X or Okta. The browser goes to the gateway, the gateway to the provider, and back to your page with a **one-time code** (never a token). Your page trades the code for the same JWT a project password sign-in gives.

| Method                        | Verb   | Path                                                                |
| ----------------------------- | ------ | ------------------------------------------------------------------- |
| `socialSignInUrl`             | `GET`  | `/{version}/membership/auth/social/{provider}` (a URL, not a call)  |
| `exchangeSocialCode`          | `POST` | `/{version}/membership/auth/social/{provider}/exchange`             |
| `redirectToSocialSignIn`      | —      | browser: navigates to `socialSignInUrl`, with PKCE by default       |
| `readSocialReturn`            | —      | reads `code` / `provider` / `intent` / `error` from the page URL    |
| `completeSocialSignIn`        | —      | `readSocialReturn` + `exchangeSocialCode` with the kept verifier    |
| `createPkcePair`              | —      | package root: `{ codeVerifier, codeChallenge }` (S256)              |
| `beginSocialSignIn`           | —      | native apps: `{ url, codeVerifier }` (start URL with `mode` + PKCE) |
| `completeSocialSignInFromUrl` | —      | native apps: reads the app callback URL and exchanges the code      |

```ts
const norbix = new Norbix({ projectId, baseUrl: { api: apiUrl } });

// 1. The buttons: the project's enabled providers, from the public config
const { auth } = await norbix.api.public.getPublicProjectConfig({ projectId });
for (const { provider, displayName } of auth.socialSignIn) {
  addButton(displayName, () =>
    norbix.api.auth.redirectToSocialSignIn(provider, {
      returnUrl: `${location.origin}/oauth/callback`,
    }),
  );
}

// 2. The return page (/oauth/callback)
const done = await norbix.api.auth.completeSocialSignIn();
if (done.kind === 'signedIn') norbix.setBearerToken(done.result.bearerToken);
else if (done.kind === 'error')
  showError(done.error); // e.g. email_in_use
else if (done.kind === 'link') {
  // a link code: finish it with api.membership.finishLinkIdentity (signed in)
}
```

**Web without JavaScript on the button.** The start is a plain link; only the return page needs code (one POST, the exchange):

```html
<!-- startUrl comes from auth.socialSignIn[] (or socialSignInUrl); returnUrl must be https on an allowed origin -->
<a
  href="https://pr-<32 hex>.api.norbix.ai/v3/membership/auth/social/google?projectId=pr_…&returnUrl=https%3A%2F%2Fapp.example.com%2Foauth%2Fcallback"
>
  <img src="/google.svg" alt="" /> Sign in with Google
</a>
```

A plain link has no PKCE (no verifier to keep); the code is still bound to the browser by the gateway's short `HttpOnly` cookie and works once, for 2 minutes. On the return page `completeSocialSignIn()` (or `exchangeSocialCode(provider, code)` without a verifier) finishes it. `redirectToSocialSignIn` is the same start with PKCE added.

- **PKCE (S256) binds the one-time code to the browser or app that started.** `redirectToSocialSignIn` makes a verifier (32 random bytes, base64url), keeps it in `sessionStorage` under `norbix:pkce:signIn:<provider>`, and sends only its challenge. `completeSocialSignIn` sends the verifier with the exchange and forgets it, also when the exchange fails (the code is used up either way). `pkce: false` starts without a challenge. Without a usable `sessionStorage` the start goes without one. Building the URL yourself: `const { codeVerifier, codeChallenge } = await createPkcePair()`, then `socialSignInUrl(provider, { codeChallenge })` and `exchangeSocialCode(provider, code, { codeVerifier })`. A secure random source is needed (`crypto.getRandomValues`: any browser, Node 20+, or a React Native polyfill); SHA-256 uses Web Crypto when it is there and a built-in implementation otherwise.
- `socialSignInUrl(provider, { mode?, returnUrl?, env?, codeChallenge? })` builds `{api}/{version}/membership/auth/social/{provider}?projectId=…`. A navigation sends no headers, so the project id and a non-PROD env go in the query. It is `{api}{startPath}` from `auth.socialSignIn`, plus your options.
- **The start runs on the project's own API host.** `auth.socialSignIn[].startUrl` is the absolute start on that host; `startPath` is still there. `socialSignInUrl` builds the same link on the project host (the host your API calls go to). On the shared host (`api.norbix.ai`) a project processed in another region is refused with `CM-ERRORS-PROJECTS-040` before the start runs; for a project in the shared host's region the gateway sends the start once (302) to the project host.
- **The redirect URI to register at the provider** (Google, Apple, …) is `auth.socialSignIn[].callbackUrl` (not the OAuth mode's `callbackUrl` page in the `returnUrl` bullet below, which is where your users land), or the integration's `callbackUrl` (`GET /{version}/membership/integrations/{id}`, for the environment asked for). It is on the project host and names the environment: `https://pr-<32 hex>.api.<domain>/v3/membership/auth/social/<provider>/callback/<projectId>/<ENV>`. Register one URI per environment that signs users in (users land in that environment). An environment without its own copy of the integration uses the PROD copy, so the PROD OAuth client must list that environment's URI too. For Apple, also add the project host under the Services ID's "Domains and Subdomains".
- `returnUrl` must be absolute https (http only on localhost) and its origin must be one of the project's allowed origins, or the project's own hosted Admin Portal; it wins over the mode's pages. A refused `returnUrl` sends the browser to the mode's failure page with `error=return_url_not_allowed` (JSON `CM-ERRORS-MEMBERSHIP-052` when the mode has none). Without it, the mode's `callbackUrl` / `failureRedirectUrl` are used. `mode` picks the integration's OAuth mode (default: the only mode, else the first by name).
- `exchangeSocialCode(provider, code, { codeVerifier? })` answers `{ bearerToken, userId, displayName, expiresAt, credentialVersion }`. The code lasts 2 minutes and works once (`CM-ERRORS-MEMBERSHIP-051` after that). The JWT lives like a remembered sign-in (sliding 30 days, never past 90 days; the SDK swaps in renewed tokens, see README "Sessions"); there is no refresh token and no cookie session, and the SDK does not store it: call `norbix.setBearerToken(bearerToken)`. It has no `passwordChangeRequired`.
- The sign-in must finish in the browser that started it (a short `HttpOnly` cookie); another browser gets `error=state_mismatch`. On iOS / Android open the start URL in the system browser auth session, not an embedded web view (see [React Native and Expo](#social-sign-in-in-react-native-and-expo)).
- `error` values on the return page: `access_denied` (or another provider error), `email_in_use` (sign in the usual way, then link this provider), `invite_only`, `user_blocked`, `state_mismatch`, `return_url_not_allowed`, `provider_not_available`, `integration_not_configured`, `provider_error`, `account_not_ready`, `no_users_database`, `sign_in_refused`, `no_code`.
- PKCE errors (HTTP 400):

  | Code                       | When                                                                                                                                                                       | Show                                                                              |
  | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
  | `CM-ERRORS-MEMBERSHIP-058` | `context.Reason`: `verifier_missing`, `verifier_wrong` (the start had a challenge) or `challenge_missing` (a verifier for a code started without one). The code is used up | "This sign-in was started in another browser or has expired. Please start again." |
  | `CM-ERRORS-MEMBERSHIP-059` | the start's `codeChallenge` is not a 43-character base64url S256 challenge                                                                                                 | a generic error                                                                   |

- A link code (`intent=link`) is never exchanged; see [Link a social account](./membership.md#link-a-social-account).

#### Social sign-in in React Native and Expo

A link alone is not enough in an app: open the start URL in the **system browser auth session** (never an embedded WebView: Google refuses those, and the gateway's cookie must stay in one browser), and finish with PKCE. The SDK pair has no platform dependency; the browser session comes from your app.

1. **A mode for the app.** In Cloud, give the Membership integration an OAuth mode per app (e.g. `ios`, `android`) whose **Callback URL** is the app's address: `com.example.app://auth/callback` (the app scheme), or a universal link / App Link (https). Use `mode`, not `returnUrl`: `returnUrl` must be https on an allowed origin, so an app scheme is refused.
2. **The redirect URI at the provider** is the same as on the web: `auth.socialSignIn[].callbackUrl` / the integration's `callbackUrl`, `https://pr-<32 hex>.api.<domain>/v3/membership/auth/social/<provider>/callback/<projectId>/<ENV>`. The app scheme is NOT registered at Google / Apple; only the gateway sends the browser there.
3. **The code** (`expo-web-browser`):

```ts
import * as WebBrowser from 'expo-web-browser';
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix({ projectId: 'pr_…' });
const redirectUrl = 'com.example.app://auth/callback'; // the mode's Callback URL (Expo: makeRedirectUri)

async function signInWithGoogle() {
  // url = the start on the project host, with mode and the PKCE challenge
  const { url, codeVerifier } = await norbix.api.auth.beginSocialSignIn('google', { mode: 'ios' });
  const session = await WebBrowser.openAuthSessionAsync(url, redirectUrl);
  if (session.type !== 'success') return; // the user closed the browser
  const done = await norbix.api.auth.completeSocialSignInFromUrl(session.url, { codeVerifier });
  if (done.kind === 'signedIn') norbix.setBearerToken(done.result.bearerToken);
  else if (done.kind === 'error') showError(done.error); // e.g. access_denied, email_in_use
}
```

- `beginSocialSignIn(provider, { mode, env? })` answers `{ url, codeVerifier }` and stores nothing. Keep the verifier in memory for this one sign-in, so another app that registered the same scheme cannot use an intercepted code.
- `completeSocialSignInFromUrl(callbackUrl, { codeVerifier })` reads `code`, `provider`, `intent`, `error` from the app callback (or just its query) without `URL` / `URLSearchParams` (incomplete in some React Native versions), and answers like `completeSocialSignIn`: `signedIn`, `link` (finish with `api.membership.finishLinkIdentity`), `error` (the values above) or `none`.
- PKCE needs `crypto.getRandomValues`. React Native may not have one (it depends on the version and engine): if `beginSocialSignIn` fails with `NORBIX_NO_WEB_CRYPTO`, import a polyfill such as `react-native-get-random-values` once, before the SDK. SHA-256 needs no `crypto.subtle`: the SDK has its own.
- Without Expo, `react-native-inappbrowser-reborn`'s `InAppBrowser.openAuth(url, redirectUrl)` does the same as `openAuthSessionAsync`.
- Native "Sign in with Apple" (`ASAuthorizationAppleIDProvider`) and the Google Sign-In / Credential Manager SDKs give an id_token; the gateway has no id-token exchange, so apps use the browser flow above.
- Start errors come back as JSON in the browser session, not on the app callback: `CM-ERRORS-MEMBERSHIP-050` (no mode with that name), `-059` (bad challenge).
- These native flows are covered by unit tests only; they have not been run on a device or simulator yet.

<!-- @hand-written:end -->
