"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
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
import {
  buildMapsUrl,
  findDestinationByKeywords,
} from "@/lib/shipping-location";
import { getUserLocation, saveUserLocation } from "@/lib/user-location";

export type ShippingEstimateStatus =
  | "idle"
  | "locating"
  | "resolving"
  | "calculating"
  | "done"
  | "error";

export type ShippingEstimateSource = "gps" | "saved" | "profile" | "manual" | null;

export interface UseShippingEstimateOptions {
  /** ID produk yang diestimasi ongkirnya. Wajib agar estimasi dapat dihitung. */
  productId?: string;
  /** Jumlah produk (memengaruhi berat total). */
  quantity?: number;
  /**
   * Jalankan deteksi otomatis saat komponen dipasang. Memakai lokasi tersimpan
   * (hasil prompt login) atau GPS bila izin sudah diberikan sebelumnya.
   */
  autoDetect?: boolean;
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
  mapsUrl?: string,
): WhatsAppCheckoutShippingEstimate {
  return {
    courierName: data.cheapest.courierName,
    courierCode: data.cheapest.courierCode,
    service: data.cheapest.service,
    cost: data.cheapest.cost,
    etd: data.cheapest.etd,
    destinationLabel,
    weightGram: data.weightGram,
    mapsUrl,
  };
}

/**
 * Ambil pesan error dari body respons API. NestJS mengirim `message` berupa
 * string atau array string (hasil validasi DTO).
 */
function extractApiMessage(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const message = (data as { message?: unknown }).message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    const first = message.find((item) => typeof item === "string");
    return typeof first === "string" ? first : undefined;
  }
  return undefined;
}

/**
 * Hook estimasi ongkir otomatis via GPS.
 *
 * Alur deteksi: lokasi tersimpan (hasil prompt login) -> GPS -> reverse
 * geocoding -> lookup `destinationId` RajaOngkir -> hitung ongkir. Menyediakan
 * helper terpisah untuk fallback alamat profil maupun pemilihan kecamatan manual.
 */
export function useShippingEstimate({
  productId,
  quantity = 1,
  autoDetect = false,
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
      mapsUrl?: string,
    ): Promise<WhatsAppCheckoutShippingEstimate> => {
      if (!productId) {
        throw new ShippingEstimateError("NO_PRODUCT", "Produk tidak diketahui.");
      }

      // Jangan menembak API bila tujuan belum valid (mencegah HTTP 400).
      if (!Number.isInteger(destinationId) || destinationId <= 0) {
        const message =
          "Lokasi tujuan pengiriman belum ditentukan. Pilih kecamatan tujuan terlebih dahulu.";
        console.error("[shipping] estimasi dibatalkan:", message);
        setStatus("error");
        setError(message);
        setErrorCode("DESTINATION_REQUIRED");
        throw new ShippingEstimateError("DESTINATION_REQUIRED", message);
      }

      setStatus("calculating");
      try {
        const { data } = await shippingApi.estimateProduct({
          productId,
          destinationId,
          quantity,
        });
        const result = toCheckoutEstimate(data.data, destinationLabel, mapsUrl);
        setEstimate(result);
        setStatus("done");
        setError(null);
        setErrorCode(null);
        return result;
      } catch (err) {
        const backendMessage = axios.isAxiosError(err)
          ? extractApiMessage(err.response?.data)
          : undefined;
        const message =
          backendMessage ||
          (err instanceof Error && err.message
            ? err.message
            : "Gagal menghitung ongkir.");
        console.error("[shipping] gagal menghitung ongkir:", {
          status: axios.isAxiosError(err) ? err.response?.status : undefined,
          message: backendMessage,
        });
        setStatus("error");
        setError(message);
        setErrorCode("CALCULATE_FAILED");
        throw new ShippingEstimateError("CALCULATE_FAILED", message);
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

  /** Estimasi via ID destinasi dari alamat profil user (fallback lapis ketiga). */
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
   * Deteksi lokasi: pakai lokasi tersimpan lebih dulu (diisi saat prompt
   * setelah login), lalu GPS bila belum ada. Kemudian reverse geocoding ->
   * cari destinasi RajaOngkir -> hitung ongkir.
   */
  const estimateViaGps = useCallback(async (): Promise<WhatsAppCheckoutShippingEstimate> => {
    setError(null);
    setErrorCode(null);

    // Lapis 0: pakai lokasi tersimpan agar tidak meminta GPS berulang.
    const saved = getUserLocation();
    if (saved?.destinationId) {
      const savedCoords = { latitude: saved.latitude, longitude: saved.longitude };
      setCoords(savedCoords);
      setDestination({ id: saved.destinationId, label: saved.destinationLabel ?? "" });
      setSource("saved");
      return runEstimate(
        saved.destinationId,
        saved.destinationLabel ?? "",
        saved.mapsUrl ?? buildMapsUrl(savedCoords),
      );
    }

    // Lapis 1: ambil posisi via GPS (dipicu interaksi user).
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

    // Lapis 1b: reverse geocoding -> lookup destinasi RajaOngkir.
    let resolved: { destinationId: number; label: string };
    try {
      setStatus("resolving");
      const geo = await reverseGeocode(userCoords);
      const found = await findDestinationByKeywords(geo.keywordCandidates);
      if (!found?.id) {
        throw new GeolocationError(
          "POSITION_UNAVAILABLE",
          "Wilayah lokasi Anda belum terdaftar pada layanan ongkir.",
        );
      }
      resolved = { destinationId: found.id, label: found.label || geo.label };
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

    const mapsUrl = buildMapsUrl(userCoords);
    setDestination({ id: resolved.destinationId, label: resolved.label });
    setSource("gps");

    // Simpan hasil deteksi agar halaman lain sesi ini tidak meminta GPS ulang.
    saveUserLocation({
      latitude: userCoords.latitude,
      longitude: userCoords.longitude,
      destinationId: resolved.destinationId,
      destinationLabel: resolved.label,
      mapsUrl,
    });

    return runEstimate(resolved.destinationId, resolved.label, mapsUrl);
  }, [runEstimate]);

  // Deteksi otomatis saat halaman dibuka. Memakai lokasi tersimpan bila ada,
  // atau GPS hanya bila izin sudah diberikan (agar tidak memicu prompt berulang).
  const autoRanRef = useRef(false);
  useEffect(() => {
    if (!autoDetect || autoRanRef.current) return;
    autoRanRef.current = true;

    void (async () => {
      const saved = getUserLocation();
      if (!saved?.destinationId) {
        try {
          const permission = await navigator.permissions?.query({
            name: "geolocation" as PermissionName,
          });
          if (permission?.state !== "granted") return;
        } catch {
          return;
        }
      }
      try {
        await estimateViaGps();
      } catch {
        // Error sudah tercermin pada state hook (status/error).
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDetect]);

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
