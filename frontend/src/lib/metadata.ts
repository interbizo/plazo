import { Metadata } from "next";
import { headers } from "next/headers";
import { getMainSiteUrl, getSubdomainFromHostname } from "./domain";

interface TenantMetadata {
  name: string;
  description?: string;
  logo?: string;
  banner?: string;
  favicon?: string;
  metaTitle?: string;
  metaDescription?: string;
  subdomain: string;
}

type SiteSettingsMap = Record<string, string>;

const DEFAULT_SITE_KEYWORDS = [
  "marketplace indonesia",
  "freelance indonesia",
  "jual beli online",
  "jasa online",
  "toko online",
  "UMKM digital",
  "marketplace SaaS",
];

/**
 * Fetch site-wide CMS settings (semua group) untuk metadata domain utama.
 * Disimpan pada cache tag `site-settings` agar alur simpan CMS dapat
 * membatalkannya on-demand melalui endpoint /api/revalidate.
 */
async function fetchSiteSettings(): Promise<SiteSettingsMap> {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
    const response = await fetch(`${apiUrl}/api/public/cms/settings`, {
      next: { revalidate: 300, tags: ["site-settings"] },
    });

    if (!response.ok) return {};

    const text = await response.text();
    if (!text || text.trim() === "") return {};

    const data = JSON.parse(text);
    const items: Array<{ key?: string; value?: string }> = Array.isArray(data)
      ? data
      : data?.data || [];

    return items.reduce<SiteSettingsMap>((acc, item) => {
      if (item?.key) acc[item.key] = item.value ?? "";
      return acc;
    }, {});
  } catch (error) {
    console.error("Failed to fetch site settings for metadata:", error);
    return {};
  }
}

export function parseKeywords(raw?: string): string[] | undefined {
  if (!raw) return undefined;
  const keywords = raw
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
  return keywords.length > 0 ? keywords : undefined;
}

/**
 * Bersihkan deskripsi mentah menjadi teks meta yang rapi:
 * 1) hapus tag HTML & decode entitas umum,
 * 2) rapikan spasi berlebih (baris baru, tab, spasi ganda),
 * 3) buang kalimat yang berulang (case-insensitive),
 * 4) potong pada batas kata maksimal `maxLength` karakter ("..." bila terpotong).
 */
export function buildMetaDescription(
  raw?: string | null,
  maxLength = 160,
): string {
  const cleaned = cleanDescriptionText(raw);
  if (!cleaned) return "";
  return truncateAtWord(cleaned, maxLength);
}

function cleanDescriptionText(raw?: string | null): string {
  if (!raw) return "";
  const text = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "";

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const sentence of sentences) {
    const key = sentence.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(sentence);
  }
  return unique.join(" ").trim();
}

