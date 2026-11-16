// Room links are bearer invitations, not MedPalScan caregiver permissions.
export function createVideoLink(): string {
  return `https://meet.jit.si/MedPalScan-${crypto.randomUUID()}`;
}

export function validateVideoLink(value: string): string {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.hostname !== "meet.jit.si" || url.port || url.username || url.password ||
        !/^\/[A-Za-z0-9_-]{8,200}$/.test(url.pathname) || url.search || url.hash) {
      throw new Error();
    }
    return url.href;
  } catch {
    throw new Error("Enter a Jitsi call link beginning with https://meet.jit.si/ and a room name.");
  }
}

export function videoInvite(url: string): string {
  return `Join my video call: ${validateVideoLink(url)}`;
}