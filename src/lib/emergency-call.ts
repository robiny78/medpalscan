// Keep the OS handoff synchronous: Safari requires the original user gesture.
export function openEmergencyDialler(number: string) {
  if (!/^\d{3,6}$/.test(number)) return;
  window.location.href = `tel:${number}`;
}
export const EMERGENCY_REGION_KEY = "medscan-emergency-region";
export const DEFAULT_EMERGENCY_NUMBER = "995";

/** The number chosen in the red emergency bar, or Singapore's 995 when none is saved. */
export function savedEmergencyNumber(): string {
  try {
    const parsed = JSON.parse(localStorage.getItem(EMERGENCY_REGION_KEY) ?? "null") as { number?: string } | null;
    if (parsed?.number && /^\d{3,6}$/.test(parsed.number)) return parsed.number;
  } catch {
    /* fall through */
  }
  return DEFAULT_EMERGENCY_NUMBER;
}
