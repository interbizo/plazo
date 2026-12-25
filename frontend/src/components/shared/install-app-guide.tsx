"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Download, MonitorDown, MoreVertical, Smartphone, X } from "lucide-react";
import { useInstallPrompt } from "@/hooks/use-install-prompt";

const STORAGE_KEY = "plazo_install_guide_dismissed";

/** Mendeteksi perangkat mobile Android agar langkah manual lebih tepat. */
function isAndroidDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

/**
 * Kartu arahan "simpan & install" yang tampil hanya saat aplikasi dibuka dari
 * browser Chromium (Chrome/Edge) dan belum terpasang.
 * - Bila dialog install native tersedia, tampilkan tombol "Pasang Sekarang".
 * - Bila tidak, tampilkan langkah manual sesuai platform.
 */
export function InstallAppGuide() {
  const { canPrompt, isInstalled, isChromium, promptInstall } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(true);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    setIsAndroid(isAndroidDevice());
    setDismissed(localStorage.getItem(STORAGE_KEY) === "true");
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(STORAGE_KEY, "true");
  };

  const handleInstall = async () => {
    setIsInstalling(true);
    try {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        toast.success("Aplikasi Plazo berhasil dipasang");
        setDismissed(true);
      }
    } catch {
      toast.error("Gagal memasang aplikasi");
    } finally {
      setIsInstalling(false);
    }
  };

  // Hanya tampil di Chromium, belum terpasang, dan belum ditutup pengguna.
  if (dismissed || isInstalled || !isChromium) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[9998] sm:right-auto sm:w-96">
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
            <Download className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900">
              Pasang Aplikasi Plazo
            </p>
            <p className="mt-0.5 text-xs text-gray-500">
              Akses Plazo lebih cepat langsung dari layar utama perangkat Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup arahan install"
            className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {canPrompt ? (
          <button
            type="button"
            onClick={handleInstall}
            disabled={isInstalling}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {isInstalling ? "Memproses..." : "Pasang Sekarang"}
          </button>
        ) : (
          <div className="mt-3 space-y-2 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
            {isAndroid ? (
              <p className="flex items-start gap-2">
                <MoreVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                <span>
                  Buka menu <span className="font-medium">⋮</span> di Chrome, lalu
                  pilih <span className="font-medium">Tambahkan ke layar utama</span>.
                </span>
              </p>
            ) : (
              <>
                <p className="flex items-start gap-2">
                  <MonitorDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span>
                    Klik ikon <span className="font-medium">Instal</span> di kanan
                    address bar, atau buka menu <span className="font-medium">⋮</span>{" "}
                    &gt; <span className="font-medium">Simpan dan bagikan</span> &gt;{" "}
                    <span className="font-medium">Instal halaman sebagai aplikasi</span>.
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span>
                    Di Android: menu <span className="font-medium">⋮</span> &gt;{" "}
                    <span className="font-medium">Tambahkan ke layar utama</span>.
                  </span>
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
