import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "@/lib/server-api";
import { resolveImageUrl } from "@/lib/image-url";
import { getMainSiteUrl, getStoreCanonicalUrl } from "@/lib/domain";
import StoreServiceDetailClient, {
  type ServiceDetail,
} from "./store-service-detail-client";

interface StoreServiceDetailPageProps {
  params: Promise<{ subdomain: string; slug: string }>;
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

async function getStoreService(
  subdomain: string,
  slug: string,
): Promise<ServiceDetail | null> {
  try {
    const payload = await serverApi.getStoreServiceBySlug(subdomain, slug);
    const service = payload?.service;
    return (service as ServiceDetail) || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: StoreServiceDetailPageProps): Promise<Metadata> {
  const { subdomain, slug } = await params;
  const service = await getStoreService(subdomain, slug);

  if (!service) {
    return {
      title: "Jasa Tidak Ditemukan - Plazo",
      robots: { index: false, follow: false },
    };
  }

  const plainDescription = stripHtml(service.description);
  const description = plainDescription
    ? truncate(plainDescription, MAX_DESCRIPTION_LENGTH)
    : `Pesan ${service.name} di toko ${service.tenant?.name || subdomain}.`;
  const image = toAbsoluteImageUrl(
    service.thumbnail || service.gallery?.[0],
  );
  const canonical = `${getStoreCanonicalUrl(subdomain)}/services/${
    service.slug || slug
  }`;

  return {
    title: service.name,
    description,
    keywords: service.tags?.length ? service.tags : undefined,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title: service.name,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: service.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: service.name,
      description,
      images: image ? [image] : [],
    },
  };
}

export default async function StoreServiceDetailPage({
  params,
}: StoreServiceDetailPageProps) {
  const { subdomain, slug } = await params;
  const service = await getStoreService(subdomain, slug);

  if (!service) {
    notFound();
  }

  const storeName = service.tenant?.name || subdomain;
  const storeUrl = getStoreCanonicalUrl(subdomain);
  const serviceUrl = `${storeUrl}/services/${service.slug || slug}`;

  const gallery = (() => {
    const images: string[] = [];
    if (service.thumbnail) images.push(service.thumbnail);
    for (const img of service.gallery || []) {
      if (!images.includes(img)) images.push(img);
    }
    return images;
  })();
  const imageUrls = gallery
    .map((img) => toAbsoluteImageUrl(img))
    .filter((url): url is string => Boolean(url));

  const plainDescription = stripHtml(service.description);
  const serviceRating = Number(service.averageRating ?? 0);
  const serviceTotalReviews = Number(service.totalReviews ?? 0);
  const packages = service.packages || [];
  const lowestPrice = packages.length
    ? Math.min(...packages.map((item) => item.price))
    : service.basePrice;

  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: plainDescription || undefined,
    image: imageUrls.length > 0 ? imageUrls : undefined,
    serviceType: service.category?.name,
    category: service.category?.name,
    url: serviceUrl,
    provider: {
      "@type": "Organization",
      name: storeName,
      url: storeUrl,
    },
    offers: {
      "@type": "Offer",
      price: lowestPrice,
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
      url: serviceUrl,
      seller: {
        "@type": "Organization",
        name: storeName,
        url: storeUrl,
      },
    },
    aggregateRating:
      serviceTotalReviews > 0 && serviceRating > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: serviceRating,
            reviewCount: serviceTotalReviews,
          }
        : undefined,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: storeName,
        item: storeUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Jasa",
        item: `${storeUrl}/services`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: service.name,
        item: serviceUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <StoreServiceDetailClient
        subdomain={subdomain}
        slug={slug}
        service={service}
      />
    </>
  );
}
