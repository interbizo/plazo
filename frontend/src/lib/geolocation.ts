/**
 * Helper geolokasi & reverse geocoding untuk fitur "Estimasi Ongkir Otomatis via GPS".
 *
 * Alur: `getCurrentPosition()` (wajib dipicu interaksi user) -> `reverseGeocode()`
 * untuk mengubah koordinat menjadi kandidat kata kunci wilayah, lalu kandidat
 * tersebut dipakai untuk mencari `destinationId` RajaOngkir.
 *
 * Hasil reverse geocoding di-cache di `sessionStorage` (per ~100m) agar tidak
 * memanggil layanan eksternal berulang kali (rate-limit / spam) selama sesi.
 */

export interface GeoCoords {
  latitude: number;
  longitude: number;
}

export type GeoErrorCode =
  | "UNSUPPORTED"
  | "PERMISSION_DENIED"
  | "POSITION_UNAVAILABLE"
  | "TIMEOUT"
  | "UNKNOWN";

/** Error geolokasi dengan kode yang mudah diterjemahkan ke pesan UI. */
export class GeolocationError extends Error {
  readonly code: GeoErrorCode;

  constructor(code: GeoErrorCode, message: string) {
    super(message);
    this.name = "GeolocationError";
    this.code = code;
  }
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== "undefined" && "geolocation" in navigator;
}

/**
 * Ambil posisi user. HARUS dipanggil dari interaksi user (mis. klik tombol)
 * agar tidak diblokir browser.
 */
export function getCurrentPosition(options?: PositionOptions): Promise<GeoCoords> {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject(new GeolocationError("UNSUPPORTED", "Perangkat tidak mendukung deteksi lokasi."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            reject(new GeolocationError("PERMISSION_DENIED", "Izin lokasi ditolak."));
            break;
          case error.POSITION_UNAVAILABLE:
            reject(
              new GeolocationError("POSITION_UNAVAILABLE", "Lokasi tidak dapat diakses."),
            );
            break;
          case error.TIMEOUT:
            reject(new GeolocationError("TIMEOUT", "Deteksi lokasi melebihi batas waktu."));
            break;
          default:
            reject(new GeolocationError("UNKNOWN", "Gagal mendeteksi lokasi."));
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 5 * 60 * 1000,
        ...options,
      },
    );
  });
}

export interface ReverseGeocodeResult {
  /** Kandidat kata kunci wilayah, urut dari paling spesifik (kode pos) ke umum. */
  keywordCandidates: string[];
  /** Label wilayah yang enak dibaca (untuk pesan WhatsApp). */
  label: string;
  province?: string;
  city?: string;
  district?: string;
  village?: string;
  postcode?: string;
}

interface BigDataCloudResponse {
  city?: string;
  locality?: string;
  postcode?: string;
  principalSubdivision?: string;
  localityInfo?: {
    administrative?: Array<{ name?: string; adminLevel?: number }>;
  };
}

interface NominatimResponse {
  display_name?: string;
  address?: {
    postcode?: string;
    suburb?: string;
    village?: string;
    city_district?: string;
    county?: string;
    city?: string;
    town?: string;
    municipality?: string;
    state?: string;
  };
}

const REVERSE_CACHE_PREFIX = "shipping:reverse:";

/** Kunci cache dibulatkan ~100m agar koordinat yang mirip berbagi cache. */
function reverseCacheKey(coords: GeoCoords): string {
  return `${REVERSE_CACHE_PREFIX}${coords.latitude.toFixed(3)},${coords.longitude.toFixed(3)}`;
}

function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } })
    .finally(() => clearTimeout(timer));
}

