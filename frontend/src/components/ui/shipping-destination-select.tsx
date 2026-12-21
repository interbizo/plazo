"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import {
  shippingApi,
  type ShippingDestination,
} from "@/services/shipping.service";

interface ShippingDestinationSelectProps {
  /** ID tujuan terpilih (ditampilkan sebagai label saat input tidak difokus). */
  value?: number | null;
  /** Label tujuan terpilih yang ditampilkan pada input. */
  selectedLabel?: string;
  onSelect: (destination: ShippingDestination) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  hasError?: boolean;
  debounceMs?: number;
}

/**
 * Combobox pencarian tujuan pengiriman (RajaOngkir Komerce) dengan pencarian
 * asinkron ke `GET /api/shipping/destinations`. Dipakai untuk memilih lokasi
 * asal toko maupun tujuan manual pembeli.
 */
export function ShippingDestinationSelect({
  value,
  selectedLabel,
  onSelect,
  placeholder = "Cari kecamatan/kota...",
  searchPlaceholder = "Ketik nama kecamatan, kota, atau kode pos...",
  emptyText = "Tidak ada lokasi yang cocok",
  disabled = false,
  hasError = false,
  debounceMs = 400,
}: ShippingDestinationSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ShippingDestination[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);

  // Tutup dropdown saat klik di luar.
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  // Pencarian asinkron dengan debounce & proteksi respons usang.
  useEffect(() => {
    if (!open) return;
    const keyword = query.trim();
    if (keyword.length < 3) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    const currentId = ++requestIdRef.current;
    setLoading(true);
    const timer = setTimeout(() => {
      shippingApi
        .searchDestinations(keyword, 8)
        .then(({ data }) => {
          if (requestIdRef.current !== currentId) return;
          setResults(Array.isArray(data.data) ? data.data : []);
          setError(null);
        })
        .catch(() => {
          if (requestIdRef.current !== currentId) return;
          setResults([]);
          setError("Gagal memuat lokasi. Coba lagi.");
        })
        .finally(() => {
          if (requestIdRef.current === currentId) setLoading(false);
        });
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [open, query, debounceMs]);

  const select = (destination: ShippingDestination) => {
    onSelect(destination);
    setOpen(false);
    setQuery("");
  };

  const displayedValue = open ? query : selectedLabel || "";
  const triggerClass = [
    "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm focus:outline-none focus:ring-1",
    hasError
      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
      : "border-gray-300 focus:border-blue-500 focus:ring-blue-500",
    disabled ? "cursor-not-allowed bg-gray-50 text-gray-400" : "bg-white text-gray-900",
  ].join(" ");

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          value={displayedValue}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          disabled={disabled}
          placeholder={placeholder}
          className={`${triggerClass} pl-9`}
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-gray-400" />
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-xl">
          <div className="border-b border-gray-100 px-3 py-2 text-xs text-gray-400">
            {searchPlaceholder}
          </div>
          {query.trim().length < 3 ? (
            <div className="px-4 py-3 text-sm text-gray-500">
              Ketik minimal 3 karakter untuk mencari.
            </div>
          ) : loading ? (
            <div className="px-4 py-3 text-sm text-gray-500">Mencari lokasi...</div>
          ) : error ? (
            <div className="px-4 py-3 text-sm text-red-600">{error}</div>
          ) : results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-gray-500">{emptyText}</div>
          ) : (
            results.map((destination) => {
              const isSelected = destination.id === value;
              return (
                <button
                  key={destination.id}
                  type="button"
                  onClick={() => select(destination)}
                  className={`flex w-full items-start gap-2 px-4 py-2 text-left text-sm ${
                    isSelected ? "bg-blue-50 font-medium text-blue-700" : "hover:bg-gray-50"
                  }`}
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="min-w-0">
                    <span className="block truncate text-gray-900">{destination.label}</span>
                    {destination.zipCode && (
                      <span className="block text-xs text-gray-400">
                        Kode pos {destination.zipCode}
                      </span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
