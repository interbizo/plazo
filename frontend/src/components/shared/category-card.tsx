import Link from "next/link";
import { Icon } from "@iconify/react";
import type { Category } from "@/types";

interface CategoryCardProps {
  category: Category;
}

/**
 * Kartu kategori ringkas untuk section "Kategori Paling Banyak Dicari".
 * Menampilkan ikon, nama, jumlah listing, dan badge pembeda Produk vs Jasa.
 */
export function CategoryCard({ category }: CategoryCardProps) {
  const isService = category.type === "SERVICE";
  const count =
    (category._count?.products ?? 0) + (category._count?.services ?? 0);
  const icon =
    category.icon ||
    (isService ? "mdi:briefcase-outline" : "mdi:shopping-outline");

  return (
    <Link
      href={`/kategori/${category.slug}`}
      className="group flex flex-col items-center gap-2 rounded-ds-lg border border-[var(--ds-border-default)] bg-white p-4 text-center shadow-ds-base transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgb(var(--color-primary-rgb)/0.4)] hover:shadow-ds-large"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-ds-md bg-[rgb(var(--color-primary-rgb)/0.10)] text-[var(--color-primary)] transition-transform duration-200 group-hover:scale-110">
        <Icon icon={icon} className="h-6 w-6" />
      </span>
      <span className="line-clamp-2 text-sm font-medium leading-tight text-[var(--ds-text-default)] group-hover:text-[var(--color-primary)]">
        {category.name}
      </span>
      <span className="text-[11px] text-[var(--ds-text-secondary)]">
        {count} listing
      </span>
      <span
        className={
          "rounded-full px-2 py-0.5 text-[10px] font-semibold " +
          (isService
            ? "bg-amber-50 text-amber-600"
            : "bg-[rgb(var(--color-primary-rgb)/0.10)] text-[var(--color-primary)]")
        }
      >
        {isService ? "Jasa Vendor" : "Produk"}
      </span>
    </Link>
  );
}
