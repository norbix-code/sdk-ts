import type { SocialReturn } from './types.js';

/** The page's location in a browser; undefined in Node. */
export function browserLocation(): { href: string; assign(url: string): void } | undefined {
  return (globalThis as { location?: { href: string; assign(url: string): void } }).location;
}

/**
 * What the gateway sent the browser back with: a one-time code (`code`,
 * `provider`, and `intent=link` for a link) or `error`. `url` defaults to the
 * current page.
 */
export function parseSocialReturn(url?: string | URL): SocialReturn {
  const href = url ?? browserLocation()?.href;
  if (!href) return { kind: 'none' };
  const query = queryOf(String(href));
  const provider = query.get('provider') ?? undefined;
  const error = query.get('error');
  // The merge step (gateway docs/tasks/social-merge-step.md): the e-mail belongs to a password
  // account that never verified it; the ticket lets the app ask for that account's password.
  const ticket = query.get('ticket');
  if (error === 'merge_required' && provider && ticket) {
    const email = query.get('email');
    return email
      ? { kind: 'mergeRequired', provider, ticket, email }
      : { kind: 'mergeRequired', provider, ticket };
  }
  if (error) return provider ? { kind: 'error', error, provider } : { kind: 'error', error };
  const code = query.get('code');
  if (!code || !provider) return { kind: 'none' };
  return query.get('intent') === 'link'
    ? { kind: 'link', provider, code }
    : { kind: 'signIn', provider, code };
}

/**
 * The query of a URL, read by hand: `new URL(...)` / `URLSearchParams` are
 * incomplete in some React Native versions, and an app-scheme callback
 * (`com.example.app://auth/callback?code=…`) must read the same as an https
 * page. Accepts a full URL, a path with a query, or a bare query (`?a=b` or `a=b`).
 * The first value of a repeated name wins.
 */
export function queryOf(href: string): Map<string, string> {
  const hash = href.indexOf('#');
  const withoutHash = hash >= 0 ? href.slice(0, hash) : href;
  const mark = withoutHash.indexOf('?');
  const query =
    mark >= 0
      ? withoutHash.slice(mark + 1)
      : withoutHash.includes('=') && !withoutHash.includes('://')
        ? withoutHash
        : '';
  const values = new Map<string, string>();
  for (const part of query.split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const name = decode(eq >= 0 ? part.slice(0, eq) : part);
    if (name !== undefined && !values.has(name))
      values.set(name, decode(eq >= 0 ? part.slice(eq + 1) : '') ?? '');
  }
  return values;
}

function decode(value: string): string | undefined {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return undefined;
  }
}
