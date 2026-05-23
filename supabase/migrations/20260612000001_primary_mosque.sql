-- Add `primary_mosque_id` to profiles. When a user joins multiple mosques,
-- this determines which one's prayer/iqamah/events surface on Home.
--
-- Nullable: a user with no joined mosques (or hasn't picked one yet) falls
-- back to device-location calculated prayer times in the app.
--
-- ON DELETE SET NULL so that when a mosque is deleted or the user leaves
-- their primary mosque, the column resets rather than orphaning.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS primary_mosque_id uuid
    REFERENCES public.mosques(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS profiles_primary_mosque_id_idx
  ON public.profiles(primary_mosque_id)
  WHERE primary_mosque_id IS NOT NULL;

-- When a user leaves a mosque, also clear the primary pointer if it was that one.
-- (FK ON DELETE handles mosque-deleted; this trigger handles membership-removed.)
CREATE OR REPLACE FUNCTION public.clear_primary_mosque_on_leave()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
     SET primary_mosque_id = NULL
   WHERE id = OLD.user_id
     AND primary_mosque_id = OLD.mosque_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS clear_primary_mosque_on_leave_trg ON public.mosque_members;
CREATE TRIGGER clear_primary_mosque_on_leave_trg
  AFTER DELETE ON public.mosque_members
  FOR EACH ROW
  EXECUTE FUNCTION public.clear_primary_mosque_on_leave();
