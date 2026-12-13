import api from "@/lib/api";
import type {
  PaginatedResponse,
  Product,
  Service,
  Job,
  Category,
  TrendingStore,
} from "@/types";

export interface HomepageStats {
  totalProducts: number;
  totalServices: number;
  totalSellers: number;
  totalJobs: number;
}

export interface HomepageData {
  featuredProducts: Product[];
  featuredServices: Service[];
  latestJobs: Job[];
  topSellers: unknown[];
  verifiedStores: unknown[];
  trendingStores: TrendingStore[];
  categories: Category[];
  stats: HomepageStats;
}

export type SortBy =
  | "newest"
  | "price_low"
  | "price_high"
  | "popular"
  | "rating"
  | "best_seller";

export interface SearchSuggestionsResponse {
  correction: string | null;
  suggestions: string[];
}

export interface BrowseParams {
  page?: number;
  limit?: number;
  search?: string;
  city?: string;
  province?: string;
  categoryId?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string;
  sortBy?: SortBy;
}

export const marketplaceApi = {
  // Homepage
  getHomepage: () => api.get<HomepageData>("/api/public/homepage"),

  // Search suggestions (autocomplete)
  getSearchSuggestions: (q: string, limit = 5) =>
    api.get<SearchSuggestionsResponse>("/api/public/search/suggestions", {
      params: { q, limit },
    }),

  // Keyword yang banyak dicari (dihitung backend dari tag & popularitas listing)
  getPopularKeywords: (limit = 8) =>
    api.get<{ data: string[] }>("/api/public/search/popular-keywords", {
      params: { limit },
    }),

  // Products
  getProducts: (params?: BrowseParams) =>
    api.get<PaginatedResponse<Product>>("/api/public/products", { params }),

  getProductBySlug: (slug: string) =>
    api.get<{ product: Product }>(`/api/public/products/${slug}`),

  // Rekomendasi produk serupa (berdasarkan kategori & nama produk)
  getRelatedProducts: (slug: string, limit = 8) =>
    api.get<{ data: Product[] }>(`/api/public/products/${slug}/related`, {
      params: { limit },
    }),

  trackProductView: (productId: string) =>
    api.post(`/api/public/products/${productId}/view`, {}),

  // Services
  getServices: (params?: BrowseParams) =>
    api.get<PaginatedResponse<Service>>("/api/public/services", { params }),

  getServiceBySlug: (slug: string) =>
    api.get<{ service: Service }>(`/api/public/services/${slug}`),

  trackServiceView: (serviceId: string) =>
    api.post(`/api/public/services/${serviceId}/view`, {}),

  // Jobs
  getJobs: (params?: BrowseParams & { status?: string }) =>
    api.get<PaginatedResponse<Job>>("/api/public/jobs", { params }),

  getJobBySlug: (slug: string) =>
    api.get<{ job: Job }>(`/api/public/jobs/${slug}`),

  // Sellers
  getSellers: (params?: { page?: number; limit?: number; search?: string; city?: string }) =>
    api.get("/api/public/sellers", { params }),

  // Storefront
  getStorefront: (subdomain: string) =>
    api.get(`/api/public/store/${subdomain}`),

  getStoreProducts: (subdomain: string, params?: BrowseParams) =>
    api.get(`/api/public/store/${subdomain}/products`, { params }),

  getStoreProductBySlug: (subdomain: string, slug: string) =>
    api.get<{ product: Product }>(
      `/api/public/store/${subdomain}/products/${slug}`,
    ),

  getStoreServices: (subdomain: string, params?: BrowseParams) =>
    api.get(`/api/public/store/${subdomain}/services`, { params }),

  getStoreServiceBySlug: (subdomain: string, slug: string) =>
    api.get<{ service: Service }>(
      `/api/public/store/${subdomain}/services/${slug}`,
    ),

  getStorePage: (subdomain: string, slug: string) =>
    api.get(`/api/public/store/${subdomain}/pages/${slug}`),

  getStoreMenus: (subdomain: string) =>
    api.get(`/api/public/store/${subdomain}/menus`),

  // Categories
  // `sort` opsional: kirim "popular" untuk mengurut berdasarkan jumlah listing
  // (produk + jasa) terbanyak. Lihat CategoriesService.getCategories.
  getCategories: (type?: string, sort?: string) =>
    api.get<Category[]>("/api/categories", {
      params: { ...(type ? { type } : {}), ...(sort ? { sort } : {}) },
    }),

  // Landing page content (public)
  getLandingContent: () => api.get("/api/public/cms/landing"),
  // CMS Banners (public)
  getCmsBanners: (position?: string) =>
    api.get("/api/public/cms/banners", { params: { position } }),

  // Flash Sale (public)
  getFlashSaleItems: (position?: string) =>
    api.get("/api/public/cms/flash-sale", { params: { position } }),

  // Site Settings (public)
  getSiteSettings: (group?: string) =>
    api.get("/api/public/cms/settings", group ? { params: { group } } : undefined),

  // FAQs (public)
  getFaqs: (category?: string) =>
    api.get("/api/public/cms/faqs", category ? { params: { category } } : undefined),
};
