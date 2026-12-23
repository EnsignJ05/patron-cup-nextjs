import { test, expect } from '../fixtures/test-data.fixtures';
import { createThrowawayAccount, signedInClient } from '../support/throwawayAccounts';

/**
 * Email and phone are not member-readable columns (20261224120100). They come only from the
 * get_player_contacts RPC: your own row, or any row for committee/admin.
 */
const PERMISSION_DENIED = '42501';

test("a player cannot read contact columns directly, their own or anyone else's", async ({ runSlug, registerCleanup }) => {
  const player = await createThrowawayAccount(runSlug, 'contactdirect', 'player', registerCleanup);
  const client = await signedInClient(player.email, player.password);

  for (const columns of ['email', 'phone', '*']) {
    const { error } = await client.from('players').select(columns);
    expect(error?.code, `select ${columns}`).toBe(PERMISSION_DENIED);
  }
  const { error } = await client.from('players').select('id, first_name, role, auth_user_id');
  expect(error).toBeNull();
});

test('the contacts function returns only your own row to a player, and others to committee', async ({
  runSlug,
  registerCleanup,
}) => {
  const player = await createThrowawayAccount(runSlug, 'contactown', 'player', registerCleanup);
  const committee = await createThrowawayAccount(runSlug, 'contactcommittee', 'committee', registerCleanup);
  const asPlayer = await signedInClient(player.email, player.password);
  const asCommittee = await signedInClient(committee.email, committee.password);
  const ids = [player.playerId, committee.playerId];

  const own = await asPlayer.rpc('get_player_contacts', { p_player_ids: ids });
  expect(own.error).toBeNull();
  expect(own.data).toEqual([expect.objectContaining({ player_id: player.playerId, email: player.email })]);

  const all = await asCommittee.rpc('get_player_contacts', { p_player_ids: ids });
  expect(all.error).toBeNull();
  expect(all.data).toHaveLength(2);
});
