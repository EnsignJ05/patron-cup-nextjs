-- Contact details for your own row, or for anyone if you're committee/admin. Column grants
-- can't vary by row, so this is how those reads survive 20261224120100. Additive: apply this
-- before deploying the code that calls it.
CREATE OR REPLACE FUNCTION public.get_player_contacts(p_player_ids uuid[] DEFAULT NULL)
RETURNS TABLE (player_id uuid, email text, phone text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.email::text, p.phone::text
  FROM public.players p
  WHERE (p_player_ids IS NULL OR p.id = ANY (p_player_ids))
    AND (p.auth_user_id = auth.uid() OR public.is_committee_or_admin());
$$;

REVOKE ALL ON FUNCTION public.get_player_contacts(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_player_contacts(uuid[]) TO authenticated, service_role;
