BEGIN;

ALTER TABLE public.rooms
  DROP COLUMN IF EXISTS qr_token_hash;

DROP FUNCTION IF EXISTS public.claim_room_by_qr(text, text, text);
DROP FUNCTION IF EXISTS public.issue_room_qr(uuid, text);

CREATE OR REPLACE FUNCTION public.join_room(
  target_room_number text,
  guest_first_name text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_room public.rooms;
  v_guest_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sessione ospite non valida.';
  END IF;

  IF NULLIF(btrim(guest_first_name), '') IS NULL THEN
    RAISE EXCEPTION 'Inserisci il nome.';
  END IF;

  SELECT r.*
    INTO v_room
    FROM public.rooms r
    JOIN public.hotels h ON h.id = r.hotel_id
   WHERE h.slug = 'riviera-belvedere'
     AND r.room_number = btrim(target_room_number)
     AND r.is_occupied = true
   LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Camera non attiva. Rivolgiti alla reception.' USING ERRCODE = 'P0001';
  END IF;

  SELECT id INTO v_guest_id
    FROM public.guests
   WHERE user_id = v_user_id;

  IF v_guest_id IS NULL THEN
    INSERT INTO public.guests (user_id, first_name)
    VALUES (v_user_id, btrim(guest_first_name))
    RETURNING id INTO v_guest_id;
  ELSE
    UPDATE public.guests
       SET first_name = btrim(guest_first_name)
     WHERE id = v_guest_id;
  END IF;

  UPDATE public.room_guests
     SET active = false
   WHERE guest_id = v_guest_id
     AND active = true;

  UPDATE public.room_guests
     SET active = true,
         created_at = now()
   WHERE room_id = v_room.id
     AND guest_id = v_guest_id;

  IF NOT FOUND THEN
    INSERT INTO public.room_guests (room_id, guest_id, active)
    VALUES (v_room.id, v_guest_id, true);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_in_room(target_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hotel_id uuid;
BEGIN
  SELECT hotel_id INTO v_hotel_id
    FROM public.rooms
   WHERE id = target_room_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Camera non trovata.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.hotel_staff
     WHERE user_id = auth.uid()
       AND hotel_id = v_hotel_id
  ) THEN
    RAISE EXCEPTION 'Non autorizzato.';
  END IF;

  UPDATE public.rooms
     SET is_occupied = true
   WHERE id = target_room_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_out_room(target_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hotel_id uuid;
BEGIN
  SELECT hotel_id INTO v_hotel_id
    FROM public.rooms
   WHERE id = target_room_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Camera non trovata.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.hotel_staff
     WHERE user_id = auth.uid()
       AND hotel_id = v_hotel_id
  ) THEN
    RAISE EXCEPTION 'Non autorizzato.';
  END IF;

  UPDATE public.room_guests
     SET active = false
   WHERE room_id = target_room_id
     AND active = true;

  UPDATE public.rooms
     SET is_occupied = false
   WHERE id = target_room_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_guest_from_room(
  target_guest_id uuid,
  target_room_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hotel_id uuid;
BEGIN
  SELECT hotel_id INTO v_hotel_id
    FROM public.rooms
   WHERE id = target_room_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Camera non trovata.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.hotel_staff
     WHERE user_id = auth.uid()
       AND hotel_id = v_hotel_id
  ) THEN
    RAISE EXCEPTION 'Non autorizzato.';
  END IF;

  UPDATE public.room_guests
     SET active = false
   WHERE room_id = target_room_id
     AND guest_id = target_guest_id
     AND active = true;

  IF NOT EXISTS (
    SELECT 1 FROM public.room_guests
     WHERE room_id = target_room_id
       AND active = true
  ) THEN
    UPDATE public.rooms
       SET is_occupied = false
     WHERE id = target_room_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.join_room(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_in_room(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_out_room(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remove_guest_from_room(uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.join_room(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_room(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_out_room(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_guest_from_room(uuid, uuid) TO authenticated;

ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS guest_select_own_profile ON public.guests;
CREATE POLICY guest_select_own_profile
ON public.guests
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS guest_select_own_current_membership ON public.room_guests;
CREATE POLICY guest_select_own_current_membership
ON public.room_guests
FOR SELECT
TO authenticated
USING (
  active = true
  AND guest_id IN (
    SELECT id FROM public.guests WHERE user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS guest_select_own_current_room ON public.rooms;
CREATE POLICY guest_select_own_current_room
ON public.rooms
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
      FROM public.room_guests rg
      JOIN public.guests g ON g.id = rg.guest_id
     WHERE rg.room_id = public.rooms.id
       AND rg.active = true
       AND g.user_id = auth.uid()
  )
);

COMMIT;
