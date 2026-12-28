import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "@/lib/server-api";
import { resolveImageUrl } from "@/lib/image-url";
import { getMainSiteUrl, getStoreCanonicalUrl } from "@/lib/domain";
import {
  applySeoTitleTemplate,
  buildMetaDescription,
  getProductSeoFallback,
  parseKeywords,
} from "@/lib/metadata";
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

/** Gabung & dedupe daftar keyword SEO dari produk, kategori, dan fallback global. */
function buildKeywordList(...sources: Array<string[] | string | undefined>): string[] {
  const set = new Set<string>();
  for (const source of sources) {
    const items = Array.isArray(source) ? source : source ? [source] : [];
    for (const item of items) {
      const trimmed = item?.trim();
      if (trimmed) set.add(trimmed);
    }
  }
  return Array.from(set);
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
  const storeName = product.tenant?.name || subdomain;
  const description =
    product.metaDescription?.trim() ||
    buildMetaDescription(plainDescription, MAX_DESCRIPTION_LENGTH) ||
    `Beli ${product.name} di toko ${storeName}.`;

  // Hierarki judul: metaTitle produk -> template SEO Global Super Admin -> nama produk.
  const seoFallback = await getProductSeoFallback();
  const title =
    product.metaTitle?.trim() ||
    applySeoTitleTemplate(seoFallback.titleTemplate, {
      productName: product.name,
      storeName,
      category: product.category?.name || "",
    }) ||
    product.name;

  const keywords = buildKeywordList(
    product.seoKeywords,
    parseKeywords(product.metaKeywords),
    seoFallback.keywords,
    product.category?.name,
    storeName,
    product.tags,
  );

  const image = toAbsoluteImageUrl(product.thumbnail || product.images?.[0]);
  const canonical = `${getStoreCanonicalUrl(subdomain)}/products/${
    product.slug || slug
  }`;

  return {
    title: { absolute: title },
    description,
    keywords: keywords.length > 0 ? keywords : undefined,
    alternates: { canonical },
    openGraph: {
      // og:type "product" (namespace products ogp.me) valid di HTML, tetapi
      // belum termasuk pada union tipe bawaan Next.js sehingga di-cast.
      type: "product" as unknown as "website",
      title,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: product.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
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

  // Keyword JSON-LD: seoKeywords produk + nama kategori + tag.
  const jsonLdKeywords = buildKeywordList(
    product.seoKeywords,
    product.metaKeywords ? parseKeywords(product.metaKeywords) : undefined,
    product.category?.name,
    ...(product.tags || []),
  );

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    alternateName: product.metaTitle?.trim() || undefined,
    description: plainDescription || undefined,
    image: imageUrls.length > 0 ? imageUrls : undefined,
    sku: product.id,
    category: product.category?.name,
    keywords: jsonLdKeywords.length > 0 ? jsonLdKeywords.join(", ") : undefined,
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
