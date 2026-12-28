import { Injectable, NotFoundException } from "@nestjs/common";
import { RatingType, SubscriptionPlan } from "@prisma/client";
import { PrismaService } from "@modules/database/prisma.service";
import { PaginationHelper } from "@common/utils/pagination.helper";
import { ImageHelper } from "@common/utils/image.helper";
import { CategoryHelper } from "@common/helpers/category.helper";
import { MeilisearchService } from "@modules/search/meilisearch.service";
import { SubscriptionFeaturesService } from "@common/services/subscription-features.service";
import { PublicSearchDto, SortBy } from "./public-marketplace.dto";

@Injectable()
export class PublicMarketplaceService {
  private popularKeywordsCache: { data: string[]; expiresAt: number } | null = null;

  constructor(
    private prisma: PrismaService,
    private meilisearch: MeilisearchService,
    private subscriptionFeatures: SubscriptionFeaturesService,
  ) {}

  // ============ WHATSAPP CLICK TRACKING ============

  /**
   * Mencatat klik tombol WhatsApp pada sebuah listing.
   * Dikonsumsi oleh dashboard performa toko (seller & admin).
   */
  async trackWhatsappClick(type: "product" | "service", itemId: string) {
    try {
      if (type === "product") {
        await this.prisma.product.update({
          where: { id: itemId },
          data: { whatsappClickCount: { increment: 1 } },
        });
      } else {
        await this.prisma.service.update({
          where: { id: itemId },
          data: { whatsappClickCount: { increment: 1 } },
        });
      }
      return { success: true };
    } catch {
      // Abaikan listing yang sudah dihapus / tidak ditemukan.
      return { success: false };
    }
  }

  private async attachServiceStats<
    T extends { id: string }
  >(services: T[]) {
    if (services.length === 0) {
      return services.map((service) => ({
        ...service,
        averageRating: 0,
        totalReviews: 0,
        totalSales: 0,
      }));
    }

    const serviceIds = services.map((service) => service.id);

    const [reviewStats, salesStats] = await Promise.all([
      this.prisma.review.groupBy({
        by: ["serviceId"],
        where: {
          serviceId: { in: serviceIds },
        },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      this.prisma.order.groupBy({
        by: ["serviceId"],
        where: {
          serviceId: { in: serviceIds },
          status: "COMPLETED",
        },
        _count: { _all: true },
      }),
    ]);

    const reviewMap = new Map(
      reviewStats
        .filter((item) => item.serviceId)
        .map((item) => [
          item.serviceId as string,
          {
            averageRating: Math.round(((item._avg.rating || 0) as number) * 10) / 10,
            totalReviews: item._count._all,
          },
        ]),
    );

    const salesMap = new Map(
      salesStats
        .filter((item) => item.serviceId)
        .map((item) => [item.serviceId as string, item._count._all]),
    );

    return services.map((service) => {
      const review = reviewMap.get(service.id);
      const totalSales = salesMap.get(service.id) || 0;

      return {
        ...service,
        averageRating: review?.averageRating || 0,
        totalReviews: review?.totalReviews || 0,
        totalSales,
      };
    });
  }

  private getVariantListInclude() {
    return {
      variants: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          sku: true,
          price: true,
          stock: true,
          isActive: true,
        },
        orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
      },
    };
  }

  private getVariantDetailInclude() {
    return {
      variants: {
        where: { isActive: true },
        include: {
          options: {
            select: {
              id: true,
              optionName: true,
              optionValue: true,
            },
            orderBy: { id: "asc" as const },
          },
        },
        orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
      },
    };
  }

  private withEffectiveProductStock<
    T extends { hasVariants?: boolean; stock: number; variants?: Array<{ stock: number; isActive?: boolean | null }> }
  >(product: T): T {
    if (!product.hasVariants) {
      return product;
    }

    const variantStock = (product.variants || [])
      .filter((variant) => variant.isActive !== false)
      .reduce((total, variant) => total + (variant.stock || 0), 0);

    return {
      ...product,
      stock: variantStock,
    };
  }

  /**
   * Resolve hak akses "Beli via WhatsApp" dari paket langganan tenant.
   * Bernilai true HANYA jika paket langganan mengaktifkan fitur Tombol Beli
   * WhatsApp (`canWhatsappCheckout` pada SubscriptionPlanConfig) DAN nomor
   * WhatsApp toko terisi. Dipakai sebagai syarat tampilnya tombol checkout
   * WhatsApp di halaman detail produk/jasa publik.
   */
  private async resolveWhatsappCheckout(
    plan: SubscriptionPlan,
    contactWhatsapp?: string | null,
  ): Promise<boolean> {
    if (!contactWhatsapp) return false;
    try {
      const features = await this.subscriptionFeatures.getPlanFeatures(plan);
      return features.canWhatsappCheckout === true;
    } catch {
      return false;
    }
  }

