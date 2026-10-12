import type { CookieOptionsWithName } from '@supabase/ssr';

function loadOptions(nodeEnv: string): CookieOptionsWithName {
  const original = process.env.NODE_ENV;
  (process.env as Record<string, string>).NODE_ENV = nodeEnv;
  try {
    let options: CookieOptionsWithName | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- isolateModules needs a sync re-import
      options = require('@/lib/supabaseCookieOptions').supabaseCookieOptions;
    });
    return options!;
  } finally {
    (process.env as Record<string, string>).NODE_ENV = original;
  }
}

describe('supabaseCookieOptions', () => {
  it('marks the session cookie Secure in production builds', () => {
    expect(loadOptions('production')).toMatchObject({ secure: true, sameSite: 'lax', path: '/' });
  });

  it('leaves Secure off for plain-http local dev', () => {
    expect(loadOptions('development').secure).toBe(false);
  });
});
