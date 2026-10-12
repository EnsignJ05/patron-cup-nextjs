import { test, expect } from '../fixtures/test-data.fixtures';
import { getE2ESupabaseAdminClient } from '../support/supabaseAdminE2E';

/**
 * Covers priority item #12: profile image upload, the only Storage-bucket write path in the
 * app (POST /api/player/profile-image -> Supabase Storage 'avatars' bucket, then
 * players.profile_image_url). Uses a disposable throwaway player account logged in through
 * the real UI, never the shared test-player@example.com account, since this mutates
 * account-level profile state.
 *
 * Files are constructed in-memory (setInputFiles accepts a buffer directly, no fixture file
 * on disk needed) -- the route sniffs the leading magic bytes but never decodes pixel data,
 * so a PNG signature plus filler is enough to exercise its validation paths.
 *
 * Lives in e2e/public/, not e2e/player/, for the same reason as change-password.spec.ts:
 * the player-* projects' storageState is already an authenticated test-player@example.com
 * session, which would redirect away from /login before this test's own throwaway-account
 * login could run. The public-* projects start anonymous, which this needs.
 */

test('rejects an oversized file and a non-image file client-side, then accepts a valid small image', async ({
  page,
  runSlug,
  registerCleanup,
}) => {
  const supabase = getE2ESupabaseAdminClient();
  const email = `${runSlug.toLowerCase()}-avatar@example.com`;
  const password = 'E2E-throwaway-avatar-password-1!';

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) throw new Error(`Failed to create throwaway auth user: ${createError?.message}`);
  const authUserId = created.user.id;

  const { error: playerError } = await supabase.from('players').insert({
    auth_user_id: authUserId,
    email,
    first_name: runSlug,
    last_name: 'Avatar Candidate',
    role: 'player',
    is_active: true,
  });
  if (playerError) {
    await supabase.auth.admin.deleteUser(authUserId);
    throw new Error(`Failed to create throwaway player row: ${playerError.message}`);
  }

  registerCleanup(async () => {
    const { data: objects } = await supabase.storage.from('avatars').list(authUserId);
    if (objects && objects.length > 0) {
      await supabase.storage.from('avatars').remove(objects.map((o) => `${authUserId}/${o.name}`));
    }
    await supabase.from('players').delete().eq('auth_user_id', authUserId);
    await supabase.auth.admin.deleteUser(authUserId);
  });

  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  const fileInput = page.locator('input[type="file"]');

  // Oversized: rejected client-side before any upload attempt.
  await fileInput.setInputFiles({
    name: 'too-big.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(600 * 1024, 1),
  });
  await expect(page.getByText('Image size must be less than 500KB')).toBeVisible();

  // Wrong type: also rejected client-side.
  await fileInput.setInputFiles({
    name: 'not-an-image.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('definitely not an image'),
  });
  await expect(page.getByText('Please select a PNG, JPEG, or WebP image')).toBeVisible();

  // Pentest 2026-10-12 F4: an SVG (script-capable) that lies about its type passes the
  // client-side check, but the server sniffs the actual bytes and refuses it.
  await fileInput.setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
  });
  await expect(page.getByText('Image must be a PNG, JPEG, or WebP file')).toBeVisible();

  const { data: playerBefore } = await supabase.from('players').select('profile_image_url').eq('auth_user_id', authUserId).single();
  expect(playerBefore?.profile_image_url).toBeNull();

  // Valid: small PNG -- accepted and actually persisted. Needs real PNG magic bytes now that
  // the server sniffs content; pixel data is never decoded, so the rest can be anything.
  await fileInput.setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]),
  });
  await expect(page.getByText('Profile picture updated!')).toBeVisible();

  const { data: playerAfter } = await supabase.from('players').select('profile_image_url').eq('auth_user_id', authUserId).single();
  expect(playerAfter?.profile_image_url).toContain('/avatars/');
  expect(playerAfter?.profile_image_url).toContain(authUserId);

  const { data: objectsAfter } = await supabase.storage.from('avatars').list(authUserId);
  expect(objectsAfter?.length).toBeGreaterThan(0);

  await expect(page.locator('img[alt*="Avatar Candidate"]')).toBeVisible();
});
