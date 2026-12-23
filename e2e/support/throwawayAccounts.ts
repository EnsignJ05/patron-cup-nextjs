import type { SupabaseClient } from '@supabase/supabase-js';
import { getE2ESupabaseAdminClient, createE2ESupabaseAnonClient } from './supabaseAdminE2E';

export type Role = 'player' | 'committee' | 'admin';

export type ThrowawayAccount = {
  email: string;
  password: string;
  authUserId: string;
  playerId: string;
};

/**
 * Creates an auth user + linked players row for one test, registering cleanup immediately.
 * Specs that probe permissions use these instead of the shared test-* logins, since a broken
 * guard would otherwise mutate an account every other spec depends on.
 */
export async function createThrowawayAccount(
  runSlug: string,
  label: string,
  role: Role,
  registerCleanup: (fn: () => Promise<void>) => void,
): Promise<ThrowawayAccount> {
  const supabase = getE2ESupabaseAdminClient();
  const email = `${runSlug.toLowerCase()}-${label}@example.com`;
  const password = `E2E-throwaway-${label}-password-1!`;

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) throw new Error(`Failed to create throwaway auth user: ${createError?.message}`);
  const authUserId = created.user.id;

  const { data: player, error: playerError } = await supabase
    .from('players')
    .insert({ auth_user_id: authUserId, email, first_name: runSlug, last_name: label, role, is_active: true })
    .select('id')
    .single();
  if (playerError || !player) {
    await supabase.auth.admin.deleteUser(authUserId);
    throw new Error(`Failed to create throwaway player row: ${playerError?.message}`);
  }

  registerCleanup(async () => {
    await supabase.from('players').delete().eq('auth_user_id', authUserId);
    await supabase.auth.admin.deleteUser(authUserId);
  });

  return { email, password, authUserId, playerId: player.id as string };
}

/** A fresh anon-key client signed in as the given account, the same way the native app signs in. */
export async function signedInClient(email: string, password: string): Promise<SupabaseClient> {
  const client = createE2ESupabaseAnonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Throwaway sign-in failed: ${error.message}`);
  return client;
}

/** Signs in and returns the client plus its access token, for calling API routes with `Authorization: Bearer`. */
export async function signInForAccessToken(email: string, password: string) {
  const client = await signedInClient(email, password);
  const { data } = await client.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error('Signed in but no access token was issued');
  return { client, accessToken };
}
