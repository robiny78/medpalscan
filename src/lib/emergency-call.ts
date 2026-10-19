// Keep the OS handoff synchronous: Safari requires the original user gesture.
export function openEmergencyDialler(number: string) {
  if (!/^\d{3,6}$/.test(number)) return;
  window.location.href = `tel:${number}`;
}