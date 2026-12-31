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

| Method                                | Verb   | Path                                                                                                          |
| ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------- |
| `socialSignInUrl`                     | `GET`  | `/{version}/membership/auth/social/{provider}` (a URL, not a call)                                            |
| `exchangeSocialCode`                  | `POST` | `/{version}/membership/auth/social/{provider}/exchange`                                                       |
| `redirectToSocialSignIn`              | —      | browser: navigates to `socialSignInUrl`, with PKCE by default                                                 |
| `readSocialReturn`                    | —      | reads `code` / `provider` / `intent` / `error` from the page URL                                              |
| `completeSocialSignIn`                | —      | `readSocialReturn` + `exchangeSocialCode` with the kept verifier                                              |
| `createPkcePair`                      | —      | package root: `{ codeVerifier, codeChallenge }` (S256)                                                        |
| `beginSocialSignIn`                   | —      | native apps: `{ url, codeVerifier }` (start URL with `returnUrl` + PKCE)                                      |
| `exchangeSocialCodeForSession`        | `POST` | the exchange with `mode: 'session'`: a native cookie session ([below](#social-sign-in-with-a-cookie-session)) |
| `exchangeSocialCodeForBrowserSession` | `POST` | the exchange with `mode: 'browserSession'`                                                                    |
| `completeSocialSignInFromUrl`         | —      | native apps: reads the app callback URL and exchanges the code                                                |
| `signInWithIdToken`                   | `POST` | `/{version}/membership/auth/social/{provider}/id-token` (native sign-in)                                      |
| `mergeSocialSignIn`                   | `POST` | `/{version}/membership/auth/social/{provider}/merge` (the merge step after `merge_required`)                  |
| `readSocialMergeRequired`             | —      | package root and `api.auth`: the `merge_required` answer out of a failed sign-in                              |
| `createNonce`                         | —      | package root and `api.auth`: `{ rawNonce, hashedNonce }` for `signInWithIdToken`                              |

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
<!-- startUrl comes from auth.socialSignIn[] (or socialSignInUrl); returnUrl must be https on an allowed origin (or an app return address) -->
<a
  href="https://pr-<32 hex>.api.norbix.ai/v3/membership/auth/social/google?projectId=pr_…&returnUrl=https%3A%2F%2Fapp.example.com%2Foauth%2Fcallback"
>
  <img src="/google.svg" alt="" /> Sign in with Google
</a>
```

A plain link has no PKCE (no verifier to keep); the code is still bound to the browser by the gateway's short `HttpOnly` cookie and works once, for 2 minutes. On the return page `completeSocialSignIn()` (or `exchangeSocialCode(provider, code)` without a verifier) finishes it. `redirectToSocialSignIn` is the same start with PKCE added.

- **PKCE (S256) binds the one-time code to the browser or app that started.** `redirectToSocialSignIn` makes a verifier (32 random bytes, base64url), keeps it in `sessionStorage` under `norbix:pkce:signIn:<provider>`, and sends only its challenge. `completeSocialSignIn` sends the verifier with the exchange and forgets it, also when the exchange fails (the code is used up either way). `pkce: false` starts without a challenge. Without a usable `sessionStorage` the start goes without one. Building the URL yourself: `const { codeVerifier, codeChallenge } = await createPkcePair()`, then `socialSignInUrl(provider, { codeChallenge })` and `exchangeSocialCode(provider, code, { codeVerifier })`. A secure random source is needed (`crypto.getRandomValues`: any browser, Node 20+, or a React Native polyfill); SHA-256 uses Web Crypto when it is there and a built-in implementation otherwise.
- `socialSignInUrl(provider, { returnUrl?, env?, codeChallenge? })` builds `{api}/{version}/membership/auth/social/{provider}?projectId=…`. A navigation sends no headers, so the project id and a non-PROD env go in the query. It is `{api}{startPath}` from `auth.socialSignIn`, plus your options.
- **The start runs on the project's own API host.** `auth.socialSignIn[].startUrl` is the absolute start on that host; `startPath` is still there. `socialSignInUrl` builds the same link on the project host (the host your API calls go to). On the shared host (`api.norbix.ai`) a project processed in another region is refused with `CM-ERRORS-PROJECTS-040` before the start runs; for a project in the shared host's region the gateway sends the start once (302) to the project host.
- **The redirect URI to register at the provider** (Google, Apple, …) is the integration's `callbackUrl` (`GET /{version}/membership/integrations/{id}`, for the environment asked for), also in `auth.socialSignIn[].callbackUrl`. When the environment has an **Admin Portal** address saved, it is on your portal, so the provider shows your own domain: `https://<your portal>/auth/social/<provider>/callback`. The portal sends the browser on to Norbix (a 307 redirect, which keeps Apple's form POST). Register your Admin Portal callback at the provider, and add the portal's domain to the provider's authorized domains (Google) or "Domains and Subdomains" (Apple Services ID). With no portal address saved, it is the project host: `https://pr-<32 hex>.api.<domain>/v3/membership/auth/social/<provider>/callback/<projectId>/<ENV>`. Register one URI per environment that signs users in (users land in that environment). An environment without its own copy of the integration uses the PROD copy, so the PROD OAuth client must list that environment's URI too.
- `returnUrl` is where the user lands: `?code=…&provider=…` on success, `?error=…` on failure. It must be absolute https (http only on localhost) with its origin in the project's allowed origins, **or** exactly one of the project's **app return addresses** (Membership → App return addresses, e.g. `myapp://auth/callback`; set them with `hub.membership.updateAppReturnUrls`). Without a `returnUrl`, the user lands on the environment's Admin Portal `/oauth/callback`; with no portal either, the start is refused with `CM-ERRORS-MEMBERSHIP-052`. A refused `returnUrl` sends the browser to the portal's `/oauth/callback` with `error=return_url_not_allowed` (JSON 052 without a portal). There are no OAuth modes any more: a new user gets the roles from the Membership sign-up settings, like a password sign-up, and the provider name (`google`, `apple`, `facebook`, …) as a tag.
- `exchangeSocialCode(provider, code, { codeVerifier? })` answers `{ bearerToken, userId, displayName, expiresAt, credentialVersion }`. The code lasts 2 minutes and works once (`CM-ERRORS-MEMBERSHIP-051` after that). The JWT lives like a remembered sign-in (sliding 30 days, never past 90 days; the SDK swaps in renewed tokens, see README "Sessions"); there is no refresh token and no cookie session, and the SDK does not store it: call `norbix.setBearerToken(bearerToken)`. For a cookie session instead, see [Social sign-in with a cookie session](#social-sign-in-with-a-cookie-session). It has no `passwordChangeRequired`.
- The sign-in must finish in the browser that started it (a short `HttpOnly` cookie); another browser gets `error=state_mismatch`. On iOS / Android open the start URL in the system browser auth session, not an embedded web view (see [React Native and Expo](#social-sign-in-in-react-native-and-expo)).
- `error` values on the return page: `access_denied` (or another provider error), `merge_required` (read as `kind: 'mergeRequired'`, see [The merge step](#the-merge-step-merge_required)), `email_in_use` (the provider is not trusted for this e-mail, or the account has no password: sign in the usual way, then link this provider), `invite_only`, `user_blocked`, `state_mismatch`, `return_url_not_allowed`, `provider_not_available`, `integration_not_configured`, `provider_error`, `account_not_ready`, `no_users_database`, `sign_in_refused`, `no_code`.
- PKCE errors (HTTP 400):

  | Code                       | When                                                                                                                                                                       | Show                                                                              |
  | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
  | `CM-ERRORS-MEMBERSHIP-058` | `context.Reason`: `verifier_missing`, `verifier_wrong` (the start had a challenge) or `challenge_missing` (a verifier for a code started without one). The code is used up | "This sign-in was started in another browser or has expired. Please start again." |
  | `CM-ERRORS-MEMBERSHIP-059` | the start's `codeChallenge` is not a 43-character base64url S256 challenge                                                                                                 | a generic error                                                                   |

- A link code (`intent=link`) is never exchanged; see [Link a social account](./membership.md#link-a-social-account).

#### The merge step: `merge_required`

The e-mail the provider proved may already belong to a user who signed up with a **password and never verified the e-mail**. Norbix does not join them on the provider's word alone (a stranger could sign up with your e-mail first and wait for you); instead it asks for that account's password once. On the web the return page gets `?error=merge_required&provider=…&ticket=…&email=k***@example.com`; the native sign-in answers HTTP 409 `CM-ERRORS-MEMBERSHIP-068` with the same values in `context`. The ticket lives 5 minutes and allows 5 password tries. Needs a gateway with the merge step (gateway `docs/tasks/social-merge-step.md`); older gateways answer `email_in_use` as before.

```ts
// The web return page
const done = await norbix.api.auth.completeSocialSignIn();
if (done.kind === 'mergeRequired') {
  const password = await askForPassword(done.email); // "This e-mail already has an account. Enter its password to connect Google."
  const result = await norbix.api.auth.mergeSocialSignIn(done.provider, {
    ticket: done.ticket,
    password,
    codeVerifier: done.codeVerifier, // the PKCE verifier of this start, handed back for you
  });
  norbix.setBearerToken(result.bearerToken);
}

// A phone (native sign-in)
try {
  const result = await norbix.api.auth.signInWithIdToken('google', { idToken, rawNonce });
  norbix.setBearerToken(result.bearerToken);
} catch (err) {
  const merge = readSocialMergeRequired(err);
  if (!merge) throw err;
  const password = await askForPassword(merge.email);
  const result = await norbix.api.auth.mergeSocialSignIn(merge.provider, {
    ticket: merge.ticket,
    password,
  });
  norbix.setBearerToken(result.bearerToken);
}
```

- `mergeSocialSignIn(provider, { ticket, password, codeVerifier? })` answers the exchange's result (`bearerToken`, `userId` of the social login on the same user, `displayName`, …). The e-mail is marked verified and the provider is linked: the next sign-in with that provider goes straight in, and the password keeps working.
- Wrong password: a `NorbixError` with `CM-ERRORS-MEMBERSHIP-069` (401), `fieldErrors[0].meta.AttemptsLeft` tries left. Each wrong password also counts toward the account's own lockout (five in a row lock it). After the fifth the ticket is spent.
- `CM-ERRORS-MEMBERSHIP-070` (400): the ticket is unknown, used up, expired, of another provider, or the `codeVerifier` does not match (then the ticket is spent) — start the sign-in again. `CM-ERRORS-MEMBERSHIP-054` with `context.Reason` `account_locked` or `user_blocked`: the account cannot sign in (offer a password reset / contact the owner).
- Every error of this flow carries `context.Reason` and `context.NextStep` (what the app does now), so an AI client can act on it.
- `mergeSocialSignInForSession` and `mergeSocialSignInForBrowserSession` end in the native session instead of a token, like the exchange's session variants.

#### Social sign-in with a cookie session

An app that signs users in with `api.auth.signIn` / `browserSignIn` (a native cookie session, no JWT) can end a social sign-in in **the same session**: revocable with `signOut`, a sliding 30 days (never past 90), ended by a password change of the login. No JWT is issued. Needs a gateway released after ms-v2.6.39 and `@norbix.ai/ts` with these methods (see the CHANGELOG); `exchangeSocialCode` keeps answering the token, so nothing changes for existing apps.

| Method                                 | Form    | Answers                                                                               |
| -------------------------------------- | ------- | ------------------------------------------------------------------------------------- |
| `exchangeSocialCodeForSession`         | server  | `{ sessionId, userId, displayName, expiresAt, credentialVersion }`                    |
| `signInWithIdTokenForSession`          | server  | the same, from a phone's provider token                                               |
| `exchangeSocialCodeForBrowserSession`  | browser | `{ userId, displayName, expiresAt, credentialVersion }`; the browser holds the cookie |
| `completeSocialSignInToBrowserSession` | browser | `completeSocialSignIn` for a `browserSession` client (sends the kept PKCE verifier)   |

- **Server form** (a same-origin `HttpOnly` relay, Node): the relay starts the sign-in, keeps the PKCE verifier, trades the code and keeps `sessionId` in its own cookie (`Secure; HttpOnly; SameSite=Lax`). The browser never sees the id, a token or the verifier. Each user request: `new Norbix({ projectId, auth: { type: 'session', sessionId } })`.
- **Browser form** (`auth: { type: 'browserSession' }`): the gateway sets `ss-id` / `ss-pid` / `ss-opt` (`HttpOnly`, `SameSite=Strict`, `Secure` on https, with the install's cookie domain — `.norbix.ai` on the managed service), so the page and the API must be on **one site**: a same-origin proxy that re-issues `Set-Cookie` for its own host (drop or rewrite `Domain`) and sends `Cookie` back, or the project's API under your domain. A call from another site is refused with `CM-ERRORS-MEMBERSHIP-066` before the code is used. For most web apps the server form is simpler.
- Errors: as `exchangeSocialCode` (051 used / expired code, 058 PKCE), plus `CM-ERRORS-MEMBERSHIP-065` (unknown mode). A gateway without social sessions answers no session id: `NORBIX_NO_SESSION`.
- When the login is blocked, the session ends at its next renewal (up to 15 days for a 30-day session), as a password session does.

Migration for a same-origin `HttpOnly` relay (Express shown; any server works):

```ts
import { Norbix, createPkcePair } from '@norbix.ai/ts';

const anon = new Norbix({ projectId: 'pr_…', auth: { type: 'none' } });
const cookie = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };

// 1. Start: the verifier stays on the server (a short HttpOnly cookie).
app.get('/auth/google', async (req, res) => {
  const { codeVerifier, codeChallenge } = await createPkcePair();
  res.cookie('pkce_google', codeVerifier, { ...cookie, maxAge: 10 * 60_000 });
  res.redirect(
    anon.api.auth.socialSignInUrl('google', {
      returnUrl: 'https://app.example.com/auth/google/return', // an allowed origin
      codeChallenge,
    }),
  );
});

// 2. Return: trade the code for the native session — before: exchangeSocialCode → bearerToken.
app.get('/auth/google/return', async (req, res) => {
  const back = anon.api.auth.readSocialReturn(`https://app.example.com${req.originalUrl}`);
  if (back.kind !== 'signIn')
    return res.redirect(`/login?error=${back.kind === 'error' ? back.error : 'none'}`);
  const { sessionId } = await anon.api.auth.exchangeSocialCodeForSession('google', back.code, {
    codeVerifier: req.cookies.pkce_google,
  });
  res.clearCookie('pkce_google', cookie);
  res.cookie('sid', sessionId, { ...cookie, maxAge: 30 * 24 * 3_600_000 });
  res.redirect('/'); // no id, token or code left in the URL
});

// 3. Per request, and sign-out — the same as after api.auth.signIn.
const asUser = (req) =>
  new Norbix({ projectId: 'pr_…', auth: { type: 'session', sessionId: req.cookies.sid } });
app.post('/auth/logout', async (req, res) => {
  await asUser(req).api.auth.signOut(); // the server session ends; a replay answers 401
  res.clearCookie('sid', cookie);
  res.status(204).end();
});
```

#### Social sign-in in React Native and Expo

There are two ways on a phone. **The native way is better**: the user signs in with the phone's own Apple, Google or Facebook screen, and the app sends the token it gets to Norbix with `signInWithIdToken`. **The browser way** (below) works for every provider, also GitHub and X.

##### The native way: `signInWithIdToken`

The app signs in with the provider's own library and sends Norbix the token. Norbix checks the token's signature with the provider's published keys, its issuer, its audience (your app), its expiry and its nonce, and answers the same JWT as the browser way.

```ts
const result = await norbix.api.auth.signInWithIdToken(provider, {
  idToken, // the provider's ID token (a JWT)
  accessToken, // Facebook on Android only, instead of idToken
  rawNonce, // from createNonce(), when the token carries a nonce
  givenName, // Apple only, first sign-in only
  familyName, // Apple only, first sign-in only
});
norbix.setBearerToken(result.bearerToken);
```

- Providers: `google`, `apple`, `microsoft`, `okta`, `facebook`. GitHub and X have no ID token: use the browser way.
- `createNonce()` answers `{ rawNonce, hashedNonce }`: a random value and its SHA-256 in hex. Give the provider the value it asks for (see each provider), and send `rawNonce` to Norbix. Norbix accepts the token's nonce as the raw value or as its SHA-256 hex. Send `rawNonce` only when the provider got a nonce: a `rawNonce` with a token that carries none is refused. A token with a nonce works only once.
- Errors: `CM-ERRORS-MEMBERSHIP-063` (the token was refused; `context.Reason` says why, e.g. a wrong audience or an expired token), `-049` (the provider is not offered in this project), `-054` (refused: `email_in_use`, `invite_only`, …), `-068` (409, the merge step: `readSocialMergeRequired(err)` gives the ticket, then `mergeSocialSignIn` with the account's password — see [The merge step](#the-merge-step-merge_required)).

**Sign in with Apple** (`expo-apple-authentication`, iOS):

```ts
import * as AppleAuthentication from 'expo-apple-authentication';
import { createNonce } from '@norbix.ai/ts';

async function signInWithApple() {
  const { rawNonce, hashedNonce } = createNonce();
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce: hashedNonce, // Apple gets the hashed nonce
  });
  const result = await norbix.api.auth.signInWithIdToken('apple', {
    idToken: credential.identityToken!,
    rawNonce, // Norbix gets the raw nonce
    givenName: credential.fullName?.givenName ?? undefined,
    familyName: credential.fullName?.familyName ?? undefined,
  });
  norbix.setBearerToken(result.bearerToken);
}
```

- The token's audience is your app's bundle id: put it in the Apple integration's **App Bundle Id**.
- Apple sends the name only on the user's first sign-in, and only to the app. Send it then; Norbix keeps it.

**Google** (`@react-native-google-signin/google-signin`, iOS and Android):

```ts
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';

GoogleSignin.configure({
  webClientId: '<the Google integration client id>.apps.googleusercontent.com',
  iosClientId: '<your iOS client id>.apps.googleusercontent.com',
});

async function signInWithGoogle() {
  await GoogleSignin.hasPlayServices();
  const answer = await GoogleSignin.signIn();
  if (!isSuccessResponse(answer) || !answer.data.idToken) return; // the user cancelled
  const result = await norbix.api.auth.signInWithIdToken('google', {
    idToken: answer.data.idToken,
  });
  norbix.setBearerToken(result.bearerToken);
}
```

- `webClientId` is the **client id of the Google integration** in Norbix (the web OAuth client). Google then writes it as the token's audience.
- Put your iOS and Android OAuth client ids in the Google integration's **native client ids** (`nativeClientIds` on save; Cloud: "iOS client id" / "Android client id"). Norbix accepts a token for any of these ids.
- If your sign-in library lets you pass a nonce, give Google the **raw** nonce and send the same `rawNonce` to Norbix. Without a nonce, leave `rawNonce` out.

**Facebook** (`react-native-fbsdk-next`):

```ts
import { Platform } from 'react-native';
import { AccessToken, AuthenticationToken, LoginManager } from 'react-native-fbsdk-next';
import { createNonce } from '@norbix.ai/ts';

async function signInWithFacebook() {
  if (Platform.OS === 'ios') {
    // iOS: Limited Login gives an ID token (a JWT)
    const { rawNonce } = createNonce();
    const login = await LoginManager.logInWithPermissions(
      ['public_profile', 'email'],
      'limited',
      rawNonce,
    );
    if (login.isCancelled) return;
    const token = await AuthenticationToken.getAuthenticationTokenIOS();
    const result = await norbix.api.auth.signInWithIdToken('facebook', {
      idToken: token!.authenticationToken,
      rawNonce,
    });
    norbix.setBearerToken(result.bearerToken);
  } else {
    // Android: a classic access token, which Norbix checks with Facebook
    const login = await LoginManager.logInWithPermissions(['public_profile', 'email']);
    if (login.isCancelled) return;
    const token = await AccessToken.getCurrentAccessToken();
    const result = await norbix.api.auth.signInWithIdToken('facebook', {
      accessToken: token!.accessToken,
    });
    norbix.setBearerToken(result.bearerToken);
  }
}
```

- Facebook gets the **raw** nonce on iOS. The token's audience (iOS) and the token's app (Android) must be the Meta integration's **App Id**.

`createNonce()` needs `crypto.getRandomValues`. If it fails with `NORBIX_NO_WEB_CRYPTO`, import a polyfill such as `react-native-get-random-values` once, before the SDK. SHA-256 needs no `crypto.subtle`: the SDK has its own.

##### The browser way: `beginSocialSignIn`

Open the start URL in the **system browser auth session** (never an embedded WebView: Google refuses those, and the gateway's cookie must stay in one browser), and finish with PKCE. The SDK pair has no platform dependency; the browser session comes from your app.

1. **An app return address.** Save the app's address in the project's **Membership → App return addresses** (Cloud, or `hub.membership.updateAppReturnUrls({ urls: [...] })`): `com.example.app://auth/callback` (the app scheme), or a universal link / App Link (https). It must match exactly.
2. **The redirect URI at the provider** is the same as on the web (the integration's `callbackUrl`, see above). The app address is NOT registered at Google / Apple; only the gateway sends the browser there.
3. **The code** (`expo-web-browser`):

```ts
import * as WebBrowser from 'expo-web-browser';
import { Norbix } from '@norbix.ai/ts';

const norbix = new Norbix({ projectId: 'pr_…' });
const returnUrl = 'com.example.app://auth/callback'; // saved in App return addresses (Expo: makeRedirectUri)

async function signInWithGitHub() {
  // url = the start on the project host, with returnUrl and the PKCE challenge
  const { url, codeVerifier } = await norbix.api.auth.beginSocialSignIn('github', { returnUrl });
  const session = await WebBrowser.openAuthSessionAsync(url, returnUrl);
  if (session.type !== 'success') return; // the user closed the browser
  const done = await norbix.api.auth.completeSocialSignInFromUrl(session.url, { codeVerifier });
  if (done.kind === 'signedIn') norbix.setBearerToken(done.result.bearerToken);
  else if (done.kind === 'error') showError(done.error); // e.g. access_denied, email_in_use
}
```

- `beginSocialSignIn(provider, { returnUrl, env? })` answers `{ url, codeVerifier }` and stores nothing. `returnUrl` is required (`NORBIX_NO_RETURN_URL` without it). Keep the verifier in memory for this one sign-in, so another app that registered the same scheme cannot use an intercepted code.
- `completeSocialSignInFromUrl(callbackUrl, { codeVerifier })` reads `code`, `provider`, `intent`, `error` from the app callback (or just its query) without `URL` / `URLSearchParams` (incomplete in some React Native versions), and answers like `completeSocialSignIn`: `signedIn`, `link` (finish with `api.membership.finishLinkIdentity`), `error` (the values above) or `none`.
- PKCE needs `crypto.getRandomValues`, like `createNonce` above.
- Without Expo, `react-native-inappbrowser-reborn`'s `InAppBrowser.openAuth(url, returnUrl)` does the same as `openAuthSessionAsync`.
- Start errors come back as JSON in the browser session, not on the app callback: `CM-ERRORS-MEMBERSHIP-052` (the `returnUrl` is not allowed and there is no portal), `-059` (bad challenge).

These native flows (both ways) are covered by unit tests only; they have not been run on a device or simulator yet. The library calls above follow each library's own documentation; check them against the version you install.

<!-- @hand-written:end -->
