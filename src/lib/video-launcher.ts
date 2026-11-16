// Click-to-chat only: the participant starts the video call inside WhatsApp.
// Do not attach medical records, account identifiers or prefilled messages.
export function createWhatsAppLink(value: string): string {
  const input = value.trim();
  if (!/^\+?[\d\s()-]+$/.test(input)) {
    throw new Error("Enter a WhatsApp phone number including its country code.");
  }
  const digits = input.replace(/[\s()+-]/g, "");
  if (!/^[1-9]\d{6,14}$/.test(digits)) {
    throw new Error("Enter a WhatsApp phone number including its country code, without a leading zero.");
  }
  return `https://wa.me/${digits}`;
}