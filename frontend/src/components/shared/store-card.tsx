import Image from "next/image";
import Link from "next/link";
import type { TrendingStore } from "@/types";
import { resolveImageUrl } from "@/lib/image-url";
import {
  getStoreProductUrl,
  getStoreServiceUrl,
  getSubdomainLink,
} from "@/lib/domain";
import { MapPin, MessageCircle, Star, Store as StoreIcon } from "lucide-react";
import { VerifiedBadge } from "@/components/badges/verified-badge";

const PLAN_LABELS: Record<string, string> = {
  BASIC: "Basic",
  PREMIUM: "Premium",
  PROFESSIONAL: "Pro",
  ENTERPRISE: "Enterprise",
  ULTIMATE: "Ultimate",
};

interface StoreCardProps {
  store: TrendingStore;
}

/**
 * Kartu toko untuk section "Toko yang Sedang Laris": banner mini + logo,
 * badge terverifikasi/paket, subdomain, 3 thumbnail listing unggulan,
 * serta tombol "Kunjungi Toko" dan "Chat".
 */
export function StoreCard({ store }: StoreCardProps) {
  const storeUrl = getSubdomainLink(store.subdomain);
  const themeAccent = store.themeColor || "var(--color-primary)";
  const planLabel = store.subscriptionPlan
    ? PLAN_LABELS[store.subscriptionPlan]
    : undefined;
  const listings = store.listings ?? [];
  const chatUrl = `/dashboard/chat?openChat=true&tenantId=${store.id}${
    store.ownerId ? `&targetUserId=${store.ownerId}` : ""
  }`;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-ds-lg border border-[var(--ds-border-default)] bg-white shadow-ds-base transition-shadow duration-200 hover:shadow-ds-large">
      {/* Banner mini */}
      <div className="relative h-20 w-full overflow-hidden" style={{ background: themeAccent }}>
        {store.banner && (
          <Image
            src={resolveImageUrl(store.banner)}
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 320px"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
      </div>

      <div className="relative flex flex-1 flex-col px-4 pb-4">
        {/* Logo + badge */}
        <div className="-mt-7 flex items-end justify-between">
          <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-ds-md border-2 border-white bg-white shadow-ds-base">
            {store.logo ? (
              <Image
                src={resolveImageUrl(store.logo)}
                alt={store.name}
                width={56}
                height={56}
                className="h-full w-full object-cover"
              />
            ) : (
              <StoreIcon className="h-6 w-6 text-[var(--color-primary)]" />
            )}
          </div>
          {store.isVerified && planLabel && (
            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[rgb(var(--color-primary-rgb)/0.10)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary)]">
              {planLabel}
            </span>
          )}
        </div>

        {/* Nama + subdomain */}
        <div className="mt-2 flex items-center gap-1">
          <h3 className="truncate font-semibold text-[var(--ds-text-default)]">
            {store.name}
          </h3>
          <VerifiedBadge isVerified={store.isVerified} variant="compact" size="xs" />
        </div>
        <p className="truncate text-xs text-[var(--ds-text-secondary)]">
          {store.subdomain}.plazo.id
        </p>
        {store.city && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--ds-text-secondary)]">
            <MapPin className="h-3 w-3" />
            {store.city}
          </p>
        )}

        {/* Etalase mini: maks. 3 listing unggulan */}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {listings.length > 0 ? (
            listings.map((item) => (
              <Link
                key={`${item.type}-${item.id}`}
                href={
                  item.type === "PRODUCT"
                    ? getStoreProductUrl(store.subdomain, item.slug)
                    : getStoreServiceUrl(store.subdomain, item.slug)
                }
                title={item.name}
                className="group/thumb block overflow-hidden rounded-ds-sm border border-[var(--ds-border-default)]"
              >
                <div className="relative aspect-square bg-[var(--ds-bg-secondary)]">
                  {item.thumbnail ? (
                    <Image
                      src={resolveImageUrl(item.thumbnail)}
                      alt={item.name}
                      fill
                      className="object-cover transition-transform duration-200 group-hover/thumb:scale-105"
                      sizes="80px"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center px-1 text-center text-[10px] leading-tight text-[var(--ds-text-tertiary)]">
                      {item.type === "PRODUCT" ? "Produk" : "Jasa"}
                    </div>
                  )}
                </div>
              </Link>
            ))
          ) : (
            <div className="col-span-3 rounded-ds-sm border border-dashed border-[var(--ds-border-default)] py-4 text-center text-xs text-[var(--ds-text-secondary)]">
              Belum ada listing
            </div>
          )}
        </div>

        {/* Statistik ringkas */}
        <div className="mt-3 flex items-center gap-3 text-xs text-[var(--ds-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
            {store.rating.toFixed(1)}
          </span>
          <span>{store.productCount + store.serviceCount} listing</span>
          {store.totalOrders > 0 && <span>{store.totalOrders} pesanan</span>}
        </div>

        {/* Aksi */}
        <div className="mt-3 flex gap-2">
          <a
            href={storeUrl}
            className="flex-1 rounded-ds-md bg-[var(--color-primary)] px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-[var(--ds-primary-hover)]"
          >
            Kunjungi Toko
          </a>
          <Link
            href={chatUrl}
            className="inline-flex items-center justify-center gap-1 rounded-ds-md border border-[var(--ds-border-default)] px-3 py-2 text-xs font-semibold text-[var(--ds-text-default)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Chat
          </Link>
        </div>
      </div>
    </article>
  );
}
