import api from "@/lib/api";

export interface PerformanceSummary {
  totalViews: number;
  totalWhatsappClicks: number;
  totalReviews: number;
  averageRating: number;
  totalListings?: number;
  totalProducts?: number;
  totalServices?: number;
  conversionRate: number;
}

export interface ListingPerformance {
  id: string;
  name: string;
  type: "product" | "service";
  thumbnail?: string | null;
  viewCount: number;
  whatsappClickCount: number;
}

export interface StorePerformance {
  tenantId: string;
  name: string;
  subdomain?: string | null;
  logo?: string | null;
  views: number;
  whatsappClicks: number;
}

export interface RatingBucket {
  rating: number;
  count: number;
}

export interface StorePerformanceResponse {
  summary: PerformanceSummary;
  topByViews: ListingPerformance[];
  topByWhatsapp: ListingPerformance[];
  ratingDistribution: RatingBucket[];
}

export interface MarketplaceAnalyticsResponse {
  summary: PerformanceSummary;
  topStores: StorePerformance[];
  topStoresByWhatsapp: StorePerformance[];
  ratingDistribution: RatingBucket[];
}

export const analyticsApi = {
  getStorePerformance: () =>
    api.get<StorePerformanceResponse>("/api/seller/analytics/performance"),
  getMarketplaceAnalytics: (limit?: number) =>
    api.get<MarketplaceAnalyticsResponse>("/api/admin/analytics/marketplace", {
      params: { limit },
    }),
};

/**
 * Fire-and-forget: mencatat klik tombol WhatsApp pada listing.
 * Sengaja tidak menunggu respons agar tidak mengganggu navigasi user.
 */
export function trackWhatsappClick(
  type: "product" | "service",
  id?: string | null,
) {
  if (!id) return;
  const path = type === "product" ? "products" : "services";
  api.post(`/api/public/${path}/${id}/whatsapp-click`).catch(() => {});
}
