"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, LayoutGrid } from "lucide-react";
import type { Category, Product, Service } from "@/types";
import { ProductCard } from "@/components/shared/product-card";
import { ServiceCard } from "@/components/shared/service-card";

interface CategoryBrowseClientProps {
  slug: string;
  category: Category | null;
  products: Product[];
  services: Service[];
}

export function CategoryBrowseClient({
  slug,
  category,
  products,
  services,
}: CategoryBrowseClientProps) {
  const [tab, setTab] = useState<"products" | "services">(
    products.length === 0 && services.length > 0 ? "services" : "products",
  );

  const name = category?.name || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const items = tab === "products" ? products : services;

  return (
    <div className="bg-[var(--ds-bg-secondary)]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1 text-xs text-[var(--ds-text-secondary)]">
          <Link href="/" className="hover:text-[var(--color-primary)]">
            Beranda
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="font-medium text-[var(--ds-text-default)]">{name}</span>
        </nav>

        {/* Header */}
        <div className="mt-4 flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-ds-md bg-[rgb(var(--color-primary-rgb)/0.10)] text-[var(--color-primary)]">
            <LayoutGrid className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[var(--ds-text-default)]">
              {name}
            </h1>
            {category?.description && (
              <p className="mt-1 max-w-2xl text-sm text-[var(--ds-text-secondary)]">
                {category.description}
              </p>
            )}
          </div>
        </div>

        {/* Tab switcher */}
        {(products.length > 0 || services.length > 0) && (
          <div className="mt-6 inline-flex rounded-ds-md border border-[var(--ds-border-default)] bg-white p-1">
            <button
              type="button"
              onClick={() => setTab("products")}
              aria-pressed={tab === "products"}
              className={
                "rounded-ds-sm px-4 py-1.5 text-sm font-medium transition-colors " +
                (tab === "products"
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--ds-text-secondary)]")
              }
            >
              Produk ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("services")}
              aria-pressed={tab === "services"}
              className={
                "rounded-ds-sm px-4 py-1.5 text-sm font-medium transition-colors " +
                (tab === "services"
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--ds-text-secondary)]")
              }
            >
              Jasa Vendor ({services.length})
            </button>
          </div>
        )}

        {/* Grid listing */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {tab === "products"
            ? products.map((product) => <ProductCard key={product.id} product={product} />)
            : services.map((service) => <ServiceCard key={service.id} service={service} />)}
          {items.length === 0 && (
            <div className="col-span-full rounded-ds-lg border border-dashed border-[var(--ds-border-default)] bg-white py-16 text-center">
              <p className="font-medium text-[var(--ds-text-default)]">
                Belum ada {tab === "products" ? "produk" : "jasa"} pada kategori ini.
              </p>
              <Link
                href="/products"
                className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-primary)] hover:underline"
              >
                Lihat semua produk
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
