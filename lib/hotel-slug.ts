const DEFAULT_HOTEL_SLUG = 'riviera-belvedere';

export function getActiveHotelSlug(): string {
  if (typeof window === 'undefined') return DEFAULT_HOTEL_SLUG;

  // 1. Parametro URL: https://tuosito.it/?hotel=hotel-roma
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('hotel')?.trim().toLowerCase();
  if (fromQuery) return fromQuery;

  // 2. Variabile d'ambiente (se imposti un deploy dedicato per un singolo hotel)
  const fromEnv = process.env.NEXT_PUBLIC_DEFAULT_HOTEL_SLUG?.trim().toLowerCase();
  if (fromEnv) return fromEnv;

  // 3. Fallback predefinito
  return DEFAULT_HOTEL_SLUG;
}