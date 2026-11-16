export type PhoneContact = { tel?: string[] };
export type PhoneContactsManager = {
  select: (properties: string[], options: { multiple: boolean }) => Promise<PhoneContact[]>;
};

// Read only telephone numbers chosen by the user, never the address book.
export function getPhoneContacts(): PhoneContactsManager | undefined {
  if (typeof window === "undefined" || !window.isSecureContext || window.top !== window.self) return;
  const manager = (navigator as Navigator & { contacts?: PhoneContactsManager }).contacts;
  return typeof manager?.select === "function" ? manager : undefined;
}

export function contactPhoneNumbers(contacts: PhoneContact[]): string[] {
  return [...new Set((contacts[0]?.tel ?? []).filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim()))];
}