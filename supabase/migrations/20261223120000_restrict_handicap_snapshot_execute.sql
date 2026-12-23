-- snapshot_match_player_handicaps is an internal helper: SECURITY DEFINER, with no caller check.
-- Not granting it was not enough, since Postgres grants execute to PUBLIC on new functions and
-- Supabase's default privileges grant it to anon and authenticated. Its only callers
-- (start_match_scorecard, set_match_scorecard_format) run as the owner, so they keep working.
REVOKE EXECUTE ON FUNCTION public.snapshot_match_player_handicaps(uuid, numeric)
  FROM PUBLIC, anon, authenticated;
