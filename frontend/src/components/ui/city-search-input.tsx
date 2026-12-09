"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import { locationApi, type CitySearchItem } from "@/services/region.service";

interface CitySearchInputProps {
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  initialValue?: string;
  onSelect: (city: CitySearchItem) => void;
  /** Dipanggil saat user menekan Enter tanpa memilih saran (pakai kata kunci mentah). */
  onSubmitKeyword?: (keyword: string) => void;
  onClear?: () => void;
}

/**
 * Input pencarian kota berbasis kata kunci dengan saran lintas provinsi.
 * Memakai endpoint /api/location/cities/search sehingga user tidak perlu
 * memilih provinsi terlebih dahulu.
 */
export function CitySearchInput({
  placeholder = "Cari kota...",
  className = "",
  inputClassName = "",
  initialValue = "",
  onSelect,
  onSubmitKeyword,
  onClear,
}: CitySearchInputProps) {
  const [query, setQuery] = useState(initialValue);
  const [results, setResults] = useState<CitySearchItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Tutup dropdown saat klik di luar.
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  // Debounce pencarian saat mengetik.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await locationApi.searchCities(q);
        setResults(Array.isArray(data?.data) ? data.data : []);
        setOpen(true);
      } catch {
        setResults([]);
        setOpen(false);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const choose = (item: CitySearchItem) => {
    setQuery(item.name);
    setOpen(false);
    setActiveIndex(-1);
    onSelect(item);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (open && results.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % results.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1));
        return;
      }
      if (e.key === "Enter" && activeIndex >= 0) {
        e.preventDefault();
        choose(results[activeIndex]);
        return;
      }
      if (e.key === "Escape") {
        setOpen(false);
        setActiveIndex(-1);
        return;
      }
    }
    if (e.key === "Enter" && activeIndex < 0) {
      const q = query.trim();
      if (q.length >= 2) {
        e.preventDefault();
        setOpen(false);
        onSubmitKeyword?.(q);
      }
    }
  };

  const clear = () => {
    setQuery("");
    setResults([]);
    setOpen(false);
    onClear?.();
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIndex(-1);
        }}
        onFocus={() => {
          if (results.length > 0) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label="Cari kota"
        className={
          "w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-8 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 " +
          inputClassName
        }
      />
      {query && (
        <button
          type="button"
          onClick={clear}
          aria-label="Hapus kota"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-xl">
          {loading && results.length === 0 && (
            <div className="px-4 py-3 text-sm text-gray-500">Mencari kota...</div>
          )}
          {!loading && results.length === 0 && (
            <div className="px-4 py-3 text-sm text-gray-500">
              Kota tidak ditemukan
            </div>
          )}
          {results.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => choose(item)}
              onMouseEnter={() => setActiveIndex(idx)}
              className={`flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors ${
                activeIndex === idx ? "bg-brand/5" : "hover:bg-brand/5"
              }`}
            >
              <Search className="h-4 w-4 shrink-0 text-gray-400" />
              <span className="min-w-0 flex-1 truncate text-sm text-gray-900">
                {item.name}
              </span>
              {item.province?.name && (
                <span className="shrink-0 text-xs text-gray-400">
                  {item.province.name}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
