"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Event `beforeinstallprompt` belum masuk ke lib.dom resmi, sehingga tipenya
 * dideklarasikan manual di sini agar `prompt()` dan `userChoice` bisa dipakai.
 */
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt: () => Promise<void>;
}

/**
 * Mendeteksi browser berbasis Chromium (Chrome/Edge) di desktop maupun Android.
 * Chrome iOS (CriOS) TIDAK mendukung `beforeinstallprompt`, sehingga
 * dikecualikan agar arahan manual yang ditampilkan tetap relevan.
 */
function detectChromiumBrowser(): boolean {
  if (typeof navigator === "undefined") return false;

  const ua = navigator.userAgent;
  const isIosChromium = /CriOS|EdgiOS|FxiOS/.test(ua);
  const isChromium = /Chrome|Chromium|Edg\//.test(ua);

  return isChromium && !isIosChromium;
}

/** Memeriksa apakah aplikasi sedang dibuka sebagai PWA terpasang. */
function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;

  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Mengelola alur "Add to Home Screen" / install PWA.
 * - `canPrompt`: browser menyediakan dialog install native.
 * - `isInstalled`: aplikasi sudah terpasang (display-mode standalone).
 * - `isChromium`: browser berbasis Chromium (Chrome/Edge) terdeteksi.
 * - `promptInstall()`: memicu dialog install native.
 */
export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isChromium, setIsChromium] = useState(false);

  useEffect(() => {
    setIsInstalled(detectStandalone());
    setIsChromium(detectChromiumBrowser());

    const handleBeforeInstall = (event: Event) => {
      // Cegah banner mini bawaan browser agar UI kita yang mengontrol alur.
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayChange = () => setIsInstalled(detectStandalone());

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    mediaQuery.addEventListener?.("change", handleDisplayChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      mediaQuery.removeEventListener?.("change", handleDisplayChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return "unavailable" as const;

    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;

    if (choice.outcome === "accepted") setIsInstalled(true);
    setDeferredPrompt(null);

    return choice.outcome;
  }, [deferredPrompt]);

  return {
    canPrompt: Boolean(deferredPrompt),
    isInstalled,
    isChromium,
    promptInstall,
  };
}
