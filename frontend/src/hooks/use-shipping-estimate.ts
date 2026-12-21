"use client";

import { useCallback, useState } from "react";
import {
  shippingApi,
  type ProductShippingEstimate,
  type ShippingDestination,
} from "@/services/shipping.service";
import type { WhatsAppCheckoutShippingEstimate } from "@/lib/whatsapp-checkout";
import {
  GeolocationError,
  getCurrentPosition,
  reverseGeocode,
  type GeoCoords,
} from "@/lib/geolocation";

export type ShippingEstimateStatus =
  | "idle"
  | "locating"
  | "resolving"
  | "calculating"
  | "done"
  | "error";

export type ShippingEstimateSource = "gps" | "profile" | "manual" | null;

export interface UseShippingEstimateOptions {
  /** ID produk yang diestimasi ongkirnya. Wajib agar estimasi dapat dihitung. */
  productId?: string;
  /** Jumlah produk (memengaruhi berat total). */
  quantity?: number;
}

/** Error API/shipping dengan kode yang dapat dibedakan oleh pemanggil. */
export class ShippingEstimateError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ShippingEstimateError";
    this.code = code;
  }
}

function toCheckoutEstimate(
  data: ProductShippingEstimate,
  destinationLabel: string,
): WhatsAppCheckoutShippingEstimate {
  return {
    courierName: data.cheapest.courierName,
    courierCode: data.cheapest.courierCode,
    service: data.cheapest.service,
    cost: data.cheapest.cost,
    etd: data.cheapest.etd,
    destinationLabel,
    weightGram: data.weightGram,
  };
}

/**
 * Hook estimasi ongkir otomatis via GPS.
 *
 * Alur deteksi: GPS -> reverse geocoding -> lookup `destinationId` RajaOngkir
 * -> hitung ongkir. Menyediakan helper terpisah untuk fallback alamat profil
 * maupun pemilihan kecamatan manual.
 */
export function useShippingEstimate({
  productId,
  quantity = 1,
}: UseShippingEstimateOptions) {
  const [status, setStatus] = useState<ShippingEstimateStatus>("idle");
  const [estimate, setEstimate] =
    useState<WhatsAppCheckoutShippingEstimate | null>(null);
  const [destination, setDestination] = useState<ShippingDestination | null>(null);
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [source, setSource] = useState<ShippingEstimateSource>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const runEstimate = useCallback(
    async (
      destinationId: number,
      destinationLabel: string,
    ): Promise<WhatsAppCheckoutShippingEstimate> => {
      if (!productId) {
        throw new ShippingEstimateError("NO_PRODUCT", "Produk tidak diketahui.");
      }

      setStatus("calculating");
      try {
        const { data } = await shippingApi.estimateProduct({
          productId,
          destinationId,
          quantity,
        });
        const result = toCheckoutEstimate(data.data, destinationLabel);
        setEstimate(result);
        setStatus("done");
        setError(null);
        setErrorCode(null);
        return result;
      } catch (err) {
        setStatus("error");
        setError("Gagal menghitung ongkir.");
        setErrorCode("CALCULATE_FAILED");
        throw new ShippingEstimateError(
          "CALCULATE_FAILED",
          err instanceof Error ? err.message : "Gagal menghitung ongkir.",
        );
      }
    },
    [productId, quantity],
  );

  /** Estimasi via destinasi terpilih (dipakai fallback manual/kecamatan). */
  const estimateFromDestination = useCallback(
    async (dest: ShippingDestination) => {
      setDestination(dest);
      setSource("manual");
      return runEstimate(dest.id, dest.label);
    },
    [runEstimate],
  );

  /** Estimasi via ID destinasi dari alamat profil user (fallback lapis kedua). */
  const estimateViaProfile = useCallback(
    async (destinationId: number, destinationLabel: string) => {
      setSource("profile");
      try {
        return await runEstimate(destinationId, destinationLabel);
      } catch (err) {
        if (err instanceof ShippingEstimateError) throw err;
        throw new ShippingEstimateError("PROFILE_FAILED", "Gagal menghitung ongkir alamat profil.");
      }
    },
    [runEstimate],
  );

  /**
   * Deteksi via GPS: ambil posisi -> reverse geocoding -> cari destinasi
   * RajaOngkir -> hitung ongkir. Melempar `GeolocationError` bila izin ditolak
   * atau lokasi tidak terdeteksi, dan `ShippingEstimateError` bila tujuan tidak
   * ditemukan.
   */
  const estimateViaGps = useCallback(async (): Promise<WhatsAppCheckoutShippingEstimate> => {
    setError(null);
    setErrorCode(null);

    let userCoords: GeoCoords;
    try {
      setStatus("locating");
      userCoords = await getCurrentPosition();
      setCoords(userCoords);
    } catch (err) {
      const geoError =
        err instanceof GeolocationError
          ? err
          : new GeolocationError("UNKNOWN", "Gagal mendeteksi lokasi.");
      setStatus("error");
      setError(
        geoError.code === "PERMISSION_DENIED"
          ? "Izin lokasi ditolak."
          : "Lokasi tidak terdeteksi.",
      );
      setErrorCode(geoError.code);
      throw geoError;
    }

    let resolved: { destinationId: number; label: string };
    try {
      setStatus("resolving");
      const geo = await reverseGeocode(userCoords);
      resolved = await resolveDestinationId(geo.keywordCandidates, geo.label);
    } catch (err) {
      setStatus("error");
      if (err instanceof GeolocationError) {
        setError(err.message);
        setErrorCode(err.code);
        throw err;
      }
      setError("Wilayah lokasi Anda belum terdaftar pada layanan ongkir.");
      setErrorCode("DESTINATION_NOT_FOUND");
      throw new ShippingEstimateError(
        "DESTINATION_NOT_FOUND",
        "Tujuan ongkir tidak ditemukan.",
      );
    }

    setDestination({ id: resolved.destinationId, label: resolved.label });
    setSource("gps");
    return runEstimate(resolved.destinationId, resolved.label);
  }, [runEstimate]);

  const reset = useCallback(() => {
    setStatus("idle");
    setEstimate(null);
    setDestination(null);
    setCoords(null);
    setSource(null);
    setError(null);
    setErrorCode(null);
  }, []);

  return {
    status,
    isLoading: status === "locating" || status === "resolving" || status === "calculating",
    estimate,
    destination,
    coords,
    source,
    error,
    errorCode,
    estimateViaGps,
    estimateViaProfile,
    estimateFromDestination,
    reset,
  };
}

/**
 * Cari `destinationId` RajaOngkir dari kandidat kata kunci hasil reverse
 * geocoding. Mencoba kandidat satu per satu hingga ada yang cocok.
 */
async function resolveDestinationId(
  keywordCandidates: string[],
  fallbackLabel: string,
): Promise<{ destinationId: number; label: string }> {
  for (const keyword of keywordCandidates) {
    if (!keyword || keyword.length < 3) continue;
    try {
      const { data } = await shippingApi.searchDestinations(keyword, 10);
      const first = data.data?.[0];
      if (first?.id) {
        return { destinationId: first.id, label: first.label || fallbackLabel };
      }
    } catch {
      // Abaikan kandidat ini, coba kandidat berikutnya.
    }
  }

  throw new ShippingEstimateError(
    "DESTINATION_NOT_FOUND",
    "Tujuan ongkir tidak ditemukan dari lokasi GPS.",
  );
}
