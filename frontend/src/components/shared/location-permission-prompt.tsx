"use client";

import { useCallback, useEffect, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth.store";
import {
  GeolocationError,
  getCurrentPosition,
  isGeolocationSupported,
} from "@/lib/geolocation";
import {
  buildMapsUrl,
  resolveDestinationFromCoords,
} from "@/lib/shipping-location";
import {
  dismissLocationPrompt,
  getUserLocation,
  isLocationPromptDismissed,
  saveUserLocation,
} from "@/lib/user-location";

/**
 * Prompt izin lokasi setelah login.
 *
 * Muncul sekali per sesi untuk user terautentikasi. Saat user menekan "Izinkan
 * Lokasi" (interaksi user wajib agar browser tidak memblokir), posisi dibaca
 * dari perangkat, dicocokkan ke tujuan ongkir, lalu disimpan agar halaman
 * produk tidak perlu meminta GPS berulang kali.
 */
export function LocationPermissionPrompt() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isAuthLoading = useAuthStore((s) => s.isLoading);
  const [isOpen, setIsOpen] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      setIsOpen(false);
      return;
    }
    // Jangan tanya lagi bila lokasi sudah tersimpan, sudah ditutup, atau
    // perangkat tidak mendukung geolokasi.
    if (getUserLocation() || isLocationPromptDismissed() || !isGeolocationSupported()) {
      return;
    }
    setIsOpen(true);
  }, [isAuthenticated, isAuthLoading]);

  const handleAllow = useCallback(async () => {
    setIsRequesting(true);
    try {
      const coords = await getCurrentPosition();
      const destination = await resolveDestinationFromCoords(coords);
      saveUserLocation({
        latitude: coords.latitude,
        longitude: coords.longitude,
        destinationId: destination.id,
        destinationLabel: destination.label,
        mapsUrl: buildMapsUrl(coords),
      });
      toast.success("Lokasi tersimpan. Estimasi ongkir akan otomatis terisi.");
      setIsOpen(false);
    } catch (err) {
      const denied =
        err instanceof GeolocationError && err.code === "PERMISSION_DENIED";
      toast.error(
        denied
          ? "Izin lokasi ditolak. Anda tetap bisa memilih kecamatan manual saat checkout."
          : "Lokasi tidak terdeteksi. Anda tetap bisa memilih kecamatan manual saat checkout.",
      );
    } finally {
      setIsRequesting(false);
    }
  }, []);

  const handleLater = useCallback(() => {
    dismissLocationPrompt();
    setIsOpen(false);
  }, []);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleLater}
      title="Izinkan Akses Lokasi"
      description="Plazo memakai lokasi Anda untuk menghitung estimasi ongkir otomatis saat checkout."
      size="sm"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Lokasi hanya dibaca dari perangkat Anda saat tombol di bawah ditekan,
            lalu dipakai untuk mengisi tujuan ongkir. Anda bisa menolak dan memilih
            kecamatan manual nanti.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={handleLater} disabled={isRequesting}>
            Nanti saja
          </Button>
          <Button onClick={handleAllow} isLoading={isRequesting}>
            <LocateFixed className="mr-2 h-4 w-4" />
            Izinkan Lokasi
          </Button>
        </div>
      </div>
    </Modal>
  );
}
