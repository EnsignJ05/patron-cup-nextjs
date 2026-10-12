import { createBrowserClient } from '@supabase/ssr';
import { supabaseCookieOptions } from '@/lib/supabaseCookieOptions';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export function createSupabaseBrowserClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey, { cookieOptions: supabaseCookieOptions });
}
