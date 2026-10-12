import { test, expect } from '../fixtures/test-data.fixtures';
import { getE2ESupabaseAdminClient, createE2ESupabaseAnonClient } from '../support/supabaseAdminE2E';

/**
 * Regression coverage for pentest 2026-10-12 F1 (committee could mint admins) and the deeper
 * hole behind it: players_update_own_or_committee let any user PATCH their own players.role.
 * The API checks live in /api/admin/*; the DB-level checks rely on the
 * players_guard_privileged_columns trigger (supabase/migrations/20261012120000_*), so the
 * "direct REST" tests fail until that migration is applied to the test project.
 *
 * Uses throwaway accounts, never the shared test-committee/test-player logins, since a
 * failing guard here would mutate that account's role. Lives in e2e/public/ so it starts
 * anonymous and can log in as its own throwaway committee account.
 */

type Role = 'player' | 'committee' | 'admin';

async function createThrowawayAccount(
  runSlug: string,
  label: string,
  role: Role,
  registerCleanup: (fn: () => Promise<void>) => void,
) {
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

async function signedInClient(email: string, password: string) {
  const client = createE2ESupabaseAnonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Throwaway sign-in failed: ${error.message}`);
  return client;
}

async function roleOf(playerId: string) {
  const { data } = await getE2ESupabaseAdminClient().from('players').select('role').eq('id', playerId).single();
  return data?.role;
}

test('a player cannot promote themselves via a direct Supabase REST update', async ({ runSlug, registerCleanup }) => {
  const player = await createThrowawayAccount(runSlug, 'selfpromote', 'player', registerCleanup);
  const client = await signedInClient(player.email, player.password);

  const { error } = await client.from('players').update({ role: 'admin' }).eq('id', player.playerId);

  expect(error).not.toBeNull();
  expect(await roleOf(player.playerId)).toBe('player');
});

test('committee cannot promote anyone to admin directly, but can still promote to committee', async ({
  runSlug,
  registerCleanup,
}) => {
  const committee = await createThrowawayAccount(runSlug, 'committee', 'committee', registerCleanup);
  const target = await createThrowawayAccount(runSlug, 'target', 'player', registerCleanup);
  const client = await signedInClient(committee.email, committee.password);

  const { error: selfError } = await client.from('players').update({ role: 'admin' }).eq('id', committee.playerId);
  expect(selfError).not.toBeNull();
  expect(await roleOf(committee.playerId)).toBe('committee');

  const { error: otherError } = await client.from('players').update({ role: 'admin' }).eq('id', target.playerId);
  expect(otherError).not.toBeNull();
  expect(await roleOf(target.playerId)).toBe('player');

  const { error: committeeGrantError } = await client.from('players').update({ role: 'committee' }).eq('id', target.playerId);
  expect(committeeGrantError).toBeNull();
  expect(await roleOf(target.playerId)).toBe('committee');
});

test('committee cannot invite an admin or reset an admin password through the API', async ({
  page,
  runSlug,
  registerCleanup,
}) => {
  const supabase = getE2ESupabaseAdminClient();
  const committee = await createThrowawayAccount(runSlug, 'apicommittee', 'committee', registerCleanup);
  const admin = await createThrowawayAccount(runSlug, 'apiadmin', 'admin', registerCleanup);
  const inviteEmail = `${runSlug.toLowerCase()}-escalation@example.com`;

  registerCleanup(async () => {
    const { data: player } = await supabase.from('players').select('auth_user_id').eq('email', inviteEmail).maybeSingle();
    await supabase.from('players').delete().eq('email', inviteEmail);
    if (player?.auth_user_id) await supabase.auth.admin.deleteUser(player.auth_user_id);
  });

  await page.goto('/login');
  await page.getByLabel('Email').fill(committee.email);
  await page.getByLabel('Password').fill(committee.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  // The UI never offers Admin to committee...
  await page.goto('/admin/invite');
  await expect(page.getByLabel('Role').locator('option')).toHaveText(['Player', 'Committee']);

  // ...and the API refuses it even when called directly.
  const inviteResponse = await page.request.post('/api/admin/invite', {
    data: { email: inviteEmail, firstName: runSlug, lastName: 'Escalation', tempPassword: 'E2E-throwaway-1!', role: 'admin' },
  });
  expect(inviteResponse.status()).toBe(403);
  const { data: invited } = await supabase.from('players').select('id').eq('email', inviteEmail);
  expect(invited).toHaveLength(0);

  const resetResponse = await page.request.post('/api/admin/reset-password', {
    data: { email: admin.email, tempPassword: 'E2E-takeover-attempt-1!' },
  });
  expect(resetResponse.status()).toBe(403);
  // The admin's original password still works -- nothing was changed.
  await signedInClient(admin.email, admin.password);
});
