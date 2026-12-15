import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "@/lib/server-api";
import StorefrontProfileClient from "./storefront-profile-client";
import type { StoreData } from "@/hooks/use-storefront";

interface StorePageProps {
  params: Promise<{ subdomain: string }>;
}

/**
 * Ambil data storefront lengkap (server-side) untuk SSR halaman profil toko.
 * Metadata detail (canonical/OG/robots) dihasilkan oleh generateMetadata layout.
 */
async function fetchStorefront(subdomain: string): Promise<StoreData | null> {
  try {
    const data = await serverApi.getStorefront(subdomain);
    if (!data?.store) return null;
    return data as StoreData;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: StorePageProps): Promise<Metadata> {
  const { subdomain } = await params;
  const storeData = await fetchStorefront(subdomain);

  if (!storeData?.store) {
    return {
      title: "Toko Tidak Ditemukan - Plazo",
      robots: { index: false, follow: false },
    };
  }

  const store = storeData.store;
  // Title absolut agar tidak ditimpa template parent dan tetap bersih.
  const storeTitle =
    store.metaTitle?.trim() ||
    `${store.name}${store.tagline ? ` - ${store.tagline}` : " - Toko Online"}`;

  return {
    title: { absolute: storeTitle },
  };
}

export default async function StorePage({ params }: StorePageProps) {
  const { subdomain } = await params;
  const storeData = await fetchStorefront(subdomain);

  if (!storeData?.store || !storeData.store.isActive) {
    notFound();
  }

  return (
    <StorefrontProfileClient storeData={storeData} subdomain={subdomain} />
  );
}
