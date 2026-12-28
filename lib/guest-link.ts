import { createClient } from '@supabase/supabase-js';

export interface LinkedGuestResult {
  guestId: string;
  roomId: string;
  hotelId: string;
  hotelName: string;
  city: string;
}

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey);
}

export async function linkGuestOnServer(params: {
  hotelSlug: string;
  roomNumber: string;
  guestName: string;
}): Promise<LinkedGuestResult | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const cleanRoom = params.roomNumber.trim();
  const cleanName = params.guestName.trim();
  const cleanSlug = params.hotelSlug.trim() || 'riviera-belvedere';

  if (!cleanRoom || !cleanName) return null;

  const { data, error } = await supabase.rpc('link_guest_to_room', {
    p_hotel_slug: cleanSlug,
    p_room_number: cleanRoom,
    p_guest_name: cleanName,
  });

  if (error || !Array.isArray(data) || data.length === 0) return null;

  const row = data[0] as {
    guest_id?: string;
    room_id?: string;
    hotel_id?: string;
    hotel_name?: string;
    city?: string;
  };

  if (!row.guest_id || !row.room_id || !row.hotel_id) return null;

  return {
    guestId: String(row.guest_id),
    roomId: String(row.room_id),
    hotelId: String(row.hotel_id),
    hotelName: String(row.hotel_name ?? ''),
    city: String(row.city ?? ''),
  };
}