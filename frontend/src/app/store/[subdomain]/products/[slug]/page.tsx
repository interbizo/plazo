import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "@/lib/server-api";
import { resolveImageUrl } from "@/lib/image-url";
import { getMainSiteUrl, getStoreCanonicalUrl } from "@/lib/domain";
import StoreProductDetailClient, {
  type ProductDetail,
} from "./store-product-detail-client";

interface StoreProductDetailPageProps {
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

async function getStoreProduct(
  subdomain: string,
  slug: string,
): Promise<ProductDetail | null> {
  try {
    const payload = await serverApi.getStoreProductBySlug(subdomain, slug);
    const product = payload?.product;
    return (product as ProductDetail) || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: StoreProductDetailPageProps): Promise<Metadata> {
  const { subdomain, slug } = await params;
  const product = await getStoreProduct(subdomain, slug);

  if (!product) {
    return {
      title: "Produk Tidak Ditemukan - Plazo",
      robots: { index: false, follow: false },
    };
  }

  const plainDescription = stripHtml(product.description);
  const description = plainDescription
    ? truncate(plainDescription, MAX_DESCRIPTION_LENGTH)
    : `Beli ${product.name} di toko ${product.tenant?.name || subdomain}.`;
  const image = toAbsoluteImageUrl(product.thumbnail || product.images?.[0]);
  const canonical = `${getStoreCanonicalUrl(subdomain)}/products/${
    product.slug || slug
  }`;

  return {
    title: product.name,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title: product.name,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: product.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: image ? [image] : [],
    },
  };
}

export default async function StoreProductDetailPage({
  params,
}: StoreProductDetailPageProps) {
  const { subdomain, slug } = await params;
  const product = await getStoreProduct(subdomain, slug);

  if (!product) {
    notFound();
  }

  const storeName = product.tenant?.name || subdomain;
  const storeUrl = getStoreCanonicalUrl(subdomain);
  const productUrl = `${storeUrl}/products/${product.slug || slug}`;

  const images = product.images?.length ? product.images : [];
  const imageUrls = images
    .map((img) => toAbsoluteImageUrl(img))
    .filter((url): url is string => Boolean(url));

  const activeVariants =
    product.variants?.filter((variant) => variant.isActive) || [];
  const availableStock = product.hasVariants
    ? activeVariants.reduce((total, variant) => total + (variant.stock || 0), 0)
    : product.stock;

  const plainDescription = stripHtml(product.description);
  const productRating = Number(product.averageRating ?? 0);
  const productTotalReviews = Number(product.totalReviews ?? 0);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: plainDescription || undefined,
    image: imageUrls.length > 0 ? imageUrls : undefined,
    sku: product.id,
    category: product.category?.name,
    brand: {
      "@type": "Brand",
      name: storeName,
    },
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "IDR",
      availability:
        availableStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      url: productUrl,
      seller: {
        "@type": "Organization",
        name: storeName,
        url: storeUrl,
      },
    },
    aggregateRating:
      productTotalReviews > 0 && productRating > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: productRating,
            reviewCount: productTotalReviews,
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
        name: "Produk",
        item: `${storeUrl}/products`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: productUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <StoreProductDetailClient
        subdomain={subdomain}
        slug={slug}
        product={product}
      />
    </>
  );
}
