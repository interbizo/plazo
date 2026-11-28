import type { Metadata } from "next";
import { serverApi } from "@/lib/server-api";
import type { Category, Product, Service } from "@/types";
import { CategoryBrowseClient } from "./category-browse-client";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

const humanize = (slug: string) =>
  slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const name = humanize(slug);
  return {
    title: `${name} - Plazo Marketplace`,
    description: `Jelajahi produk dan jasa pada kategori ${name} di Plazo Marketplace.`,
    alternates: { canonical: `/kategori/${slug}` },
    openGraph: {
      title: `${name} - Plazo Marketplace`,
      description: `Jelajahi produk dan jasa pada kategori ${name} di Plazo Marketplace.`,
      type: "website",
      url: `/kategori/${slug}`,
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;

  let category: Category | null = null;
  let products: Product[] = [];
  let services: Service[] = [];

  try {
    const [categoriesRes, productsRes, servicesRes] = await Promise.all([
      serverApi.getCategories(),
      serverApi.getProducts({ categorySlug: slug, limit: 24, page: 1 }),
      serverApi.getServices({ categorySlug: slug, limit: 24, page: 1 }),
    ]);

    const flat: Category[] = Array.isArray(categoriesRes)
      ? categoriesRes
      : categoriesRes?.categories || [];
    category = flat.find((item) => item.slug === slug) || null;

    products = productsRes?.data || [];
    services = servicesRes?.data || [];
  } catch {
    // Fallback: render empty state; client will still navigate.
  }

  return (
    <CategoryBrowseClient
      slug={slug}
      category={category}
      products={products}
      services={services}
    />
  );
}
