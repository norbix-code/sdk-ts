import { NorbixError } from './errors.js';

/**
 * PKCE (RFC 7636, S256) between the app and the Norbix gateway for social
 * sign-in and link identity. The app keeps the verifier; the start carries
 * only its challenge, and the exchange / link finish sends the verifier. A
 * one-time code started with a challenge works only with the matching
 * verifier, so only the browser or app that started can use it.
 */
export interface PkcePair {
  /** 43 characters `[A-Za-z0-9-_]` (32 random bytes, base64url). Keep it; never put it in a URL. */
  codeVerifier: string;
  /** base64url (no padding) SHA-256 of the verifier, 43 characters. Send it on the start. */
  codeChallenge: string;
}

/**
 * A fresh verifier (32 bytes from the platform's secure random source) and its
 * S256 challenge. Needs `globalThis.crypto.getRandomValues` (any browser,
 * Node 20+; in React Native a polyfill such as `react-native-get-random-values`).
 * SHA-256 uses Web Crypto when it is there and a built-in implementation otherwise (React Native / Hermes has no `crypto.subtle`).
 */
export async function createPkcePair(): Promise<PkcePair> {
  const crypto = randomSource();
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const codeVerifier = base64Url(bytes);
  return { codeVerifier, codeChallenge: await pkceChallenge(codeVerifier) };
}

/** The S256 challenge of a verifier: base64url (no padding) of SHA-256 over its ASCII bytes. */
export async function pkceChallenge(codeVerifier: string): Promise<string> {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(codeVerifier)) {
    throw new NorbixError({
      message: 'A PKCE code verifier is 43 to 128 characters of A-Z a-z 0-9 - . _ ~.',
      status: 0,
      code: 'NORBIX_PKCE_VERIFIER',
    });
  }
  // The verifier is ASCII (checked above), so its bytes are its char codes.
  const data = new Uint8Array(codeVerifier.length);
  for (let i = 0; i < codeVerifier.length; i++) data[i] = codeVerifier.charCodeAt(i);
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  const digest = subtle ? new Uint8Array(await subtle.digest('SHA-256', data)) : sha256(data);
  return base64Url(digest);
}

/** What `createNonce()` answers. */
export interface NoncePair {
  /** 43 random characters `[A-Za-z0-9-_]` (32 bytes, base64url). Send it to Norbix as `rawNonce`. */
  rawNonce: string;
  /** Lower-case hex SHA-256 of `rawNonce` (64 characters). Give it to Sign in with Apple as the request nonce. */
  hashedNonce: string;
}

/**
 * A fresh nonce for a native sign-in with a provider ID token. Give the
 * provider `hashedNonce` (Sign in with Apple) or `rawNonce` (Google), then send
 * `rawNonce` to `api.auth.signInWithIdToken`. Norbix checks that the token's
 * nonce matches, so a stolen token cannot be replayed. Needs
 * `globalThis.crypto.getRandomValues` (React Native: a polyfill such as
 * `react-native-get-random-values`); SHA-256 is built in, so it runs on
 * Hermes without `crypto.subtle`.
 */
export function createNonce(): NoncePair {
  const bytes = new Uint8Array(32);
  randomSource().getRandomValues(bytes);
  const rawNonce = base64Url(bytes);
  return { rawNonce, hashedNonce: sha256Hex(rawNonce) };
}

/** Lower-case hex SHA-256 of an ASCII string (a nonce). Exported for tests. */
export function sha256Hex(text: string): string {
  const data = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i) & 0xff;
  let out = '';
  for (const byte of sha256(data)) out += byte.toString(16).padStart(2, '0');
  return out;
}

function randomSource(): Pick<Crypto, 'getRandomValues'> {
  const crypto = (globalThis as { crypto?: Crypto }).crypto;
  if (typeof crypto?.getRandomValues !== 'function') {
    throw new NorbixError({
      message:
        'PKCE needs a secure random source (globalThis.crypto.getRandomValues): any browser, ' +
        'Node 20 and newer, or in React Native a polyfill such as react-native-get-random-values.',
      status: 0,
      code: 'NORBIX_NO_WEB_CRYPTO',
    });
  }
  return crypto;
}

const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** base64url without padding; no `btoa`, so it runs on every JavaScript engine. */
function base64Url(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
    out += B64URL[n >> 18]! + B64URL[(n >> 12) & 63]! + B64URL[(n >> 6) & 63]! + B64URL[n & 63]!;
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i]! << 16;
    out += B64URL[n >> 18]! + B64URL[(n >> 12) & 63]!;
  } else if (rest === 2) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8);
    out += B64URL[n >> 18]! + B64URL[(n >> 12) & 63]! + B64URL[(n >> 6) & 63]!;
  }
  return out;
}

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * SHA-256 (FIPS 180-4) for engines without Web Crypto (React Native / Hermes).
 * Only hashes a PKCE verifier, so speed does not matter. Exported for tests.
 */
export function sha256(data: Uint8Array): Uint8Array {
  const bitLength = data.length * 8;
  const padded = new Uint8Array(((data.length + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(padded.length - 4, bitLength >>> 0);
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(offset + t * 4);
    for (let t = 16; t < 64; t++) {
      const a = w[t - 15]!;
      const b = w[t - 2]!;
      const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
      const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
      w[t] = (w[t - 16]! + s0 + w[t - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!];
    for (let t = 0; t < 64; t++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + K[t]! + w[t]!) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0;
    h[1] = (h[1]! + b) >>> 0;
    h[2] = (h[2]! + c) >>> 0;
    h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0;
    h[5] = (h[5]! + f) >>> 0;
    h[6] = (h[6]! + g) >>> 0;
    h[7] = (h[7]! + hh) >>> 0;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, h[i]!);
  return out;
}

/** Where the browser helpers keep a verifier between the start and the return page. */
export type PkceFlow = 'signIn' | 'link';

const keyOf = (flow: PkceFlow, provider: string) =>
  `norbix:pkce:${flow}:${provider.trim().toLowerCase()}`;

/** The page's sessionStorage, or undefined (Node, blocked storage). */
function storage(): Storage | undefined {
  try {
    return (globalThis as { sessionStorage?: Storage }).sessionStorage;
  } catch {
    return undefined;
  }
}

/** Keep a verifier for the return page. False when there is no usable sessionStorage. */
export function storePkceVerifier(flow: PkceFlow, provider: string, codeVerifier: string): boolean {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(keyOf(flow, provider), codeVerifier);
    return true;
  } catch {
    return false;
  }
}

/** Read and remove the kept verifier (it is good for one exchange only). */
export function takePkceVerifier(flow: PkceFlow, provider: string): string | undefined {
  try {
    const store = storage();
    if (!store) return undefined;
    const key = keyOf(flow, provider);
    const value = store.getItem(key) ?? undefined;
    store.removeItem(key);
    return value;
  } catch {
    return undefined;
  }
}

/** Forget a kept verifier (a start without PKCE must not meet an old one). */
export function clearPkceVerifier(flow: PkceFlow, provider: string): void {
  try {
    storage()?.removeItem(keyOf(flow, provider));
  } catch {
    /* nothing to clear */
  }
}
