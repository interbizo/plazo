/**
 * Penyimpanan lokasi user di level sesi (sessionStorage).
 *
 * Diisi saat user menyetujui akses lokasi (mis. lewat prompt setelah login),
 * lalu dibaca ulang oleh `useShippingEstimate` agar tidak memicu permintaan
 * GPS berulang kali selama sesi berlangsung.
 */

export interface SavedUserLocation {
  latitude: number;
  longitude: number;
  /** ID tujuan RajaOngkir hasil reverse geocoding (opsional). */
  destinationId?: number;
  /** Label tujuan yang enak dibaca (opsional). */
  destinationLabel?: string;
  /** Link Google Maps lokasi user (opsional). */
  mapsUrl?: string;
  savedAt: number;
}

const LOCATION_KEY = "plazo:user-location";
const DISMISS_KEY = "plazo:location-prompt-dismissed";
/** Lokasi dianggap kedaluwarsa setelah 12 jam. */
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export function saveUserLocation(location: Omit<SavedUserLocation, "savedAt">): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      LOCATION_KEY,
      JSON.stringify({ ...location, savedAt: Date.now() } satisfies SavedUserLocation),
    );
  } catch {
    // Abaikan kegagalan storage (mode privat / kuota penuh).
  }
}

export function getUserLocation(): SavedUserLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedUserLocation;
    if (!parsed || !Number.isFinite(parsed.latitude) || !Number.isFinite(parsed.longitude)) {
      return null;
    }
    if (parsed.savedAt && Date.now() - parsed.savedAt > MAX_AGE_MS) {
      window.sessionStorage.removeItem(LOCATION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearUserLocation(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(LOCATION_KEY);
}

export function isLocationPromptDismissed(): boolean {
  if (typeof window === "undefined") return true;
  return window.sessionStorage.getItem(DISMISS_KEY) === "1";
}

export function dismissLocationPrompt(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(DISMISS_KEY, "1");
}

export function resetLocationPromptDismissed(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(DISMISS_KEY);
}
