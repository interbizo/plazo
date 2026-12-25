"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type TourPlacement = "right" | "left" | "top" | "bottom";

export type TourStep = {
  /** Selector CSS elemen sasaran, biasanya memakai atribut data-tour. */
  target: string;
  title: string;
  description: string;
  placement?: TourPlacement;
};

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOOLTIP_WIDTH = 320;
const MARGIN = 14;
const EDGE = 12;

/** Mengambil elemen pertama yang cocok dan benar-benar terlihat di viewport. */
function getVisibleTarget(selector: string): HTMLElement | null {
  if (typeof document === "undefined") return null;

  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return node;
  }
  return null;
}

/**
 * Tur panduan ringan tanpa dependensi eksternal:
 * menyorot elemen sasaran [data-tour] satu per satu dengan overlay gelap,
 * lalu menampilkan tooltip berisi langkah navigasi.
 */
export function ProductTour({
  steps,
  open,
  onClose,
}: {
  steps: TourStep[];
  open: boolean;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  // Filter hanya langkah yang elemennya tersedia di DOM saat tur dibuka.
  const activeSteps = useMemo(() => {
    if (!open || typeof document === "undefined") return [];
    return steps.filter((step) => Boolean(getVisibleTarget(step.target)));
  }, [open, steps]);

  const measure = useCallback(() => {
    const step = activeSteps[index];
    if (!step) {
      setRect(null);
      return;
    }
    const element = getVisibleTarget(step.target);
    if (!element) {
      setRect(null);
      return;
    }
    const r = element.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [activeSteps, index]);

  // Reset ke langkah pertama setiap kali tur dibuka.
  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  // Perbarui ukuran viewport agar tooltip tetap di dalam layar.
  useEffect(() => {
    if (!open) return;
    const sync = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [open]);

  // Gulir elemen sasaran ke tengah lalu ukur ulang posisinya.
  useEffect(() => {
    if (!open) return;
    const step = activeSteps[index];
    if (step) {
      getVisibleTarget(step.target)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "nearest",
      });
    }
    const timer = window.setTimeout(measure, 220);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, index, activeSteps, measure]);

  // Navigasi lewat keyboard.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") {
        setIndex((value) => Math.min(value + 1, Math.max(activeSteps.length - 1, 0)));
      }
      if (event.key === "ArrowLeft") {
        setIndex((value) => Math.max(value - 1, 0));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, activeSteps.length, onClose]);

  if (!open || !rect) return null;

  const step = activeSteps[index];
  if (!step) return null;

  const isLast = index >= activeSteps.length - 1;
  const isSmallScreen = viewport.width < 640;

  // Hitung posisi tooltip berdasarkan placement dan tepi viewport.
  const placement: TourPlacement =
    step.placement ?? (rect.left > viewport.width / 2 ? "left" : "right");

  let top = rect.top;
  let left = rect.left + rect.width + MARGIN;
  let translateY = 0;

  if (placement === "left") left = rect.left - TOOLTIP_WIDTH - MARGIN;
  if (placement === "bottom") {
    left = rect.left;
    top = rect.top + rect.height + MARGIN;
  }
  if (placement === "top") {
    left = rect.left;
    top = rect.top - MARGIN;
    translateY = -100;
  }

  left = Math.min(Math.max(left, EDGE), Math.max(viewport.width - TOOLTIP_WIDTH - EDGE, EDGE));
  top = Math.min(Math.max(top, EDGE), Math.max(viewport.height - EDGE, EDGE));

  // Pada layar kecil, pusatkan tooltip di bagian bawah layar.
  if (isSmallScreen) {
    left = EDGE;
    top = viewport.height - EDGE;
    translateY = -100;
  }

  return (
    <div className="fixed inset-0 z-[9999]" role="dialog" aria-modal="true">
      {/* Lapisan gelap di sekitar elemen sasaran (spotlight). */}
      <div
        className="pointer-events-none fixed rounded-lg ring-2 ring-emerald-400 transition-all duration-200"
        style={{
          top: rect.top - 6,
          left: rect.left - 6,
          width: rect.width + 12,
          height: rect.height + 12,
          boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.72)",
        }}
      />

      <div
        className="fixed rounded-xl border border-gray-200 bg-white p-4 shadow-2xl"
        style={{
          top,
          left,
          width: isSmallScreen ? undefined : TOOLTIP_WIDTH,
          right: isSmallScreen ? EDGE : undefined,
          transform: translateY ? `translateY(${translateY}%)` : undefined,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">
              Panduan {index + 1}/{activeSteps.length}
            </p>
            <h3 className="mt-0.5 text-sm font-bold text-gray-900">{step.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          {step.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-gray-500 transition-colors hover:text-gray-700"
          >
            Lewati
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIndex((value) => Math.max(value - 1, 0))}
              disabled={index === 0}
              className="flex items-center justify-center rounded-lg border border-gray-200 p-1.5 text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-40"
              aria-label="Langkah sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                isLast ? onClose() : setIndex((value) => value + 1)
              }
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              {isLast ? "Selesai" : "Lanjut"}
              {!isLast && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
