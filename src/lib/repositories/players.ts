import type { SupabaseClient } from '@supabase/supabase-js';
import type { PlayerRole } from '@/types/database';
import { fetchPlayerContacts, withContacts } from './playerContacts';

export async function fetchPlayerRoleByAuthUserId(supabase: SupabaseClient, userId: string) {
  return supabase
    .from('players')
    .select('role')
    .eq('auth_user_id', userId)
    .single<{ role: PlayerRole }>();
}

export async function fetchPlayerProfileByAuthUserId(supabase: SupabaseClient, userId: string) {
  const { data: player, error } = await supabase
    .from('players')
    .select('id, first_name, last_name, current_handicap, ghin_number, ghin_club, role, profile_image_url')
    .eq('auth_user_id', userId)
    .single();
  if (error || !player) return { data: null, error };

  const contacts = await fetchPlayerContacts(supabase, [player.id]);
  return { data: withContacts([player], contacts.data)[0], error: contacts.error };
}
