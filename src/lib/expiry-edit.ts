/** Parts of an expiry date as chosen by the user. Day is optional because many labels print only month and year. */
export type ExpiryParts = { year: number; month: number; day: number | null };

/** Splits a saved expiry ("YYYY-MM-DD" or "YYYY-MM") into parts, or null when missing/unreadable. */
export function parseExpiry(expiry: string | null | undefined): ExpiryParts | null {
  const m = expiry?.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  if (!m) return null;
  const parts = { year: Number(m[1]), month: Number(m[2]), day: m[3] ? Number(m[3]) : null };
  return formatExpiry(parts) ? parts : null;
}

/** Builds the stored expiry string, or null when the chosen date does not exist (e.g. 31 February). */
export function formatExpiry({ year, month, day }: ExpiryParts): string | null {
  if (!Number.isInteger(year) || year < 1990 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  const mm = String(month).padStart(2, "0");
  if (day === null) return `${year}-${mm}`;
  const lastDay = new Date(year, month, 0).getDate();
  if (!Number.isInteger(day) || day < 1 || day > lastDay) return null;
  return `${year}-${mm}-${String(day).padStart(2, "0")}`;
}

/** Plain-language display of a saved expiry, e.g. "5 March 2027" or "March 2027 (end of month)". */
export function describeExpiry(expiry: string | null | undefined): string {
  const p = parseExpiry(expiry);
  if (!p) return expiry ? expiry : "Not set";
  const month = new Date(2000, p.month - 1, 1).toLocaleString("en-GB", { month: "long" });
  return p.day === null ? `${month} ${p.year} (end of month)` : `${p.day} ${month} ${p.year}`;
}