function truncateAtWord(input: string, maxLength: number): string {
  if (input.length <= maxLength) return input;
  const sliced = input.slice(0, maxLength - 3);
  const lastSpace = sliced.lastIndexOf(" ");
  // Potong di batas kata bila tetap menyisakan porsi mayoritas teks.
  const safe =
    lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${safe.trimEnd()}...`;
}

/** Template default judul produk bila SEO Global belum diatur Super Admin. */
export const DEFAULT_PRODUCT_TITLE_TEMPLATE =
  "{{productName}} - {{storeName}} | Plazo";

/** Ganti placeholder {{nama}} pada template SEO dengan nilai terkait. */
export function applySeoTitleTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) => vars[key] ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Konfigurasi SEO produk (template judul + keyword global) dari CMS Site
 * Settings Super Admin. Dipakai sebagai fallback ketika produk/toko tidak
 * punya metaTitle/seoKeywords tersendiri.
 */
export async function getProductSeoFallback(): Promise<{
  titleTemplate: string;
  keywords: string[];
}> {
  const settings = await fetchSiteSettings();
  return {
    titleTemplate:
      settings.seo_product_title_template?.trim() || DEFAULT_PRODUCT_TITLE_TEMPLATE,
    keywords: parseKeywords(settings.seo_product_keywords) || [],
  };
}

/**
 * Fetch tenant data from backend for metadata generation
 */
async function fetchTenantData(subdomain: string): Promise<TenantMetadata | null> {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
    const response = await fetch(`${apiUrl}/api/public/store/${subdomain}`, {
      next: { revalidate: 60 }, // Cache for 1 minute (balance between freshness and performance)
    });

    if (!response.ok) {
      return null;
    }

    const text = await response.text();
    if (!text || text.trim() === '') {
      console.error("Empty response from tenant API");
      return null;
    }

    try {
      const data = JSON.parse(text);
      return data?.store || null;
    } catch (parseError) {
      console.error("Failed to parse tenant metadata JSON:", parseError);
      return null;
    }
  } catch (error) {
    console.error("Failed to fetch tenant metadata:", error);
    return null;
  }
}

/**
 * Generate dynamic metadata based on subdomain
 * Use this in layout.tsx or page.tsx with generateMetadata()
 */
export async function generateDynamicMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const host = headersList.get("host") || "";
  const subdomain = getSubdomainFromHostname(host);

  // Main domain - baca SEO dari CMS site settings (SSR) dengan fallback.
  if (!subdomain) {
    const settings = await fetchSiteSettings();

    const siteName = settings.site_name?.trim() || "Plazo Marketplace";
    const title =
      settings.seo_site_title?.trim() ||
      "Plazo — Marketplace SaaS Platform Indonesia";
    const description =
      settings.seo_site_description?.trim() ||
      settings.site_description?.trim() ||
      "Platform marketplace all-in-one untuk produk, jasa, dan freelance Indonesia. Jual beli online, cari freelancer, dan kelola toko digital Anda.";
    const keywords =
      parseKeywords(settings.seo_site_keywords) || DEFAULT_SITE_KEYWORDS;
    const ogImage = settings.seo_og_image?.trim() || undefined;
    const favicon = settings.site_logo?.trim() || "/favicon.ico";

    return {
      title: {
        default: title,
        template: `%s | ${siteName}`,
      },
      description,
      keywords,
      icons: {
        icon: favicon,
      },
      metadataBase: new URL(getMainSiteUrl()),
      alternates: {
        canonical: "/",
      },
      openGraph: {
        type: "website",
        locale: "id_ID",
        siteName,
        title,
        description,
        url: "/",
        ...(ogImage
          ? { images: [{ url: ogImage, width: 1200, height: 630, alt: siteName }] }
          : {}),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-image-preview": "large",
          "max-snippet": -1,
          "max-video-preview": -1,
        },
      },
      verification: {
        google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION || undefined,
      },
    };
  }

  // Seller subdomain - fetch tenant data
  const tenant = await fetchTenantData(subdomain);

  if (!tenant) {
    // Fallback if tenant not found
    return {
      title: "Store Not Found",
      description: "The requested store could not be found.",
      icons: {
        icon: "/favicon.ico",
      },
    };
  }

  const title = tenant.metaTitle || `${tenant.name} - Toko Online`;
  const description =
    tenant.metaDescription ||
    tenant.description ||
    `Belanja produk dan jasa dari ${tenant.name}. Toko online terpercaya di Plazo Marketplace.`;
  const ogImage = tenant.banner || tenant.logo || "/og-image.png";
  const faviconUrl = tenant.favicon || tenant.logo || "/favicon.ico";
  const canonicalUrl = `https://${subdomain}.${process.env.NEXT_PUBLIC_BASE_DOMAIN || "plazo.id"}`;

  return {
    title: {
      default: title,
      template: `%s | ${tenant.name}`,
    },
    description,
    keywords: [tenant.name, "toko online", "marketplace", subdomain, "belanja online"],
    icons: {
      icon: faviconUrl,
      shortcut: faviconUrl,
      apple: faviconUrl,
    },
    metadataBase: new URL(canonicalUrl),
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: tenant.name,
      title,
      description,
      url: canonicalUrl,
      images: ogImage ? [{ url: ogImage, width: 1200, height: 630, alt: tenant.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImage ? [ogImage] : [],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

/**
 * Get current tenant data (client-side)
 */
export function getCurrentSubdomainFromWindow(): string | null {
  if (typeof window === "undefined") return null;
  return getSubdomainFromHostname(window.location.hostname);
}
