"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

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
 * Search bar utama homepage: tab filter cepat + input kata kunci + tag populer.
 * Semua/ Toko diarahkan ke /search, Produk ke /products, Jasa ke /services.
 */
export function MarketplaceSearch({ popularTags = [] }: MarketplaceSearchProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("all");
  const [query, setQuery] = useState("");

  const buildHref = (keyword: string, tabKey: TabKey) => {
    const q = keyword.trim();
    const encoded = encodeURIComponent(q);
    if (tabKey === "product") return `/products${q ? `?search=${encoded}` : ""}`;
    if (tabKey === "service") return `/services${q ? `?search=${encoded}` : ""}`;
    return `/search${q ? `?q=${encoded}` : ""}`;
  };

  const go = (keyword: string, tabKey: TabKey = tab) => {
    router.push(buildHref(keyword, tabKey));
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
                go(query, item.key);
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
        onSubmit={(e) => {
          e.preventDefault();
          go(query);
        }}
        className="flex items-center gap-2 rounded-ds-lg border border-[var(--ds-border-default)] bg-white p-1.5 shadow-ds-medium"
        role="search"
      >
        <Search className="ml-2 h-5 w-5 shrink-0 text-[var(--ds-text-secondary)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari produk, jasa, atau toko di Plazo..."
          aria-label="Kata kunci pencarian"
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--ds-text-default)] placeholder:text-[var(--ds-text-tertiary)] focus:outline-none sm:text-base"
        />
        <button
          type="submit"
          className="shrink-0 rounded-ds-md bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--ds-primary-hover)] sm:px-6"
        >
          Cari
        </button>
      </form>

      {/* Tag pencarian populer */}
      {popularTags.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-[var(--ds-text-secondary)]">Populer:</span>
          {popularTags.map((tag) => (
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
