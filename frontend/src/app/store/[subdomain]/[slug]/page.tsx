import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "@/lib/server-api";
import { resolveImageUrl } from "@/lib/image-url";
import { getMainSiteUrl, getStoreCanonicalUrl } from "@/lib/domain";
import StoreCmsPageClient, {
  type StorePageData,
} from "./store-cms-page-client";
import type { Tenant } from "@/types";

interface StoreCmsPageProps {
  params: Promise<{ subdomain: string; slug: string }>;
}

const MAX_DESCRIPTION_LENGTH = 160;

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

function toAbsoluteImageUrl(url?: string | null): string | undefined {
  const resolved = resolveImageUrl(url || "");
  if (!resolved) return undefined;
  if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
    return resolved;
  }
  return `${getMainSiteUrl()}${resolved.startsWith("/") ? "" : "/"}${resolved}`;
}

interface StorePageResult {
  page: StorePageData & { metaTitle?: string; metaDescription?: string };
  store: Tenant;
}

async function getStorePage(
  subdomain: string,
  slug: string,
): Promise<StorePageResult | null> {
  try {
    const payload = await serverApi.getStorePageBySlug(subdomain, slug);
    if (!payload?.page || !payload?.store) return null;
    return {
      page: payload.page as StorePageResult["page"],
      store: payload.store as Tenant,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: StoreCmsPageProps): Promise<Metadata> {
  const { subdomain, slug } = await params;
  const result = await getStorePage(subdomain, slug);

  if (!result) {
    return {
      title: "Halaman Tidak Ditemukan - Plazo",
      robots: { index: false, follow: false },
    };
  }

  const { page, store } = result;
  const title = page.metaTitle?.trim() || page.title;
  const descriptionSource =
    page.metaDescription || page.excerpt || store.description || "";
  const description = truncate(stripHtml(descriptionSource), MAX_DESCRIPTION_LENGTH);
  const image = toAbsoluteImageUrl(store.banner || store.logo);
  const canonical = `${getStoreCanonicalUrl(subdomain)}/${page.slug || slug}`;

  return {
    title,
    description: description || undefined,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description: description || undefined,
      url: canonical,
      images: image ? [{ url: image, alt: title }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || undefined,
      images: image ? [image] : [],
    },
  };
}

export default async function StoreCmsPage({ params }: StoreCmsPageProps) {
  const { subdomain, slug } = await params;
  const result = await getStorePage(subdomain, slug);

  if (!result) {
    notFound();
  }

  return (
    <StoreCmsPageClient
      subdomain={subdomain}
      page={result.page}
      store={result.store}
    />
  );
}
