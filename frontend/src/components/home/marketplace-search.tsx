"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Search, TrendingUp, X } from "lucide-react";
import toast from "react-hot-toast";
import { CitySearchInput } from "@/components/ui/city-search-input";
import { marketplaceApi } from "@/services/marketplace.service";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from "@/lib/search-history";

type TabKey = "all" | "product" | "service" | "store";

const TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "product", label: "Produk" },
  { key: "service", label: "Jasa Vendor" },
  { key: "store", label: "Toko" },
];

interface MarketplaceSearchProps {
  popularTags?: string[];
}

/**
 * Search bar utama homepage: tab filter cepat + input kata kunci + kota + tag populer.
 * Semua/ Toko diarahkan ke /search, Produk ke /products, Jasa ke /services.
 */
export function MarketplaceSearch({ popularTags = [] }: MarketplaceSearchProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("all");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [popular, setPopular] = useState<string[]>(popularTags);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    setRecent(getRecentSearches());
    marketplaceApi
      .getPopularKeywords(8)
      .then((res) => {
        const list = res.data?.data;
        if (Array.isArray(list) && list.length > 0) setPopular(list);
      })
      .catch(() => {
        // fallback: pakai popularTags dari props
      });
  }, []);

  const buildHref = (keyword: string, tabKey: TabKey, cityName: string) => {
    const q = keyword.trim();
    const params = new URLSearchParams();
    if (q) {
      params.set(tabKey === "product" || tabKey === "service" ? "search" : "q", q);
    }
    if (cityName.trim()) params.set("city", cityName.trim());
    const qs = params.toString();
    const base =
      tabKey === "product"
        ? "/products"
        : tabKey === "service"
          ? "/services"
          : "/search";
    return qs ? `${base}?${qs}` : base;
  };

  const go = (keyword: string, tabKey: TabKey = tab, cityName: string = city) => {
    if (keyword.trim()) {
      addRecentSearch(keyword);
      setRecent(getRecentSearches());
    }
    router.push(buildHref(keyword, tabKey, cityName));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    // Cegah pencarian tanpa kata kunci maupun kota: tampilkan peringatan
    // alih-alih berpindah ke halaman kosong yang dulu memicu redirect ke login.
    if (!query.trim() && !city.trim()) {
      toast.error("Masukkan kata kunci atau pilih kota untuk mulai mencari");
      return;
    }
    go(query);
  };

  const handleClearRecent = () => {
    clearRecentSearches();
    setRecent([]);
  };

  return (
    <div className="w-full">
      {/* Tab filter cepat */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {TABS.map((item) => {
          const active = item.key === tab;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                go(query, item.key, city);
              }}
              aria-pressed={active}
              className={
                "rounded-ds-sm px-3 py-1.5 text-sm font-medium transition-colors " +
                (active
                  ? "bg-[var(--color-primary)] text-white shadow-ds-base"
                  : "bg-white/80 text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-default)]")
              }
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Input pencarian */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-1.5 rounded-ds-lg border border-[var(--ds-border-default)] bg-white p-1.5 shadow-ds-medium sm:flex-row sm:items-center"
        role="search"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Search className="ml-2 h-5 w-5 shrink-0 text-[var(--ds-text-secondary)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari produk, jasa, atau toko di Plazo..."
            aria-label="Kata kunci pencarian"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--ds-text-default)] placeholder:text-[var(--ds-text-tertiary)] focus:outline-none sm:text-base"
          />
        </div>
        <div className="hidden h-8 w-px shrink-0 bg-[var(--ds-border-default)] sm:block" />
        <CitySearchInput
          className="shrink-0 sm:w-52"
          inputClassName="border-0 bg-transparent focus:border-0 focus:ring-0"
          placeholder="Kota (opsional)"
          onSelect={(c) => setCity(c.name)}
          onSubmitKeyword={(k) => setCity(k)}
          onClear={() => setCity("")}
        />
        <button
          type="submit"
          className="shrink-0 rounded-ds-md bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--ds-primary-hover)] sm:px-6"
        >
          Cari
        </button>
      </form>

      {/* Riwayat pencarian terakhir (localStorage) */}
      {recent.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-[var(--ds-text-secondary)]">
            <Clock className="h-3.5 w-3.5" />
            Terakhir dicari:
          </span>
          {recent.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setQuery(term);
                go(term);
              }}
              className="rounded-full border border-[var(--ds-border-default)] bg-white px-2.5 py-1 font-medium text-[var(--ds-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
            >
              {term}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClearRecent}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-medium text-[var(--ds-text-tertiary)] transition-colors hover:text-[var(--ds-danger)]"
          >
            <X className="h-3.5 w-3.5" />
            Hapus
          </button>
        </div>
      )}

      {/* Tag pencarian populer */}
      {popular.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-[var(--ds-text-secondary)]">
            <TrendingUp className="h-3.5 w-3.5" />
            Populer:
          </span>
          {popular.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => go(tag)}
              className="rounded-full border border-[var(--ds-border-default)] bg-white px-2.5 py-1 font-medium text-[var(--ds-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
            >
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
