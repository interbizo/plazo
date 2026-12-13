// Riwayat pencarian disimpan di localStorage (per-browser), bukan di server.
const SEARCH_HISTORY_KEY = "plazo.search_history";
const MAX_HISTORY = 8;

export function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string => typeof item === "string" && item.trim().length > 0,
    );
  } catch {
    return [];
  }
}

export function addRecentSearch(term: string): void {
  if (typeof window === "undefined") return;
  const value = term.trim();
  if (!value) return;
  try {
    const current = getRecentSearches().filter(
      (item) => item.toLowerCase() !== value.toLowerCase(),
    );
    const next = [value, ...current].slice(0, MAX_HISTORY);
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // abaikan bila localStorage tidak tersedia
  }
}

export function clearRecentSearches(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch {
    // abaikan bila localStorage tidak tersedia
  }
}
