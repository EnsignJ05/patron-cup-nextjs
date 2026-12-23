-- Pentest 2026-10-12, finding F1 (committee could mint admins) -- and the deeper hole behind
-- it: players_update_own_or_committee (H7) lets any authenticated user UPDATE their own
-- players row, and authenticated holds table-wide UPDATE, so a plain player could PATCH
-- /rest/v1/players with role = 'admin' and escalate without touching the app at all. The
-- same policy let committee set any row's role, including promoting themselves.
--
-- RLS can't compare OLD vs NEW per column, so a trigger enforces who may write the two
-- privilege-bearing columns. Rules mirror canAssignRole/canManageAccount in
-- src/lib/authConfig.ts:
--   * role: committee/admin may set 'player' or 'committee'; only admin may set 'admin' or
--     change the role of a row that is currently 'admin'. Players can't change roles at all.
--   * auth_user_id: only admin. Relinking a row is how an account inherits that row's role
--     (e.g. pointing an admin's row at your own login).
-- Trusted server-side writers (service_role via /api/admin/*, migrations, SECURITY DEFINER
-- functions) run as a role other than authenticated/anon and are not restricted.

CREATE OR REPLACE FUNCTION public.players_guard_privileged_columns() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' OR NEW.role IS DISTINCT FROM OLD.role THEN
    IF (NEW.role = 'admin' OR (TG_OP = 'UPDATE' AND OLD.role = 'admin')) THEN
      IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Only an admin can grant or change the admin role'
          USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.role IS DISTINCT FROM 'player' OR TG_OP = 'UPDATE' THEN
      IF NOT public.is_committee_or_admin() THEN
        RAISE EXCEPTION 'Not allowed to change player roles'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
     OR TG_OP = 'INSERT' AND NEW.auth_user_id IS NOT NULL THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only an admin can link a player to a login'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS players_guard_privileged_columns ON public.players;
CREATE TRIGGER players_guard_privileged_columns
  BEFORE INSERT OR UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.players_guard_privileged_columns();

-- F4 (avatar upload trusted the client MIME type): restrict the bucket to raster formats so
-- Storage itself rejects SVG/HTML/etc., including uploads made straight to the Storage API
-- with a user's own session (the storage policies allow that for their own folder),
-- bypassing /api/player/profile-image's server-side byte sniffing.
UPDATE storage.buckets
   SET allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp']
 WHERE id = 'avatars';
