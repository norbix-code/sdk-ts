# Native social sign-in with an ID token, no OAuth modes — TypeScript SDK

This file: /Users/djovaisas/Projects/norbix/worktrees/norbix-js/feat/social-native-id-token/docs/tasks/social-native-id-token-ts.md (branch feat/social-native-id-token)

## Goal

Follow the gateway wire contract of branch `feat/social-portal-native` (docs/tasks/social-portal-native.md,
"Wire contract for clients"): no OAuth `mode`, `returnUrl` for apps, native sign-in with a provider ID token,
app return addresses, Google native client ids.

Not in scope: releasing (the gateway is not released, so the pull request stays open); other SDKs; react-redux
(own pull request in its repo).

## Plan

1. [done] feat(sdk-ts:auth): `mode` removed from `socialSignInUrl`, `redirectToSocialSignIn`, `beginSocialSignIn`, `startLinkIdentity`, `redirectToLinkIdentity`; `beginSocialSignIn` needs `returnUrl` (`NORBIX_NO_RETURN_URL`)
2. [done] feat(sdk-ts:auth): `auth.signInWithIdToken(provider, { idToken?, accessToken?, rawNonce?, givenName?, familyName? })` → `POST /v3/membership/auth/social/{provider}/id-token`; `createNonce()` → `{ rawNonce, hashedNonce }` with the built-in SHA-256 (runs on Hermes); raw `membership.signInWithSocialIdToken` with scope `'unauthenticated'`
3. [done] feat(sdk-ts:membership): `hub.membership.updateAppReturnUrls` (PUT `/v3/membership/authentication/app-return-urls`)
4. [done] gen(sdk-ts:types): `api2.dtos.ts` / `hub2.dtos.ts` / contracts edited by hand as the generator would emit them: `SignInWithSocialIdTokenRequest`, `UpdateAppReturnUrls`, `appReturnUrls`, Google `nativeClientIds`, `mode` and `oAuthModes` / `OAuthModeConfig` removed
5. [done] test(sdk-ts:auth): tests/social-sign-in-id-token.test.ts (new) + mode removed from the two social test files
6. [done] docs(sdk-ts:auth): docs/api/auth.md — native way first (Apple, Google, Facebook), then the browser way with an app return address; Admin Portal redirect address; README paragraph
7. [todo] release(sdk-ts): open the pull request, do not merge until the gateway branch is released

## Changes

| file                                                                                               | what changed                                                                                              | step |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---- |
| src/api/auth.ts                                                                                    | no mode; `beginSocialSignIn` needs `returnUrl`; `signInWithIdToken`, `createNonce`; shared result mapping | 1, 2 |
| src/api/membership.ts                                                                              | no mode on link start; raw `signInWithSocialIdToken`                                                      | 1, 2 |
| src/hub/membership.ts                                                                              | `updateAppReturnUrls`                                                                                     | 3    |
| src/client/pkce.ts                                                                                 | `createNonce`, `sha256Hex`                                                                                | 2    |
| src/client/types.ts                                                                                | options without mode, `BeginSocialSignInOptions.returnUrl`, `SignInWithIdTokenInput`                      | 1, 2 |
| src/index.ts                                                                                       | exports `createNonce`, `NoncePair`, `SignInWithIdTokenInput`                                              | 2    |
| src/types/api2.dtos.ts, src/types/hub2.dtos.ts, src/types/*.contract.json                          | hand-edited DTOs (see step 4)                                                                             | 4    |
| tests/social-sign-in-id-token.test.ts, tests/social-sign-in*.test.ts, tests/hub/membership.test.ts | tests                                                                                                     | 5    |
| docs/api/auth.md, docs/api/membership.md, docs/hub/membership.md, README.md                        | docs                                                                                                      | 6    |

## Findings

- chore(sdk-ts:codegen): `scripts/generate-endpoints.mjs` (gitignored, main checkout) is out of date with the repo: run in this worktree it rewrote ~100 files, dropped hand-written imports in `src/api/membership.ts` and re-added `startLinkIdentity` / `startSocialSignIn` / `socialSignInCallback`. Its output for `updateAppReturnUrls` matched the hand-written method; it would also emit `signInWithSocialIdToken` with scope `'optional'` (the hand-written one uses `'unauthenticated'`). Output thrown away — open.
- chore(sdk-ts:types): the DTO files were edited by hand because `sync-types` reads a running gateway on the fixed ports 5001 / 5002 (the human lane). The next regeneration from the released gateway should write the same shapes — open.
- docs(sdk-ts:auth): the native code samples follow each library's documentation; none was run on a device or simulator — open.

## Rejected / moved out

- decision(sdk-ts:auth): `redirectToSocialSignIn` keeps no default `returnUrl` (as today); without one the gateway lands on the Admin Portal `/oauth/callback`.

## Needs you

- [ ] blocked(sdk-ts:release): merge and release after the gateway branch `feat/social-portal-native` is released — action: then run `nbx-ship` again without `--no-merge`

## Open questions

none
