import type { SupabaseClient } from '@supabase/supabase-js';

export interface PlayerContact {
  player_id: string;
  email: string;
  phone: string | null;
}

/**
 * The only way a signed-in user reads email/phone: the database returns your own row, or
 * any row for committee/admin. Omit `playerIds` for every row you're allowed to see.
 */
export async function fetchPlayerContacts(supabase: SupabaseClient, playerIds?: string[]) {
  const { data, error } = await supabase.rpc('get_player_contacts', { p_player_ids: playerIds ?? null });
  return { data: (data ?? []) as PlayerContact[], error };
}

export function withContacts<T extends { id: string }>(players: T[], contacts: PlayerContact[]) {
  const byId = new Map(contacts.map((contact) => [contact.player_id, contact]));
  return players.map((player) => ({
    ...player,
    email: byId.get(player.id)?.email ?? '',
    phone: byId.get(player.id)?.phone ?? null,
  }));
}
