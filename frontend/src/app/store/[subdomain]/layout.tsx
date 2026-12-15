import { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "@/lib/server-api";
import { StorefrontFooter } from "@/components/storefront/footer";
import { getMainSiteUrl, getStoreCanonicalUrl } from "@/lib/domain";
import { resolveImageUrl } from "@/lib/image-url";

interface StoreLayoutProps {
  children: ReactNode;
  params: Promise<{ subdomain: string }>;
}

const MAX_DESCRIPTION_LENGTH = 160;

/** Hapus tag HTML agar deskripsi aman dipakai di metadata/JSON-LD. */
function stripHtml(input?: string): string {
  return (input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(input: string, max: number): string {
  if (input.length <= max) return input;
  return `${input.slice(0, max - 1).trimEnd()}…`;
}

/** Ubah path gambar menjadi URL absolut (untuk OG image & JSON-LD). */
function toAbsoluteImageUrl(url?: string | null): string | undefined {
  const resolved = resolveImageUrl(url || "");
  if (!resolved) return undefined;
  if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
    return resolved;
  }
  return `${getMainSiteUrl()}${resolved.startsWith("/") ? "" : "/"}${resolved}`;
}

/** Ambil data toko (server-side). Mengembalikan null bila gagal / toko tidak ada. */
async function fetchStore(subdomain: string): Promise<any | null> {
  try {
    const response = await serverApi.getStorefront(subdomain);
    return response?.store || response || null;
  } catch {
    return null;
  }
}

/** Toko boleh diindeks hanya jika aktif dan memakai paket berbayar. */
function isIndexable(store: any): boolean {
  const isPaid = Boolean(
    store?.subscriptionPlan && store.subscriptionPlan !== "FREE",
  );
  return Boolean(store?.isActive) && isPaid;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subdomain: string }>;
}): Promise<Metadata> {
  const { subdomain } = await params;
  const store = await fetchStore(subdomain);

  if (!store) {
    return {
      title: "Toko Tidak Ditemukan - Plazo",
      robots: { index: false, follow: false },
    };
  }

  const canonical = getStoreCanonicalUrl(subdomain);
  const descriptionSource =
    store.metaDescription || store.description || store.tagline;
  const description = descriptionSource
    ? truncate(stripHtml(descriptionSource), MAX_DESCRIPTION_LENGTH)
    : `Kunjungi ${store.name} di Plazo Marketplace. Temukan produk dan jasa terbaik dari toko online terpercaya.`;
  const keywords = store.metaKeywords
    ? store.metaKeywords
        .split(",")
        .map((keyword: string) => keyword.trim())
        .filter(Boolean)
    : [store.name, store.subdomain, "toko online", "marketplace"];
  const ogTitle =
    store.metaTitle?.trim() ||
    `${store.name}${store.tagline ? ` - ${store.tagline}` : " - Toko Online"}`;
  const image = toAbsoluteImageUrl(store.ogImage || store.banner || store.logo);

  return {
    description,
    keywords,
    metadataBase: new URL(canonical),
    alternates: { canonical: "/" },
    robots: isIndexable(store)
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        }
      : { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: store.name,
      title: ogTitle,
      description,
      url: canonical,
      images: image
        ? [{ url: image, width: 1200, height: 630, alt: store.name }]
        : [],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: image ? [image] : [],
    },
  };
}

export default async function StoreLayout({
  children,
  params,
}: StoreLayoutProps) {
  const { subdomain } = await params;

  const store = await fetchStore(subdomain);

  if (!store || !store.isActive) {
    notFound();
  }

  const sellerProfile = store.owner?.sellerProfile;
  const totalReviews = Number(sellerProfile?.totalReviews ?? 0);
  const averageRating = Number(sellerProfile?.averageRating ?? 0);
  const canonical = getStoreCanonicalUrl(subdomain);

  // JSON-LD Store — disematkan pada seluruh halaman storefront agar mesin
  // pencari mengenali entitas toko (nama, lokasi, rating, dan induk platform).
  const storeJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: store.name,
    description:
      stripHtml(store.metaDescription || store.description) ||
      store.tagline ||
      undefined,
    url: canonical,
    image: toAbsoluteImageUrl(store.banner || store.logo),
    logo: toAbsoluteImageUrl(store.logo),
    telephone: store.contactWhatsapp || store.contactPhone || undefined,
    address:
      store.city || store.province || store.address
        ? {
            "@type": "PostalAddress",
            streetAddress: store.address || undefined,
            addressLocality: store.city || undefined,
            addressRegion: store.province || undefined,
            postalCode: store.postalCode || undefined,
            addressCountry: "ID",
          }
        : undefined,
    parentOrganization: {
      "@type": "Organization",
      name: "Plazo",
      url: getMainSiteUrl(),
    },
  };

  if (totalReviews > 0 && averageRating > 0) {
    storeJsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: averageRating,
      reviewCount: totalReviews,
    };
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd) }}
      />
      {children}
      <StorefrontFooter store={store} subdomain={subdomain} />
    </>
  );
}