function buildKeywordCandidates(input: {
  postcode?: string;
  village?: string;
  district?: string;
  city?: string;
  province?: string;
}): string[] {
  const parts: string[] = [];
  const add = (value?: string) => {
    const trimmed = value?.trim();
    if (!trimmed) return;
    const normalized = trimmed.replace(/\s+/g, " ");
    if (!parts.includes(normalized)) parts.push(normalized);
  };

  // Kode pos paling presisi untuk pencocokan tujuan RajaOngkir.
  add(input.postcode);
  // Tingkat kelurahan/desa + kota.
  add([input.village, input.city].filter(Boolean).join(", "));
  // Kecamatan + kota.
  add([input.district, input.city].filter(Boolean).join(", "));
  // Kota saja.
  add(input.city);
  // Kota + provinsi.
  add([input.city, input.province].filter(Boolean).join(", "));
  // Provinsi saja sebagai fallback terakhir.
  add(input.province);

  return parts;
}

function toResult(input: {
  postcode?: string;
  village?: string;
  district?: string;
  city?: string;
  province?: string;
}): ReverseGeocodeResult | null {
  const keywordCandidates = buildKeywordCandidates(input);
  if (keywordCandidates.length === 0) return null;

  const label = [input.village, input.district, input.city, input.province]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");

  return {
    keywordCandidates,
    label: label || keywordCandidates[0],
    province: input.province,
    city: input.city,
    district: input.district,
    village: input.village,
    postcode: input.postcode,
  };
}

async function reverseGeocodeBigDataCloud(
  coords: GeoCoords,
): Promise<ReverseGeocodeResult | null> {
  const url =
    `https://api.bigdatacloud.net/data/reverse-geocode-client` +
    `?latitude=${coords.latitude}&longitude=${coords.longitude}&localityLanguage=id`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) return null;

  const data = (await response.json()) as BigDataCloudResponse;
  const admin = data.localityInfo?.administrative ?? [];
  // administrative biasanya terurut dari level terbesar ke terkecil.
  const names = admin
    .map((item) => item.name?.trim())
    .filter((name): name is string => Boolean(name));

  const village = data.locality?.trim() || names[names.length - 1];
  const district = names.length >= 2 ? names[names.length - 2] : undefined;

  return toResult({
    postcode: data.postcode?.trim(),
    village,
    district,
    city: data.city?.trim(),
    province: data.principalSubdivision?.trim(),
  });
}

async function reverseGeocodeNominatim(
  coords: GeoCoords,
): Promise<ReverseGeocodeResult | null> {
  const url =
    `https://nominatim.openstreetmap.org/reverse` +
    `?format=jsonv2&lat=${coords.latitude}&lon=${coords.longitude}&accept-language=id&zoom=18`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) return null;

  const data = (await response.json()) as NominatimResponse;
  const address = data.address ?? {};
  const city = address.city || address.town || address.municipality || address.county;

  return toResult({
    postcode: address.postcode?.trim(),
    village: address.village?.trim() || address.suburb?.trim(),
    district: address.city_district?.trim(),
    city: city?.trim(),
    province: address.state?.trim(),
  });
}

/**
 * Ubah koordinat menjadi kandidat kata kunci wilayah. Mencoba BigDataCloud lebih
 * dulu, lalu Nominatim (OpenStreetMap) sebagai fallback. Hasil di-cache per sesi.
 */
export async function reverseGeocode(coords: GeoCoords): Promise<ReverseGeocodeResult> {
  if (typeof window !== "undefined") {
    const cached = window.sessionStorage.getItem(reverseCacheKey(coords));
    if (cached) {
      try {
        return JSON.parse(cached) as ReverseGeocodeResult;
      } catch {
        window.sessionStorage.removeItem(reverseCacheKey(coords));
      }
    }
  }

  let result: ReverseGeocodeResult | null = null;
  try {
    result = await reverseGeocodeBigDataCloud(coords);
  } catch {
    // Abaikan, lanjut ke fallback Nominatim.
  }

  if (!result) {
    try {
      result = await reverseGeocodeNominatim(coords);
    } catch {
      // Abaikan, akan dilempar sebagai error di bawah.
    }
  }

  if (!result) {
    throw new GeolocationError(
      "POSITION_UNAVAILABLE",
      "Wilayah lokasi Anda tidak dapat dikenali.",
    );
  }

  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(reverseCacheKey(coords), JSON.stringify(result));
  }
  return result;
}
