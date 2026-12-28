export function cleanDisplayText(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/\u00C2\u00B7/g, "\u00B7")
    .replace(/\u00C2(?=\s|$|[^\x20-\x7E])/g, "")
    .replace(/\u00E2\u20AC[\u009C\u009D\u2013\u2014]/g, "-")
    .replace(/\uFFFD/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function formatRoomGuestBadge(
  room: string | null | undefined,
  guestName: string | null | undefined
): string {
  const cleanRoom = cleanDisplayText(room);
  const cleanGuest = cleanDisplayText(guestName);
  if (cleanRoom && cleanGuest) {
    return `${cleanRoom} \u00B7 ${cleanGuest}`;
  }
  return cleanRoom || cleanGuest;
}