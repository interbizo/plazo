/**
 * Build a set of candidate phone number formats for database lookups.
 *
 * Phone numbers are stored in the DB in whatever format the user typed during
 * registration (registration only strips spaces/dashes, it does NOT normalize
 * the country-code prefix). So the same real number may be stored as
 * `0812xxx`, `62812xxx`, or `+62812xxx`.
 *
 * When a user later enters the number in a different format (e.g. registered
 * with `0812...` but types `62812...` on the OTP page), a direct equality
 * lookup fails and the UI reports "nomor tidak terdaftar". Searching against
 * all plausible variants fixes that without a data migration.
 */
export function buildPhoneCandidates(input: string): string[] {
  const trimmed = (input || "").trim();
  if (!trimmed) return [];

  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return [trimmed];

  // Local (national) portion without any country-code prefix.
  const local = digits.startsWith("62")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? digits.slice(1)
      : digits;

  const candidates = new Set<string>();
  candidates.add(trimmed);
  if (local) {
    candidates.add(`0${local}`);
    candidates.add(`62${local}`);
    candidates.add(`+62${local}`);
  }
  return Array.from(candidates);
}