  /**
   * Browse all products across all tenants (public marketplace homepage)
   */
  async browseProducts(query: PublicSearchDto) {
    const { skip, take } = PaginationHelper.calculatePagination(
      query.page || 1,
      query.limit || 20,
    );

    const where: any = {
      isPublished: true,
      publishToMarketplace: true,
      deletedAt: null,
      tenant: { isActive: true },
    };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
        { tags: { hasSome: [query.search] } },
      ];
    }

    // Filter umum (kota, kategori, harga, tags) — dipakai oleh Prisma & Meilisearch
    let meiliCategoryIds: string[] | undefined;
    if (query.categoryId) {
      meiliCategoryIds = await CategoryHelper.getAllCategoryIdsIncludingChildren(
        this.prisma,
        query.categoryId,
      );
      where.categoryId = { in: meiliCategoryIds };
    } else if (query.categorySlug) {
      const categoryIds = await CategoryHelper.getCategoryIdsFromSlug(
        this.prisma,
        query.categorySlug,
        'PRODUCT',
      );
      if (categoryIds) {
        meiliCategoryIds = categoryIds;
        where.categoryId = { in: categoryIds };
      } else {
        // Category not found, return empty result
        return PaginationHelper.formatPaginatedResponse(
          [],
          0,
          query.page || 1,
          query.limit || 20,
        );
      }
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.price = {};
      if (query.minPrice !== undefined) where.price.gte = query.minPrice;
      if (query.maxPrice !== undefined) where.price.lte = query.maxPrice;
    }
    if (query.tags) {
      where.tags = { hasSome: query.tags.split(",").map((t) => t.trim()) };
    }

    const locationFilters: any[] = [];
    if (query.city) {
      const cityFilter = { contains: query.city, mode: "insensitive" as const };
      locationFilters.push({
        tenant: { city: cityFilter },
      });
    }
    if (query.province) {
      const provinceFilter = { contains: query.province, mode: "insensitive" as const };
      locationFilters.push({
        tenant: { province: provinceFilter },
      });
    }
    if (locationFilters.length > 0) {
      where.AND = Array.isArray(where.AND)
        ? [...where.AND, ...locationFilters]
        : locationFilters;
    }

    // Jika search + Meilisearch aktif: cari id via Meilisearch, lalu ambil detail dari DB
    if (query.search && !query.city && !query.province && this.meilisearch.isEnabled()) {
      const meiliResult = await this.meilisearch.searchProducts(query.search, {
        categoryIds: meiliCategoryIds,
        city: query.city,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        limit: take,
        offset: skip,
        sort: query.sortBy,
      });

      if (meiliResult.ids.length === 0) {
        return PaginationHelper.formatPaginatedResponse(
          [],
          meiliResult.total,
          query.page || 1,
          query.limit || 20,
        );
      }

      const products = await this.prisma.product.findMany({
        where: {
          id: { in: meiliResult.ids },
          isPublished: true,
          publishToMarketplace: true,
          deletedAt: null,
          tenant: { isActive: true },
          ...(locationFilters.length > 0 && { AND: locationFilters }),
        },
        include: {
          category: { select: { id: true, name: true, slug: true, parentId: true } },
          ...this.getVariantListInclude(),
          tenant: {
            select: {
              id: true,
              name: true,
              subdomain: true,
              logo: true,
              owner: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  avatar: true,
                  lastActiveAt: true,
                  sellerProfile: {
                    select: { averageRating: true, totalReviews: true },
                  },
                },
              },
            },
          },
          reviews: {
            select: { rating: true },
          },
          orderItems: {
            where: {
              order: { status: 'COMPLETED' },
            },
            select: { id: true },
          },
        },
      });

      // Pertahankan urutan hasil Meilisearch
      const orderMap = new Map(meiliResult.ids.map((id, index) => [id, index]));
      products.sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));

      const productsWithStats = products.map((product) => {
        const reviews = product.reviews || [];
        const averageRating = reviews.length > 0
          ? reviews.reduce((sum: number, r) => sum + (r.rating || 0), 0) / reviews.length
          : 0;
        const totalSales = product.orderItems?.length || 0;
        const { reviews: _, orderItems: __, ...productData } = product as any;
        return {
          ...this.withEffectiveProductStock(productData),
          averageRating: Math.round(averageRating * 10) / 10,
          totalReviews: reviews.length,
          totalSales,
        };
      });

      return PaginationHelper.formatPaginatedResponse(
        productsWithStats,
        meiliResult.total,
        query.page || 1,
        query.limit || 20,
      );
    }

    const orderBy = this.getOrderBy(query.sortBy, "price");

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take,
        include: {
          category: { select: { id: true, name: true, slug: true, parentId: true } },
          ...this.getVariantListInclude(),
          tenant: {
            select: {
              id: true,
              name: true,
              subdomain: true,
              logo: true,
              owner: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  avatar: true,
                  lastActiveAt: true,
                  sellerProfile: {
                    select: { averageRating: true, totalReviews: true },
                  },
                },
              },
            },
          },
          reviews: {
            select: { rating: true },
          },
          orderItems: {
            where: {
              order: { status: 'COMPLETED' },
            },
            select: { id: true },
          },
        },
        orderBy,
      }),
      this.prisma.product.count({ where }),
    ]);

    // Calculate rating and sales for each product (optimized - no extra queries)
    const productsWithStats = products.map((product) => {
      const reviews = product.reviews || [];
      const averageRating = reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;

      const totalSales = product.orderItems?.length || 0;

      // Remove reviews and orderItems from response to keep it clean
      const { reviews: _, orderItems: __, ...productData } = product as any;

      return {
        ...this.withEffectiveProductStock(productData),
        averageRating: Math.round(averageRating * 10) / 10,
        totalReviews: reviews.length,
        totalSales,
      };
    });

    // Apply in-memory sorting for rating/popular/best_seller
    let sortedProducts = productsWithStats;
    if (query.sortBy === SortBy.RATING || query.sortBy === SortBy.POPULAR) {
      sortedProducts = [...productsWithStats].sort((a, b) => {
        // Boosted items ALWAYS first (TopAds)
        const aBoosted = a.isBoosted ? 1 : 0;
        const bBoosted = b.isBoosted ? 1 : 0;
        if (bBoosted !== aBoosted) return bBoosted - aBoosted;
        // Then by rating within each group
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating;
        }
        return b.totalReviews - a.totalReviews;
      });
    } else if (query.sortBy === SortBy.BEST_SELLER) {
      sortedProducts = [...productsWithStats].sort((a, b) => {
        // Boosted items ALWAYS first (TopAds)
        const aBoosted = a.isBoosted ? 1 : 0;
        const bBoosted = b.isBoosted ? 1 : 0;
        if (bBoosted !== aBoosted) return bBoosted - aBoosted;
        // Then by sales within each group
        if (b.totalSales !== a.totalSales) {
          return b.totalSales - a.totalSales;
        }
        return b.averageRating - a.averageRating;
      });
    }

    return PaginationHelper.formatPaginatedResponse(
      sortedProducts,
      total,
      query.page || 1,
      query.limit || 20,
    );
  }

  /**
   * Browse all services across all tenants
   */
  async browseServices(query: PublicSearchDto) {
    const { skip, take } = PaginationHelper.calculatePagination(
      query.page || 1,
      query.limit || 20,
    );

    const where: any = {
      isPublished: true,
      publishToMarketplace: true,
      deletedAt: null,
      tenant: { isActive: true },
    };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
        { tags: { hasSome: [query.search] } },
      ];
    }

    if (query.city) {
      const cityFilter = { contains: query.city, mode: "insensitive" as const };
      if (!where.AND) where.AND = [];
      if (!Array.isArray(where.AND)) where.AND = [where.AND];
      (where.AND as any[]).push({
        tenant: { city: cityFilter },
      });
    }

    if (query.province) {
      const provinceFilter = { contains: query.province, mode: "insensitive" as const };
      if (!where.AND) where.AND = [];
      if (!Array.isArray(where.AND)) where.AND = [where.AND];
      (where.AND as any[]).push({
        tenant: { province: provinceFilter },
      });
    }

    // Enhanced category filtering: include subcategories
    if (query.categoryId) {
      const categoryIds = await CategoryHelper.getAllCategoryIdsIncludingChildren(
        this.prisma,
        query.categoryId,
      );
      where.categoryId = { in: categoryIds };
    } else if (query.categorySlug) {
      const categoryIds = await CategoryHelper.getCategoryIdsFromSlug(
        this.prisma,
        query.categorySlug,
        'SERVICE',
      );
      if (categoryIds) {
        where.categoryId = { in: categoryIds };
      } else {
        // Category not found, return empty result
        return PaginationHelper.formatPaginatedResponse(
          [],
          0,
          query.page || 1,
          query.limit || 20,
        );
      }
    }
    
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.basePrice = {};
      if (query.minPrice !== undefined) where.basePrice.gte = query.minPrice;
      if (query.maxPrice !== undefined) where.basePrice.lte = query.maxPrice;
    }
    if (query.tags) {
      where.tags = { hasSome: query.tags.split(",").map((t) => t.trim()) };
    }

    const orderBy = this.getOrderBy(query.sortBy, "basePrice");

    const [services, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        skip,
        take,
        include: {
          category: { select: { id: true, name: true, slug: true, parentId: true } },
          packages: {
            orderBy: { tier: "asc" as const },
            take: 3,
          },
          tenant: {
            select: {
              id: true,
              name: true,
              subdomain: true,
              logo: true,
              owner: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  avatar: true,
                  lastActiveAt: true,
                  sellerProfile: {
                    select: { averageRating: true, totalReviews: true },
                  },
                },
              },
            },
          },
        },
        orderBy,
      }),
      this.prisma.service.count({ where }),
    ]);

    const servicesWithStats = await this.attachServiceStats(services);

    // Apply in-memory sorting for rating/popular/best_seller
    let sortedServices = servicesWithStats;
    if (query.sortBy === SortBy.RATING || query.sortBy === SortBy.POPULAR) {
      sortedServices = [...servicesWithStats].sort((a, b) => {
        // Boosted items ALWAYS first (TopAds)
        const aBoosted = (a as any).isBoosted ? 1 : 0;
        const bBoosted = (b as any).isBoosted ? 1 : 0;
        if (bBoosted !== aBoosted) return bBoosted - aBoosted;
        // Then by rating within each group
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating;
        }
        return b.totalReviews - a.totalReviews;
      });
    } else if (query.sortBy === SortBy.BEST_SELLER) {
      sortedServices = [...servicesWithStats].sort((a, b) => {
        // Boosted items ALWAYS first (TopAds)
        const aBoosted = (a as any).isBoosted ? 1 : 0;
        const bBoosted = (b as any).isBoosted ? 1 : 0;
        if (bBoosted !== aBoosted) return bBoosted - aBoosted;
        // Then by sales within each group
        if (b.totalSales !== a.totalSales) {
          return b.totalSales - a.totalSales;
        }
        return b.averageRating - a.averageRating;
      });
    }

    return PaginationHelper.formatPaginatedResponse(
      sortedServices,
      total,
      query.page || 1,
      query.limit || 20,
    );
  }

  /**
   * Browse all open jobs across all tenants
   */
  async browseJobs(query: PublicSearchDto) {
    const { skip, take } = PaginationHelper.calculatePagination(
      query.page || 1,
      query.limit || 20,
    );

    const where: any = {
      status: "OPEN",
      deletedAt: null,
      tenant: { isActive: true },
    };

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
        { tags: { hasSome: [query.search] } },
      ];
    }

    if (query.city) {
      const cityFilter = { contains: query.city, mode: "insensitive" as const };
      if (!where.AND) where.AND = [];
      if (!Array.isArray(where.AND)) where.AND = [where.AND];
      (where.AND as any[]).push({
        tenant: { city: cityFilter },
      });
    }

    if (query.province) {
      const provinceFilter = { contains: query.province, mode: "insensitive" as const };
      if (!where.AND) where.AND = [];
      if (!Array.isArray(where.AND)) where.AND = [where.AND];
      (where.AND as any[]).push({
        tenant: { province: provinceFilter },
      });
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.budget = {};
      if (query.minPrice !== undefined) where.budget.gte = query.minPrice;
      if (query.maxPrice !== undefined) where.budget.lte = query.maxPrice;
    }

    const [jobs, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        skip,
        take,
        include: {
          buyer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
          tenant: {
            select: { id: true, name: true, subdomain: true },
          },
          _count: { select: { proposals: true } },
        },
        orderBy: [{ isBoosted: "desc" }, { createdAt: "desc" }],
      }),
      this.prisma.job.count({ where }),
    ]);

    return PaginationHelper.formatPaginatedResponse(
      jobs,
      total,
      query.page || 1,
      query.limit || 20,
    );
  }

  /**
   * Search suggestions (autocomplete) — koreksi typo via Meilisearch
   * plus daftar produk & jasa. Fallback ke Prisma bila Meilisearch tidak aktif.
   */
  async getSearchSuggestions(q: string, limit: number = 5) {
    const trimmed = q.trim();
    if (!trimmed || trimmed.length < 2) {
      return { correction: null, suggestions: [] };
    }

    // Saran teks ala Google: cari di semua sumber (produk, jasa, artikel, forum, jobs, seller)
    if (this.meilisearch.isEnabled()) {
      const [correction, productIds, serviceIds, articles, forumPosts, jobs, sellers] =
        await Promise.all([
          this.meilisearch.getCorrection(trimmed),
          this.meilisearch.searchProducts(trimmed, { limit, offset: 0 }),
          this.meilisearch.searchServices(trimmed, { limit, offset: 0 }),
          this.meilisearch.searchTitles("articles", trimmed, limit),
          this.meilisearch.searchTitles("forum-posts", trimmed, limit),
          this.meilisearch.searchTitles("jobs", trimmed, limit),
          this.meilisearch.searchTitles("sellers", trimmed, limit),
        ]);

      const [products, services] = await Promise.all([
        this.prisma.product.findMany({
          where: {
            id: { in: productIds.ids },
            isPublished: true,
            publishToMarketplace: true,
            deletedAt: null,
            tenant: { isActive: true },
          },
          select: { name: true },
        }),
        this.prisma.service.findMany({
          where: {
            id: { in: serviceIds.ids },
            isPublished: true,
            publishToMarketplace: true,
            deletedAt: null,
            tenant: { isActive: true },
          },
          select: { name: true },
        }),
      ]);

      // Gabung semua nama (produk, jasa, artikel, forum, jobs, seller) tanpa duplikat
      const names: string[] = [];
      for (const item of [
        ...products.map((p) => p.name),
        ...services.map((s) => s.name),
        ...articles.map((a) => a.name),
        ...forumPosts.map((f) => f.name),
        ...jobs.map((j) => j.name),
        ...sellers.map((s) => s.name),
      ]) {
        const n = item.trim();
        if (n && !names.includes(n)) names.push(n);
        if (names.length >= limit) break;
      }

      return { correction, suggestions: names };
    }

    // Fallback: Prisma LIKE
    const [products, services] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          isPublished: true,
          publishToMarketplace: true,
          deletedAt: null,
          tenant: { isActive: true },
          OR: [
            { name: { contains: trimmed, mode: "insensitive" } },
            { description: { contains: trimmed, mode: "insensitive" } },
          ],
        },
        take: limit,
        select: { name: true },
      }),
      this.prisma.service.findMany({
        where: {
          isPublished: true,
          publishToMarketplace: true,
          deletedAt: null,
          tenant: { isActive: true },
          OR: [
            { name: { contains: trimmed, mode: "insensitive" } },
            { description: { contains: trimmed, mode: "insensitive" } },
          ],
        },
        take: limit,
        select: { name: true },
      }),
    ]);

    const names: string[] = [];
    for (const item of [...products, ...services]) {
      const n = item.name.trim();
      if (n && !names.includes(n)) names.push(n);
      if (names.length >= limit) break;
    }

    return { correction: null, suggestions: names };
  }

  /**
   * Keyword populer di marketplace — dihitung dari frekuensi tag produk & jasa
   * dengan jumlah penayangan tertinggi. Dipakai untuk chip "banyak dicari".
   * Hasil disimpan di cache in-memory selama 10 menit.
   */
  async getPopularKeywords(limit: number = 8) {
    const take = Math.min(Math.max(limit, 1), 20);
    const now = Date.now();
    if (this.popularKeywordsCache && this.popularKeywordsCache.expiresAt > now) {
      return { data: this.popularKeywordsCache.data.slice(0, take) };
    }

    const [products, services] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          isPublished: true,
          publishToMarketplace: true,
          deletedAt: null,
          tenant: { isActive: true },
        },
        select: { tags: true },
        orderBy: [{ viewCount: "desc" }, { createdAt: "desc" }],
        take: 200,
      }),
      this.prisma.service.findMany({
        where: {
          isPublished: true,
          publishToMarketplace: true,
          deletedAt: null,
          tenant: { isActive: true },
        },
        select: { tags: true },
        orderBy: [{ viewCount: "desc" }, { createdAt: "desc" }],
        take: 100,
      }),
    ]);

    const counts = new Map<string, number>();
    for (const row of [...products, ...services]) {
      for (const tag of row.tags || []) {
        const keyword = tag.trim();
        if (!keyword) continue;
        counts.set(keyword, (counts.get(keyword) || 0) + 1);
      }
    }

    const ranked = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([keyword]) => keyword);

    this.popularKeywordsCache = { data: ranked, expiresAt: now + 10 * 60 * 1000 };
    return { data: ranked.slice(0, take) };
  }

  /**
   * Browse sellers/stores
   */
  async browseSellers(page: number = 1, limit: number = 20, search?: string, city?: string) {
    const { skip, take } = PaginationHelper.calculatePagination(page, limit);

    const where: any = {
      isActive: true,
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    if (city) {
      const cityFilter = { contains: city, mode: "insensitive" as const };
      if (!where.AND) where.AND = [];
      if (!Array.isArray(where.AND)) where.AND = [where.AND];
      (where.AND as any[]).push({
        city: cityFilter,
      });
    }

    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        skip,
        take,
        select: {
          id: true,
          name: true,
          subdomain: true,
          description: true,
          logo: true,
          banner: true,
          isVerified: true,
          isFeatured: true,
          subscriptionPlan: true,
          themeColor: true,
          owner: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
              lastActiveAt: true,
              sellerProfile: {
                select: {
                  averageRating: true,
                  totalReviews: true,
                  totalOrders: true,
                  skills: true,
                  level: true,
                },
              },
            },
          },
          _count: { select: { products: true, services: true } },
        },
        orderBy: [
          { isFeatured: "desc" },
          { isVerified: "desc" },
          { createdAt: "desc" },
        ],
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return PaginationHelper.formatPaginatedResponse(
      tenants,
      total,
      page,
      limit,
    );
  }

  /**
   * Get homepage featured data
   */
  async getHomepageData() {
    const [
      featuredProducts,
      featuredServices,
      latestJobs,
      topSellers,
      verifiedStores,
      trendingStoresRaw,
      categories,
      stats,
    ] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          isPublished: true,
          deletedAt: null,
          isBoosted: true,
          tenant: { isActive: true },
        },
        take: 8,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          ...this.getVariantListInclude(),
          tenant: {
            select: {
              id: true,
              name: true,
              subdomain: true,
              logo: true,
              isVerified: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.service.findMany({
        where: {
          isPublished: true,
          deletedAt: null,
          isBoosted: true,
          tenant: { isActive: true },
        },
        take: 8,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          packages: { orderBy: { tier: "asc" }, take: 1 },
          tenant: {
            select: {
              id: true,
              name: true,
              subdomain: true,
              logo: true,
              isVerified: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.job.findMany({
        where: { status: "OPEN", deletedAt: null },
        take: 6,
        include: {
          buyer: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { proposals: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.sellerProfile.findMany({
        where: { averageRating: { gte: 4 } },
        take: 8,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
              tenants: {
                select: {
                  id: true,
                  name: true,
                  subdomain: true,
                  logo: true,
                  isVerified: true,
                  subscriptionPlan: true,
                },
                take: 1,
              },
            },
          },
        },
        orderBy: [{ averageRating: "desc" }, { totalOrders: "desc" }],
      }),
      // Featured/Verified Stores - Premium sellers shown on homepage
      this.prisma.tenant.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          isFeatured: true,
          isVerified: true,
        },
        take: 12,
        select: {
          id: true,
          name: true,
          subdomain: true,
          description: true,
          logo: true,
          banner: true,
          isVerified: true,
          subscriptionPlan: true,
          themeColor: true,
          owner: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
              lastActiveAt: true,
              sellerProfile: {
                select: {
                  averageRating: true,
                  totalReviews: true,
                  totalOrders: true,
                  level: true,
                },
              },
            },
          },
          _count: { select: { products: true, services: true } },
        },
        orderBy: [{ featuredOrder: "asc" }, { createdAt: "desc" }],
      }),
      // Trending / top stores — diurutkan berdasarkan status verifikasi, jumlah
      // pesanan selesai seller, lalu rating. Menyertakan maks. 3 listing unggulan
      // (produk & jasa) per toko untuk etalase mini di homepage.
      this.prisma.tenant.findMany({
        where: { isActive: true, deletedAt: null },
        take: 12,
        select: {
          id: true,
          name: true,
          subdomain: true,
          description: true,
          logo: true,
          banner: true,
          city: true,
          isVerified: true,
          isFeatured: true,
          subscriptionPlan: true,
          themeColor: true,
          owner: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
              lastActiveAt: true,
              sellerProfile: {
                select: {
                  averageRating: true,
                  totalReviews: true,
                  totalOrders: true,
                  level: true,
                },
              },
            },
          },
          _count: { select: { products: true, services: true } },
          products: {
            where: {
              isPublished: true,
              publishToMarketplace: true,
              deletedAt: null,
            },
            orderBy: { createdAt: "desc" },
            take: 3,
            select: {
              id: true,
              name: true,
              slug: true,
              price: true,
              thumbnail: true,
              images: true,
            },
          },
          services: {
            where: {
              isPublished: true,
              publishToMarketplace: true,
              deletedAt: null,
            },
            orderBy: { createdAt: "desc" },
            take: 3,
            select: {
              id: true,
              name: true,
              slug: true,
              basePrice: true,
              thumbnail: true,
              gallery: true,
            },
          },
        },
        orderBy: [
          { isVerified: "desc" },
          { isFeatured: "desc" },
          { createdAt: "desc" },
        ],
      }),
      this.prisma.category.findMany({
        where: {
          isActive: true,
          parentId: null, // Only get root categories for homepage
        },
        include: {
          children: {
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
            include: {
              children: {
                where: { isActive: true },
                orderBy: { sortOrder: 'asc' },
                include: {
                  _count: { select: { products: true, services: true } },
                },
              },
              _count: { select: { products: true, services: true, children: true } },
            },
          },
          _count: { select: { products: true, services: true, children: true } },
        },
        orderBy: { sortOrder: 'asc' },
      }),
      this.getMarketplaceStats(),
    ]);

    const normalizedFeaturedProducts = featuredProducts.map((product) =>
      this.withEffectiveProductStock(product),
    );

    const normalizedFeaturedServices = await this.attachServiceStats(
      featuredServices,
    );

    // Normalisasi toko laris: gabungkan maks. 3 listing (produk lalu jasa) dan
    // urutkan berdasarkan verifikasi → jumlah pesanan selesai → rating.
    const trendingStores = trendingStoresRaw
      .map((store) => {
        const listings = [
          ...store.products.map((product) => ({
            type: "PRODUCT" as const,
            id: product.id,
            name: product.name,
            slug: product.slug,
            price: product.price,
            thumbnail: product.thumbnail || product.images?.[0] || null,
          })),
          ...store.services.map((service) => ({
            type: "SERVICE" as const,
            id: service.id,
            name: service.name,
            slug: service.slug,
            price: service.basePrice,
            thumbnail: service.thumbnail || service.gallery?.[0] || null,
          })),
        ].slice(0, 3);

        return {
          id: store.id,
          name: store.name,
          subdomain: store.subdomain,
          description: store.description,
          logo: store.logo,
          banner: store.banner,
          city: store.city,
          isVerified: store.isVerified,
          isFeatured: store.isFeatured,
          subscriptionPlan: store.subscriptionPlan,
          themeColor: store.themeColor,
          ownerId: store.owner?.id ?? null,
          ownerAvatar: store.owner?.avatar ?? null,
          lastActiveAt: store.owner?.lastActiveAt ?? null,
          rating: store.owner?.sellerProfile?.averageRating ?? 0,
          totalReviews: store.owner?.sellerProfile?.totalReviews ?? 0,
          totalOrders: store.owner?.sellerProfile?.totalOrders ?? 0,
          productCount: store._count?.products ?? 0,
          serviceCount: store._count?.services ?? 0,
          listings,
        };
      })
      .sort((a, b) => {
        if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
        if (b.totalOrders !== a.totalOrders) return b.totalOrders - a.totalOrders;
        return b.rating - a.rating;
      })
      .slice(0, 8);

    return {
      featuredProducts: normalizedFeaturedProducts,
      featuredServices: normalizedFeaturedServices,
      latestJobs,
      topSellers,
      verifiedStores,
      trendingStores,
      categories,
      stats,
    };
  }

  /**
   * Get marketplace stats
   */
  private async getMarketplaceStats() {
    const [totalProducts, totalServices, totalSellers, totalJobs] =
      await Promise.all([
        this.prisma.product.count({
          where: { isPublished: true, deletedAt: null },
        }),
        this.prisma.service.count({
          where: { isPublished: true, deletedAt: null },
        }),
        this.prisma.tenant.count({
          where: { isActive: true, deletedAt: null },
        }),
        this.prisma.job.count({ where: { status: "OPEN", deletedAt: null } }),
      ]);

    return { totalProducts, totalServices, totalSellers, totalJobs };
  }

  /**
   * SEO meta data for dynamic pages (supports both id and slug)
   */
  async getSeoMeta(type: string, identifier: string) {
    switch (type) {
      case "product": {
        const product = await this.prisma.product.findFirst({
          where: {
            OR: [{ id: identifier }, { slug: identifier }],
            deletedAt: null,
          },
          include: {
            category: { select: { name: true } },
            tenant: { select: { name: true, subdomain: true } },
          },
        });
        if (!product) return null;
        return {
          title: product.metaTitle || `${product.name} - ${product.tenant.name}`,
          description: product.metaDescription || product.description.substring(0, 160),
          keywords: product.tags.join(", "),
          ogImage: product.thumbnail || product.images[0],
          canonicalUrl: `/${product.tenant.subdomain}/products/${product.slug || product.id}`,
        };
      }
      case "service": {
        const service = await this.prisma.service.findFirst({
          where: {
            OR: [{ id: identifier }, { slug: identifier }],
            deletedAt: null,
          },
          include: {
            category: { select: { name: true } },
            tenant: { select: { name: true, subdomain: true } },
          },
        });
        if (!service) return null;
        return {
          title: service.metaTitle || `${service.name} - ${service.tenant.name}`,
          description: service.metaDescription || service.description.substring(0, 160),
          keywords: service.tags.join(", "),
          ogImage: service.thumbnail,
          canonicalUrl: `/${service.tenant.subdomain}/services/${service.slug || service.id}`,
        };
      }
      case "seller": {
        const tenant = await this.prisma.tenant.findFirst({
          where: { subdomain: identifier, isActive: true },
          include: {
            owner: {
              select: {
                firstName: true,
                lastName: true,
                sellerProfile: {
                  select: { averageRating: true, totalReviews: true },
                },
              },
            },
          },
        });
        if (!tenant) return null;
        return {
          title: `${tenant.name} - Marketplace`,
          description:
            tenant.description?.substring(0, 160) || `${tenant.name} store`,
          keywords: `${tenant.name}, marketplace, seller`,
          ogImage: tenant.logo || tenant.banner,
          canonicalUrl: `/${tenant.subdomain}`,
        };
      }
      case "job": {
        const job = await this.prisma.job.findFirst({
          where: {
            OR: [{ id: identifier }, { slug: identifier }],
            deletedAt: null,
          },
        });
        if (!job) return null;
        return {
          title: job.metaTitle || job.title,
          description: job.metaDescription || job.description.substring(0, 160),
          keywords: job.tags.join(", "),
          canonicalUrl: `/jobs/${job.slug || job.id}`,
        };
      }
      default:
        return {
          title: "Plazo Marketplace",
          description:
            "Multi-tenant SaaS Marketplace for products, services, and freelance work",
          keywords: "marketplace, freelance, products, services",
        };
    }
  }

  private getOrderBy(sortBy: SortBy | undefined, priceField: string) {
    switch (sortBy) {
      case SortBy.PRICE_LOW:
        return [{ isBoosted: "desc" as const }, { [priceField]: "asc" as const }];
      case SortBy.PRICE_HIGH:
        return [{ isBoosted: "desc" as const }, { [priceField]: "desc" as const }];
      case SortBy.NEWEST:
        return [{ isBoosted: "desc" as const }, { createdAt: "desc" as const }];
      case SortBy.RATING:
      case SortBy.POPULAR:
      case SortBy.BEST_SELLER:
        // For rating/popular/best_seller, we'll sort in-memory after fetching
        // because these require aggregated data from relations
        return [{ isBoosted: "desc" as const }, { createdAt: "desc" as const }];
      default:
        return [{ isBoosted: "desc" as const }, { createdAt: "desc" as const }];
    }
  }

  // ============================================
  // STOREFRONT API (per subdomain)
  // ============================================

  /**
   * Get full storefront data for a subdomain.
   * This powers the seller's own web page (seller1.plazo.com)
   */
  async getStorefront(subdomain: string) {
    // Validate subdomain format to prevent spam/bot requests
    if (!subdomain || subdomain.length < 3 || subdomain.length > 63) {
      throw new NotFoundException('Invalid store subdomain');
    }

    // Check for suspicious patterns (bot/scanner requests)
    const suspiciousPatterns = [
      /^[0-9a-f]{8,}$/i, // Long hex strings
      /\.(php|asp|jsp|cgi)$/i, // File extensions
      /[<>'"\\]/, // Special characters
      /_dc-mx\./i, // Known bot pattern
    ];

    if (suspiciousPatterns.some(pattern => pattern.test(subdomain))) {
      // Don't log these to avoid spam, just return 404
      throw new NotFoundException('Store not found');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
      include: {
        owner: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
            bio: true,
            kycStatus: true,
            lastActiveAt: true,
            accountStatus: true,
            sellerProfile: {
              select: {
                averageRating: true,
                totalReviews: true,
                totalOrders: true,
                skills: true,
                level: true,
                bio: true,
                website: true,
                linkedin: true,
                github: true,
                portfolio: true,
                portfolioFiles: true,
              },
            },
          },
        },
        storePages: {
          where: { isPublished: true },
          orderBy: { sortOrder: "asc" },
          select: { id: true, slug: true, title: true },
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException('Store not found or inactive');
    }

    // Check if store owner is suspended — show specific message
    const ownerStatus = (tenant.owner as any)?.accountStatus;
    if (ownerStatus === "SUSPENDED" || ownerStatus === "UNDER_APPEAL") {
      throw new NotFoundException('STORE_SUSPENDED');
    }

    if (!tenant.isActive) {
      throw new NotFoundException('STORE_SUSPENDED');
    }

    // Get store stats and data in parallel
    const [products, services, reviews, categories] = await Promise.all([
      this.prisma.product.findMany({
        where: { tenantId: tenant.id, isPublished: true, deletedAt: null },
        take: 12,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          ...this.getVariantListInclude(),
        },
        orderBy: [{ isBoosted: "desc" }, { createdAt: "desc" }],
      }),
      this.prisma.service.findMany({
        where: { tenantId: tenant.id, isPublished: true, deletedAt: null },
        take: 12,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          packages: { orderBy: { tier: "asc" } },
        },
        orderBy: [{ isBoosted: "desc" }, { createdAt: "desc" }],
      }),
      this.prisma.review.findMany({
        where: { receiverId: tenant.owner.id },
        take: 10,
        include: {
          giver: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      // Get unique categories for this store
      this.prisma.category.findMany({
        where: {
          OR: [
            {
              products: {
                some: {
                  tenantId: tenant.id,
                  isPublished: true,
                  deletedAt: null,
                },
              },
            },
            {
              services: {
                some: {
                  tenantId: tenant.id,
                  isPublished: true,
                  deletedAt: null,
                },
              },
            },
          ],
        },
        select: { id: true, name: true, slug: true },
      }),
    ]);

    const [productCount, serviceCount] = await Promise.all([
      this.prisma.product.count({
        where: { tenantId: tenant.id, isPublished: true, deletedAt: null },
      }),
      this.prisma.service.count({
        where: { tenantId: tenant.id, isPublished: true, deletedAt: null },
      }),
    ]);

    const normalizedProducts = products.map((product) =>
      this.withEffectiveProductStock(product),
    );

    const sellerProfile = tenant.owner.sellerProfile;
    const storeAverageRating = sellerProfile?.averageRating || 0;
    const storeTotalReviews = sellerProfile?.totalReviews || 0;

    return {
      store: {
        ...tenant,
        owner: {
          ...tenant.owner,
          // Never expose kycStatus details, just verified or not
          isKycVerified: tenant.owner.kycStatus === "APPROVED",
          kycStatus: undefined,
        },
      },
      stats: {
        totalProducts: productCount,
        totalServices: serviceCount,
        totalReviews: storeTotalReviews,
        averageRating: storeAverageRating,
      },
      products: normalizedProducts,
      services: await this.attachServiceStats(services),
      reviews,
      categories,
    };
  }

  /**
   * Get store products with pagination (for storefront)
   */
  async getStoreProducts(subdomain: string, query: PublicSearchDto) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
      select: { id: true, isActive: true, ownerId: true },
    });
    if (!tenant) return null;
    if (!tenant.isActive) {
      throw new NotFoundException('STORE_SUSPENDED');
    }

    const { skip, take } = PaginationHelper.calculatePagination(
      query.page || 1,
      query.limit || 20,
    );

    const where: any = {
      tenantId: tenant.id,
      isPublished: true,
      deletedAt: null,
    };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
      ];
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.minPrice !== undefined)
      where.price = { ...where.price, gte: query.minPrice };
    if (query.maxPrice !== undefined)
      where.price = { ...where.price, lte: query.maxPrice };

    const orderBy = this.getOrderBy(query.sortBy, "price");

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          ...this.getVariantListInclude(),
        },
        orderBy,
      }),
      this.prisma.product.count({ where }),
    ]);

    const normalizedProducts = products.map((product) =>
      this.withEffectiveProductStock(product),
    );

    return PaginationHelper.formatPaginatedResponse(
      normalizedProducts,
      total,
      query.page || 1,
      query.limit || 20,
    );
  }

  /**
   * Get store services with pagination (for storefront)
   */
  async getStoreServices(subdomain: string, query: PublicSearchDto) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
      select: { id: true, isActive: true },
    });
    if (!tenant) return null;
    if (!tenant.isActive) {
      throw new NotFoundException('STORE_SUSPENDED');
    }

    const { skip, take } = PaginationHelper.calculatePagination(
      query.page || 1,
      query.limit || 20,
    );

    const where: any = {
      tenantId: tenant.id,
      isPublished: true,
      deletedAt: null,
    };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
      ];
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.minPrice !== undefined)
      where.basePrice = { ...where.basePrice, gte: query.minPrice };
    if (query.maxPrice !== undefined)
      where.basePrice = { ...where.basePrice, lte: query.maxPrice };

    const orderBy = this.getOrderBy(query.sortBy, "basePrice");

    const [services, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        skip,
        take,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          packages: { orderBy: { tier: "asc" } },
        },
        orderBy,
      }),
      this.prisma.service.count({ where }),
    ]);

    const servicesWithStats = await this.attachServiceStats(services);

    return PaginationHelper.formatPaginatedResponse(
      servicesWithStats,
      total,
      query.page || 1,
      query.limit || 20,
    );
  }

  /**
   * Get store reviews with pagination
   */
  async getStoreReviews(subdomain: string, page = 1, limit = 10) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
      select: { ownerId: true, isActive: true },
    });
    if (!tenant || !tenant.isActive) return null;

    const { skip, take } = PaginationHelper.calculatePagination(page, limit);
    const where = { receiverId: tenant.ownerId };

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        skip,
        take,
        include: {
          giver: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.review.count({ where }),
    ]);

    return PaginationHelper.formatPaginatedResponse(
      reviews,
      total,
      page,
      limit,
    );
  }

  async getStoreProductBySlug(subdomain: string, slug: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        slug,
        isPublished: true,
        deletedAt: null,
        tenant: { subdomain, isActive: true, deletedAt: null },
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        ...this.getVariantDetailInclude(),
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
            logo: true,
            isVerified: true,
            contactWhatsapp: true,
            subscriptionPlan: true,
            sellerTier: true,
            owner: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatar: true,
                lastActiveAt: true,
                sellerProfile: { select: { averageRating: true, totalReviews: true } },
              },
            },
          },
        },
      },
    });

    if (!product) return null;

    const [reviewStats, totalSales] = await Promise.all([
      this.prisma.review.aggregate({
        where: {
          productId: product.id,
          type: RatingType.SELLER_RATING,
        },
        _avg: { rating: true },
        _count: true,
      }),
      this.prisma.orderItem.count({
        where: {
          productId: product.id,
          order: { status: "COMPLETED" },
        },
      }),
    ]);

    const normalizedProduct = this.withEffectiveProductStock(product);

    return {
      product: {
        ...normalizedProduct,
        tenant: {
          ...normalizedProduct.tenant,
          canCheckoutWhatsapp: await this.resolveWhatsappCheckout(
            normalizedProduct.tenant.subscriptionPlan,
            normalizedProduct.tenant.contactWhatsapp,
          ),
        },
        averageRating: Math.round((reviewStats._avg.rating || 0) * 10) / 10,
        totalReviews: reviewStats._count,
        totalSales,
        lazyImages: ImageHelper.processImagesForLazyLoad(normalizedProduct.images),
      },
      seo: {
        title: (normalizedProduct as any).metaTitle || `${normalizedProduct.name} - ${normalizedProduct.tenant.name}`,
        description: (normalizedProduct as any).metaDescription || normalizedProduct.description.substring(0, 160),
        keywords: normalizedProduct.tags.join(", "),
        ogImage: normalizedProduct.thumbnail || normalizedProduct.images[0],
        canonicalUrl: `/${normalizedProduct.tenant.subdomain}/products/${normalizedProduct.slug}`,
      },
    };
  }

  async getStoreServiceBySlug(subdomain: string, slug: string) {
    const service = await this.prisma.service.findFirst({
      where: {
        slug,
        isPublished: true,
        deletedAt: null,
        tenant: { subdomain, isActive: true, deletedAt: null },
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        packages: { orderBy: { tier: "asc" } },
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
            logo: true,
            isVerified: true,
            contactWhatsapp: true,
            subscriptionPlan: true,
            sellerTier: true,
            owner: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatar: true,
                lastActiveAt: true,
                sellerProfile: { select: { averageRating: true, totalReviews: true } },
              },
            },
          },
        },
      },
    });

    if (!service) return null;

    // Parse FAQ — handle various storage formats
    let parsedFaq: any[] = [];
    const rawFaq = service.faq;
    
    if (rawFaq) {
      let faqData = rawFaq;
      if (typeof faqData === 'string') {
        try {
          faqData = JSON.parse(faqData);
          if (typeof faqData === 'string') {
            faqData = JSON.parse(faqData);
          }
        } catch (e) {
          console.error('[Store Service] Failed to parse FAQ JSON:', e);
          faqData = [];
        }
      }
      
      if (Array.isArray(faqData)) {
        parsedFaq = faqData
          .filter((item: any) => item && typeof item === 'object')
          .map((item: any) => ({
            question: item.question || item.q || item.title || "",
            answer: item.answer || item.a || item.content || item.body || "",
          }))
          .filter((item: any) => item.question || item.answer);
      }
    }

    const [serviceWithStats] = await this.attachServiceStats([{
      ...service,
      faq: parsedFaq,
      tenant: {
        ...service.tenant,
        canCheckoutWhatsapp: await this.resolveWhatsappCheckout(
          service.tenant.subscriptionPlan,
          service.tenant.contactWhatsapp,
        ),
      },
    }]);

    return {
      service: serviceWithStats,
      seo: {
        title: (serviceWithStats as any).metaTitle || `${serviceWithStats.name} - ${serviceWithStats.tenant.name}`,
        description: (serviceWithStats as any).metaDescription || serviceWithStats.description.substring(0, 160),
        keywords: serviceWithStats.tags.join(", "),
        ogImage: serviceWithStats.thumbnail,
        canonicalUrl: `/${serviceWithStats.tenant.subdomain}/services/${serviceWithStats.slug}`,
      },
    };
  }

  async getStorePageBySlug(subdomain: string, slug: string) {
    const page = await this.prisma.storePage.findFirst({
      where: {
        slug,
        isPublished: true,
        tenant: {
          subdomain,
          isActive: true,
          deletedAt: null,
        },
      },
      select: {
        id: true,
        slug: true,
        title: true,
        content: true,
        excerpt: true,
        metaTitle: true,
        metaDescription: true,
        updatedAt: true,
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
            logo: true,
            banner: true,
            description: true,
            isVerified: true,
            themeColor: true,
            themeSecondary: true,
            themePreset: true,
            themeFontFamily: true,
            themeBorderRadius: true,
            themeShadowStyle: true,
          },
        },
      },
    });

    if (!page) return null;

    return {
      page,
      store: page.tenant,
      seo: {
        title: page.metaTitle || `${page.title} - ${page.tenant.name}`,
        description: page.metaDescription || page.excerpt || page.tenant.description || "",
      },
    };
  }

  /**
   * Get public product detail by slug (SEO-friendly)
   */
  async getPublicProductBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isPublished: true, deletedAt: null, tenant: { isActive: true } },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        ...this.getVariantDetailInclude(),
        tenant: {
          select: {
            id: true, name: true, subdomain: true, logo: true, isVerified: true,
            contactWhatsapp: true,
            subscriptionPlan: true,
            sellerTier: true,
            owner: {
              select: {
                id: true, firstName: true, lastName: true, avatar: true, lastActiveAt: true,
                sellerProfile: { select: { averageRating: true, totalReviews: true } },
              },
            },
          },
        },
      },
    });
    if (!product) return null;
    const [reviewStats, totalSales] = await Promise.all([
      this.prisma.review.aggregate({
        where: {
          productId: product.id,
          type: RatingType.SELLER_RATING,
        },
        _avg: { rating: true },
        _count: true,
      }),
      this.prisma.orderItem.count({
        where: {
          productId: product.id,
          order: { status: "COMPLETED" },
        },
      }),
    ]);
    const normalizedProduct = this.withEffectiveProductStock(product);
    return {
      product: {
        ...normalizedProduct,
        tenant: {
          ...normalizedProduct.tenant,
          canCheckoutWhatsapp: await this.resolveWhatsappCheckout(
            normalizedProduct.tenant.subscriptionPlan,
            normalizedProduct.tenant.contactWhatsapp,
          ),
        },
        averageRating: Math.round((reviewStats._avg.rating || 0) * 10) / 10,
        totalReviews: reviewStats._count,
        totalSales,
        lazyImages: ImageHelper.processImagesForLazyLoad(normalizedProduct.images),
      },
      seo: {
        title: (normalizedProduct as any).metaTitle || `${normalizedProduct.name} - ${normalizedProduct.tenant.name}`,
        description: (normalizedProduct as any).metaDescription || normalizedProduct.description.substring(0, 160),
        keywords: normalizedProduct.tags.join(", "),
        ogImage: normalizedProduct.thumbnail || normalizedProduct.images[0],
        canonicalUrl: `/${normalizedProduct.tenant.subdomain}/products/${normalizedProduct.slug}`,
      },
    };
  }

  /**
   * Rekomendasi produk serupa: berdasarkan kategori produk dan kemiripan nama.
   * Mengutamakan produk dari kategori yang sama, lalu nama yang mengandung
   * kata kunci dari nama produk sumber.
   */
  async getRelatedProducts(slug: string, limit: number = 8) {
    const take = Math.min(Math.max(limit, 1), 20);
    const base = await this.prisma.product.findFirst({
      where: { slug, isPublished: true, deletedAt: null, tenant: { isActive: true } },
      select: { id: true, name: true, categoryId: true },
    });
    if (!base) return { data: [] };

    // Kata kunci dari nama produk (abaikan kata yang terlalu pendek)
    const tokens = Array.from(
      new Set(
        base.name
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((token) => token.length >= 3),
      ),
    ).slice(0, 6);

    const whereBase: any = {
      isPublished: true,
      publishToMarketplace: true,
      deletedAt: null,
      tenant: { isActive: true },
      id: { not: base.id },
    };

    const OR: any[] = [];
    if (base.categoryId) OR.push({ categoryId: base.categoryId });
    tokens.forEach((token) =>
      OR.push({ name: { contains: token, mode: "insensitive" } }),
    );

    const candidates = await this.prisma.product.findMany({
      where: OR.length ? { ...whereBase, OR } : whereBase,
      take: Math.max(take * 4, 24),
      orderBy: [{ isBoosted: "desc" }, { createdAt: "desc" }],
      include: {
        category: { select: { id: true, name: true, slug: true, parentId: true } },
        ...this.getVariantListInclude(),
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
            logo: true,
            owner: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatar: true,
                lastActiveAt: true,
                sellerProfile: {
                  select: { averageRating: true, totalReviews: true },
                },
              },
            },
          },
        },
        reviews: { select: { rating: true } },
        orderItems: {
          where: { order: { status: "COMPLETED" } },
          select: { id: true },
        },
      },
    });

    // Skor relevansi: kategori sama + jumlah kata nama yang cocok
    const scored = candidates.map((product) => {
      const nameLower = product.name.toLowerCase();
      const tokenMatches = tokens.reduce(
        (total, token) => total + (nameLower.includes(token) ? 1 : 0),
        0,
      );
      const categoryMatch =
        base.categoryId && product.categoryId === base.categoryId ? 1 : 0;
      return {
        product,
        score: categoryMatch * 100 + tokenMatches * 10 + (product.isBoosted ? 1 : 0),
      };
    });
    scored.sort(
      (a, b) =>
        b.score - a.score ||
        b.product.createdAt.getTime() - a.product.createdAt.getTime(),
    );

    const productsWithStats = scored.slice(0, take).map(({ product }) => {
      const reviews = product.reviews || [];
      const averageRating =
        reviews.length > 0
          ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
          : 0;
      const totalSales = product.orderItems?.length || 0;
      const { reviews: _, orderItems: __, ...productData } = product as any;
      return {
        ...this.withEffectiveProductStock(productData),
        averageRating: Math.round(averageRating * 10) / 10,
        totalReviews: reviews.length,
        totalSales,
      };
    });

    return { data: productsWithStats };
  }

  /**
   * Get public service detail by slug (SEO-friendly)
   */
  async getPublicServiceBySlug(slug: string) {
    const service = await this.prisma.service.findFirst({
      where: { slug, isPublished: true, deletedAt: null, tenant: { isActive: true } },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        packages: { orderBy: { tier: "asc" } },
        tenant: {
          select: {
            id: true, name: true, subdomain: true, logo: true, isVerified: true,
            contactWhatsapp: true,
            subscriptionPlan: true,
            sellerTier: true,
            owner: {
              select: {
                id: true, firstName: true, lastName: true, avatar: true, lastActiveAt: true,
                sellerProfile: { select: { averageRating: true, totalReviews: true } },
              },
            },
          },
        },
      },
    });
    if (!service) return null;
    
    // Parse FAQ — handle various storage formats
    let parsedFaq: any[] = [];
    const rawFaq = service.faq;
    
    if (rawFaq) {
      // If it's a string, try to parse it (could be double-encoded)
      let faqData = rawFaq;
      if (typeof faqData === 'string') {
        try {
          faqData = JSON.parse(faqData);
          // Check if it's still a string (double-encoded)
          if (typeof faqData === 'string') {
            faqData = JSON.parse(faqData);
          }
        } catch (e) {
          console.error('[Public Service] Failed to parse FAQ JSON:', e);
          faqData = [];
        }
      }
      
      // Ensure it's an array
      if (Array.isArray(faqData)) {
        // Normalize FAQ items — ensure question/answer fields exist
        parsedFaq = faqData
          .filter((item: any) => item && typeof item === 'object')
          .map((item: any) => ({
            question: item.question || item.q || item.title || "",
            answer: item.answer || item.a || item.content || item.body || "",
          }))
          .filter((item: any) => item.question || item.answer);
      }
    }
    
    const [serviceWithStats] = await this.attachServiceStats([{
      ...service,
      faq: parsedFaq,
      tenant: {
        ...service.tenant,
        canCheckoutWhatsapp: await this.resolveWhatsappCheckout(
          service.tenant.subscriptionPlan,
          service.tenant.contactWhatsapp,
        ),
      },
    }]);
    
    return {
      service: serviceWithStats,
      seo: {
        title: (serviceWithStats as any).metaTitle || `${serviceWithStats.name} - ${serviceWithStats.tenant.name}`,
        description: (serviceWithStats as any).metaDescription || serviceWithStats.description.substring(0, 160),
        keywords: serviceWithStats.tags.join(", "),
        ogImage: serviceWithStats.thumbnail,
        canonicalUrl: `/${serviceWithStats.tenant.subdomain}/services/${serviceWithStats.slug}`,
      },
    };
  }

  /**
   * Get public job detail by slug (SEO-friendly)
   */
  async getPublicJobBySlug(slug: string) {
    const job = await this.prisma.job.findFirst({
      where: { slug, status: "OPEN", deletedAt: null, tenant: { isActive: true } },
      include: {
        buyer: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
            contactWhatsapp: true,
            subscriptionPlan: true,
            sellerTier: true,
            ownerId: true,
          },
        },
        _count: { select: { proposals: true } },
      },
    });
    if (!job) return null;
    return {
      job,
      seo: {
        title: (job as any).metaTitle || job.title,
        description: (job as any).metaDescription || job.description.substring(0, 160),
        keywords: job.tags.join(", "),
        canonicalUrl: `/jobs/${job.slug}`,
      },
    };
  }

  /**
   * Get store navigation menus (public)
   */
  async getStoreMenus(subdomain: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain, isActive: true, deletedAt: null },
      select: { id: true },
    });

    if (!tenant) {
      throw new NotFoundException("Store not found");
    }

    const menus = await this.prisma.storeMenu.findMany({
      where: {
        tenantId: tenant.id,
        isVisible: true,
      },
      include: {
        children: {
          where: { isVisible: true },
          orderBy: { sortOrder: "asc" },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    // Return only top-level menus
    const topLevelMenus = menus.filter((m: any) => !m.parentId);

    return { menus: topLevelMenus };
  }

  /**
   * Get seller portfolio (public)
   */
  async getSellerPortfolio(userId: string) {
    const profile = await this.prisma.sellerProfile.findUnique({
      where: { userId },
      select: { portfolio: true, portfolioFiles: true },
    });

    if (!profile) {
      throw new NotFoundException("Seller profile not found");
    }

    // portfolio is stored as JSON string array of items
    let items: any[] = [];
    try {
      items = profile.portfolio ? JSON.parse(profile.portfolio) : [];
    } catch {
      items = [];
    }

    // Return array directly for consistency
    return items;
  }
}
