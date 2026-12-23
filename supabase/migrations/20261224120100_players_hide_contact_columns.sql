-- Stop every signed-in player reading every player's email and phone. Apply only after the
-- code using get_player_contacts is deployed: select('*') on players fails from here on.
-- A new players column needs its own grant here and in MEMBER_PLAYER_SELECT.
REVOKE SELECT ON public.players FROM authenticated;
GRANT SELECT (
  id, auth_user_id, first_name, last_name, city, state, country, current_handicap,
  profile_image_url, bio, role, is_active, created_at, updated_at, ghin_number, ghin_club
) ON public.players TO authenticated;
