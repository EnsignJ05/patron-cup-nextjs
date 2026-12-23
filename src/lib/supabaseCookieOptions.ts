import type { CookieOptionsWithName } from '@supabase/ssr';

/**
 * Shared by every @supabase/ssr client (browser, server, middleware) so the auth cookie is
 * always written the same way. @supabase/ssr defaults to secure: false; the site is
 * HTTPS-only, so mark the session cookie Secure so it can never travel over plain http
 * (SSL-strip, stale http:// bookmark). Off in dev, where `next dev` serves plain http.
 * httpOnly stays false (library default) -- the browser client must read the session.
 */
export const supabaseCookieOptions: CookieOptionsWithName = {
  path: '/',
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
};
