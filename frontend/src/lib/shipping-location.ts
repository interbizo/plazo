import { shippingApi, type ShippingDestination } from "@/services/shipping.service";
import { GeolocationError, reverseGeocode, type GeoCoords } from "@/lib/geolocation";

/** Bangun link Google Maps dari koordinat user. */
export function buildMapsUrl(coords: GeoCoords): string {
  return `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`;
}

/**
 * Cari tujuan RajaOngkir dari daftar kandidat kata kunci (hasil reverse
 * geocoding). Mengembalikan hasil pertama yang cocok atau `null`.
 */
export async function findDestinationByKeywords(
  keywordCandidates: string[],
): Promise<ShippingDestination | null> {
  for (const keyword of keywordCandidates) {
    if (!keyword || keyword.length < 3) continue;
    try {
      const { data } = await shippingApi.searchDestinations(keyword, 10);
      const first = data.data?.[0];
      if (first?.id) return first;
    } catch {
      // Abaikan kandidat ini, lanjut ke kandidat berikutnya.
    }
  }
  return null;
}

/**
 * Ubah koordinat GPS menjadi tujuan pengiriman RajaOngkir lengkap dengan label.
 * Melempar error bila wilayah tidak dapat dikenali atau tidak terdaftar.
 */
export async function resolveDestinationFromCoords(
  coords: GeoCoords,
): Promise<ShippingDestination> {
  const geo = await reverseGeocode(coords);
  const destination = await findDestinationByKeywords(geo.keywordCandidates);
  if (!destination) {
    throw new GeolocationError(
      "POSITION_UNAVAILABLE",
      "Wilayah lokasi Anda belum terdaftar pada layanan ongkir.",
    );
  }
  return { ...destination, label: destination.label || geo.label };
}
