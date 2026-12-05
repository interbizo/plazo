"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  LayoutGrid,
  Store,
  TrendingUp,
  Zap,
  Shield,
  Clock,
  Headphones,
  Truck,
  Star,
  MessageCircle,
  ChevronDown,
} from "lucide-react";
import {
  marketplaceApi,
  type HomepageData,
} from "@/services/marketplace.service";
import type { Category, Product, Service, TrendingStore } from "@/types";
import { ProductCard } from "@/components/shared/product-card";
import { ServiceCard } from "@/components/shared/service-card";
import { StoreCard } from "@/components/shared/store-card";
import { CategoryCard } from "@/components/shared/category-card";
import { MarketplaceSearch } from "@/components/home/marketplace-search";
import { ReportFloat } from "@/components/shared/report-float";
import { useAuthStore } from "@/stores/auth.store";

// ── Konten statis section (hardcoded dulu, mudah dipindah ke CMS nanti) ──
const POPULAR_TAGS = ["Desain Logo", "Jasa Website", "Kemasan UMKM", "Frozen Food"];

type LandingPlan = {
  id?: string;
  plan?: string;
  name: string;
  description?: string | null;
  badge?: string | null;
  monthlyPrice: number;
  currency?: string;
  features?: unknown;
};

type LandingStep = { id?: string; title: string; description: string; icon?: string | null };
type LandingAdvantage = { id?: string; title: string; description: string };
type LandingBenefit = {
  id?: string;
  label?: string | null;
  title: string;
  description: string;
  icon?: string | null;
  tone?: string | null;
};
type LandingTestimonial = {
  id?: string;
  title: string;
  description: string;
  label?: string | null;
};
type LandingFaq = { id?: string; question: string; answer: string };
type LandingHero = {
  eyebrow?: string | null;
  title?: string | null;
  titleAccent?: string | null;
  description?: string | null;
};

const DEFAULT_STEPS: LandingStep[] = [
  { title: "Daftar & buat toko", description: "Buat akun seller dan pilih subdomain toko Anda dalam beberapa menit." },
  { title: "Unggah produk & jasa", description: "Susun katalog dengan foto, harga, dan deskripsi yang jelas." },
  { title: "Terima chat & pesanan", description: "Bicarakan kebutuhan pelanggan langsung dari dashboard." },
];

const DEFAULT_ADVANTAGES: LandingAdvantage[] = [
  { title: "Toko online siap pakai", description: "Subdomain sendiri tanpa perlu membangun website dari nol." },
  { title: "Produk & jasa satu katalog", description: "Kelola produk fisik/digital sekaligus jasa vendor." },
  { title: "Chat langsung dengan pembeli", description: "Ubah minat menjadi percakapan tanpa meninggalkan platform." },
];

const DEFAULT_BENEFITS: LandingBenefit[] = [
  { label: "Pengiriman Instan", title: "Produk digital langsung", description: "Langsung diterima setelah pembayaran.", icon: "Truck" },
  { label: "Pembayaran Aman", title: "Transaksi terjamin", description: "Proteksi untuk pembeli dan penjual.", icon: "Shield" },
  { label: "Layanan 24/7", title: "Bantuan kapan saja", description: "Tim dukungan siap membantu Anda.", icon: "Clock" },
  { label: "Support Responsif", title: "Respon cepat", description: "Pertanyaan Anda dijawab dengan sigap.", icon: "Headphones" },
];

const DEFAULT_TESTIMONIALS: LandingTestimonial[] = [
  { title: "Toko saya langsung ramai", description: "Setelah buka toko di Plazo, orderan masuk tiap hari. Chat dengan pelanggan juga mudah.", label: "Seller Makanan" },
  { title: "Jasa desain saya cepat dikenal", description: "Katalog jasa yang rapi bikin calon klien percaya. Alurnya simpel banget.", label: "Desainer Grafis" },
  { title: "Cocok untuk UMKM pemula", description: "Gratis di awal, cukup unggah produk. Pembeli bisa langsung chat saya.", label: "Pemilik UMKM" },
];

const DEFAULT_FAQS: LandingFaq[] = [
  { question: "Apakah buka toko di Plazo benar-benar gratis?", answer: "Ya. Paket Gratis memungkinkan Anda membuat toko dengan subdomain sendiri, mengunggah hingga 10 produk/jasa, dan melayani chat pelanggan tanpa biaya bulanan." },
  { question: "Apa perbedaan paket Gratis, Basic, dan Premium?", answer: "Paket Gratis cocok untuk memulai. Basic menambah publikasi marketplace dan badge terverifikasi. Premium menambah analitik lanjutan dan tema toko kustom untuk jangkauan lebih luas." },
  { question: "Bagaimana cara pembeli menghubungi saya?", answer: "Setiap listing memiliki tombol Chat. Pembeli bisa mengirim pesan langsung ke dashboard toko Anda, sehingga Anda bisa menanggapi kebutuhan mereka dengan cepat." },
  { question: "Apakah saya bisa menjual produk fisik dan jasa sekaligus?", answer: "Tentu. Plazo mendukung produk fisik, produk digital, dan jasa vendor dalam satu katalog toko yang sama." },
];

const DEFAULT_PLANS: LandingPlan[] = [
  { plan: "FREE", name: "Gratis", description: "Untuk mulai membangun toko", monthlyPrice: 0, currency: "IDR", features: ["10 produk atau jasa", "Toko online + subdomain", "Chat dengan pelanggan"] },
  { plan: "BASIC", name: "Basic", description: "Untuk bisnis yang mulai berkembang", badge: "Paling dipilih", monthlyPrice: 49000, currency: "IDR", features: ["50 produk atau jasa", "Publikasi marketplace", "Badge terverifikasi"] },
  { plan: "PREMIUM", name: "Premium", description: "Untuk jangkauan lebih luas", monthlyPrice: 99000, currency: "IDR", features: ["100 produk atau jasa", "Analitik lanjutan", "Tema toko kustom"] },
];

const BENEFIT_ICON_MAP: Record<string, typeof Truck> = {
  Truck,
  Shield,
  Clock,
  Headphones,
  Zap,
  Star,
  Store,
  Check,
};

const formatPlanPrice = (price: number, currency = "IDR") =>
  price === 0
    ? "Gratis"
    : new Intl.NumberFormat("id-ID", { style: "currency", currency, maximumFractionDigits: 0 }).format(price);

const getPlanFeatures = (features: unknown) =>
  Array.isArray(features) ? features.filter((feature): feature is string => typeof feature === "string") : [];

export default function MarketplaceHomePage() {
  const pageRef = useRef<HTMLElement>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [trendingStores, setTrendingStores] = useState<TrendingStore[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [stats, setStats] = useState<HomepageData["stats"] | null>(null);
  const [plans, setPlans] = useState<LandingPlan[]>(DEFAULT_PLANS);
  const [steps, setSteps] = useState<LandingStep[]>(DEFAULT_STEPS);
  const [advantages, setAdvantages] = useState<LandingAdvantage[]>(DEFAULT_ADVANTAGES);
  const [benefits, setBenefits] = useState<LandingBenefit[]>(DEFAULT_BENEFITS);
  const [testimonials, setTestimonials] = useState<LandingTestimonial[]>(DEFAULT_TESTIMONIALS);
  const [faqs, setFaqs] = useState<LandingFaq[]>(DEFAULT_FAQS);
  const [hero, setHero] = useState<LandingHero | null>(null);
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [feedTab, setFeedTab] = useState<"products" | "services">("products");

  const user = useAuthStore((s) => s.user);
  // Mitra yang sudah punya toko langsung diarahkan ke halaman pembayaran saat memilih paket.
  const isSellerWithStore = user?.role === "SELLER" && Boolean(user?.tenantSubdomain);
  const planCheckoutHref = (plan: LandingPlan) => {
    const encoded = encodeURIComponent(plan.plan ?? plan.name);
    return isSellerWithStore
      ? `/seller/dashboard/subscription/payment?plan=${encoded}`
      : `/register?tab=mitra&plan=${encoded}`;
  };

  // ── Muat data homepage (kategori populer, toko laris, feed produk & jasa) ──
  useEffect(() => {
    let active = true;
    const load = async () => {
      const [homeRes, productsRes, servicesRes, categoriesRes, landingRes] =
        await Promise.allSettled([
          marketplaceApi.getHomepage(),
          marketplaceApi.getProducts({ sortBy: "newest", limit: 12 }),
          marketplaceApi.getServices({ sortBy: "popular", limit: 12 }),
          marketplaceApi.getCategories(undefined, "popular"),
          marketplaceApi.getLandingContent(),
        ]);
      if (!active) return;

      const home = homeRes.status === "fulfilled" ? homeRes.value.data : undefined;
      if (home) {
        setTrendingStores(Array.isArray(home.trendingStores) ? home.trendingStores : []);
        setStats(home.stats ?? null);
      }

      const newestProducts =
        productsRes.status === "fulfilled" ? productsRes.value.data?.data ?? [] : [];
      const popularServices =
        servicesRes.status === "fulfilled" ? servicesRes.value.data?.data ?? [] : [];
      setProducts(newestProducts.length ? newestProducts : home?.featuredProducts ?? []);
      setServices(popularServices.length ? popularServices : home?.featuredServices ?? []);

      if (categoriesRes.status === "fulfilled") {
        const payload = categoriesRes.value.data as
          | { categories?: Category[] }
          | Category[];
        const flat = Array.isArray(payload) ? payload : payload?.categories ?? [];
        const ranked = flat
          .filter((cat) => (cat._count?.products ?? 0) + (cat._count?.services ?? 0) > 0)
          .slice(0, 8);
        setCategories(ranked.length ? ranked : (home?.categories ?? []).slice(0, 8));
      }

      if (landingRes.status === "fulfilled") {
        const raw = (landingRes.value.data?.data || landingRes.value.data) as {
          hero?: LandingHero | null;
          benefits?: LandingBenefit[];
          steps?: LandingStep[];
          advantages?: LandingAdvantage[];
          testimonials?: LandingTestimonial[];
          faqs?: LandingFaq[];
          plans?: LandingPlan[];
        };
        if (raw?.hero) setHero(raw.hero);
        if (Array.isArray(raw?.benefits) && raw.benefits.length) setBenefits(raw.benefits);
        if (Array.isArray(raw?.steps) && raw.steps.length) setSteps(raw.steps);
        if (Array.isArray(raw?.advantages) && raw.advantages.length) setAdvantages(raw.advantages);
        if (Array.isArray(raw?.testimonials) && raw.testimonials.length) setTestimonials(raw.testimonials);
        if (Array.isArray(raw?.faqs) && raw.faqs.length) setFaqs(raw.faqs);
        if (Array.isArray(raw?.plans) && raw.plans.length) setPlans(raw.plans);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  // ── Reveal on scroll ──
  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const targets = Array.from(page.querySelectorAll<HTMLElement>("[data-plazo-reveal]"));
    const show = (target: HTMLElement) => target.classList.add("is-visible");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || !("IntersectionObserver" in window)) {
      targets.forEach(show);
      return;
    }
    page.classList.add("plazo-motion-ready");
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          show(entry.target as HTMLElement);
          observer.unobserve(entry.target);
        }),
      { threshold: 0.16, rootMargin: "0px 0px -48px" },
    );
    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      page.classList.remove("plazo-motion-ready");
    };
  }, [categories.length, trendingStores.length, products.length, services.length]);

  const feedItems = feedTab === "products" ? products : services;
  const heroTitle = hero?.title ?? "Buat toko.";
  const heroTitleAccent = hero?.titleAccent ?? "Beri bisnis Anda arah.";
  const heroDescription =
    hero?.description ??
    "Plazo menyatukan toko, katalog, dan percakapan pelanggan agar bisnis Anda hadir dengan lebih jelas sejak awal.";

  return (
    <main ref={pageRef} className="overflow-hidden bg-[var(--ds-bg-secondary)] text-[var(--ds-text-default)]">
      {/* ── 1. Compact Hero + Global Search ── */}
      <section className="border-b border-[var(--ds-border-default)] bg-gradient-to-b from-[rgb(var(--color-primary-rgb)/0.08)] to-[var(--ds-bg-secondary)]">
        <div className="mx-auto max-w-4xl px-5 py-8 text-center sm:px-8 lg:py-12">
          <div className="plazo-reveal">
            <p className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--color-primary-rgb)/0.25)] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.15em] text-[var(--color-primary)]">
              <Zap className="h-3.5 w-3.5" /> Marketplace produk &amp; jasa
            </p>
            <h1 className="mx-auto mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl lg:text-5xl">
              Temukan produk &amp; jasa dari toko terbaik di Plazo
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--ds-text-secondary)] sm:text-base">
              Cari, bandingkan, dan hubungi penjual langsung. Untuk pemilik bisnis, buka toko gratis
              dalam beberapa menit.
            </p>

            <div className="mt-6 text-left">
              <MarketplaceSearch popularTags={POPULAR_TAGS} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-sm">
              <Link href="/register?tab=mitra" className="plazo-btn plazo-btn--primary">
                Buka Toko Gratis <ArrowRight className="h-4 w-4" />
              </Link>
              {stats && (
                <span className="text-[var(--ds-text-secondary)]">
                  {stats.totalProducts.toLocaleString("id-ID")} produk •{" "}
                  {stats.totalServices.toLocaleString("id-ID")} jasa •{" "}
                  {stats.totalSellers.toLocaleString("id-ID")} toko
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. Katalog Produk Teratas (6 grid) ── */}
      <section className="border-b border-[var(--ds-border-default)] bg-white">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
          <div data-plazo-reveal className="plazo-scroll-reveal mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">
                <Store className="h-5 w-5 text-[var(--color-primary)]" />
                Katalog Produk Teratas
              </h2>
              <p className="mt-1 text-sm text-[var(--ds-text-secondary)]">
                Pilihan produk unggulan dari seller terpercaya.
              </p>
            </div>
          </div>

          <div
            data-plazo-reveal
            className="plazo-scroll-reveal grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6"
          >
            {products.length > 0
              ? products.slice(0, 6).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))
              : Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={`slot-${i}`}
                    className="flex flex-col overflow-hidden rounded-ds-md border border-dashed border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)]"
                  >
                    <div className="aspect-square w-full animate-pulse bg-[var(--ds-border-default)]" />
                    <div className="space-y-2 p-3">
                      <div className="h-3 w-3/4 rounded-full bg-[var(--ds-border-default)]" />
                      <div className="h-3 w-1/2 rounded-full bg-[var(--ds-border-default)]" />
                    </div>
                  </div>
                ))}
          </div>

          <div data-plazo-reveal className="plazo-scroll-reveal mt-8 flex justify-center">
            <Link href="/products" className="plazo-btn plazo-btn--ghost">
              Lihat Katalog lainnya <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── 3. Buat toko. Beri bisnis Anda arah. (marketing hero) ── */}
      <section className="border-b border-[var(--ds-border-default)] bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
            <div data-plazo-reveal className="plazo-scroll-reveal">
              {hero?.eyebrow && (
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
                  {hero.eyebrow}
                </p>
              )}
              <h2 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
                {heroTitle}{" "}
                <span className="text-[var(--color-primary)]">{heroTitleAccent}</span>
              </h2>
              <p className="mt-5 max-w-xl text-base leading-7 text-[var(--ds-text-secondary)]">
                {heroDescription}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/register?tab=mitra" className="plazo-btn plazo-btn--primary">
                  Buat toko gratis <ArrowRight className="h-4 w-4" />
                </Link>
                <a href="#cara-kerja" className="plazo-btn plazo-btn--ghost">
                  Lihat alurnya
                </a>
              </div>
            </div>

            {/* Store preview card */}
            <div data-plazo-reveal className="plazo-scroll-reveal">
              <div className="plazo-surface plazo-surface-lg plazo-lift overflow-hidden">
                <div className="plazo-awning" />
                <div className="p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="grid h-11 w-11 place-items-center rounded-ds-md bg-[rgb(var(--color-primary-rgb)/0.12)] text-[var(--color-primary)]">
                        <Store className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold">Nara Studio</p>
                        <p className="text-xs text-[var(--ds-text-tertiary)]">nama-bisnis.plazo.id</p>
                      </div>
                    </div>
                    <span className="plazo-badge">Toko aktif</span>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-ds-lg bg-[var(--color-primary)] p-5 text-white">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/70">
                        Tampilan Toko
                      </p>
                      <p className="mt-3 text-lg font-semibold leading-snug">
                        Penawaran yang mudah dibaca pelanggan.
                      </p>
                      <p className="mt-4 flex items-center gap-1.5 text-xs text-white/80">
                        <Store className="h-3.5 w-3.5" /> nama-bisnis.plazo.id
                      </p>
                    </div>
                    <div className="flex flex-col gap-3">
                      <div className="rounded-ds-lg border border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)] p-4">
                        <p className="text-xs font-semibold text-[var(--ds-text-secondary)]">Katalog</p>
                        <div className="mt-3 space-y-2">
                          <div className="h-2.5 w-full rounded-full bg-[var(--ds-border-default)]" />
                          <div className="h-2.5 w-2/3 rounded-full bg-[var(--ds-border-default)]" />
                        </div>
                      </div>
                      <div className="rounded-ds-lg border border-[var(--ds-border-default)] bg-white p-3">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-[var(--ds-text-secondary)]">Pesan baru</p>
                          <MessageCircle className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                        </div>
                        <p className="mt-2 text-sm">Boleh konsultasi dulu?</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. Benefit ── */}
      {benefits.length > 0 && (
        <section className="border-b border-[var(--ds-border-default)] bg-white">
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
            <div
              data-plazo-reveal
              className="plazo-scroll-reveal grid divide-y divide-[var(--ds-border-default)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
            >
              {benefits.slice(0, 4).map((benefit) => {
                const Icon = (benefit.icon && BENEFIT_ICON_MAP[benefit.icon]) || Truck;
                return (
                  <div
                    key={benefit.id || benefit.title}
                    className="flex items-center justify-center gap-3 px-4 py-6 sm:py-8"
                  >
                    <Icon className="h-8 w-8 shrink-0 text-[var(--color-primary)]" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{benefit.label || benefit.title}</p>
                      <p className="text-xs text-[var(--ds-text-secondary)]">{benefit.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── 5. Kategori Paling Banyak Dicari ── */}
      {categories.length > 0 && (
        <section className="bg-[var(--ds-bg-secondary)]">
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
            <div data-plazo-reveal className="plazo-scroll-reveal mb-6 flex items-end justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">
                  <LayoutGrid className="h-5 w-5 text-[var(--color-primary)]" />
                  Kategori Paling Banyak Dicari
                </h2>
                <p className="mt-1 text-sm text-[var(--ds-text-secondary)]">
                  Telusuri produk fisik/digital dan jasa vendor yang sedang populer.
                </p>
              </div>
            </div>
            <div
              data-plazo-reveal
              className="plazo-scroll-reveal grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
            >
              {categories.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 6. Toko yang Sedang Laris ── */}
      {trendingStores.length > 0 && (
        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
            <div data-plazo-reveal className="plazo-scroll-reveal mb-6 flex items-end justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">
                  <TrendingUp className="h-5 w-5 text-[var(--color-primary)]" />
                  Toko yang Sedang Laris
                </h2>
                <p className="mt-1 text-sm text-[var(--ds-text-secondary)]">
                  Toko terverifikasi dengan listing unggulan pilihan.
                </p>
              </div>
              <Link
                href="/products"
                className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-[var(--color-primary)] hover:underline sm:inline-flex"
              >
                Jelajahi marketplace <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div
              data-plazo-reveal
              className="plazo-scroll-reveal grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {trendingStores.slice(0, 8).map((store) => (
                <StoreCard key={store.id} store={store} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 7. Produk & Jasa Pilihan / Terbaru ── */}
      {(products.length > 0 || services.length > 0) && (
        <section className="bg-[var(--ds-bg-secondary)]">
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
            <div data-plazo-reveal className="plazo-scroll-reveal mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">
                <Store className="h-5 w-5 text-[var(--color-primary)]" />
                Produk &amp; Jasa Pilihan
              </h2>
              <div className="inline-flex rounded-ds-md border border-[var(--ds-border-default)] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setFeedTab("products")}
                  aria-pressed={feedTab === "products"}
                  className={
                    "rounded-ds-sm px-4 py-1.5 text-sm font-medium transition-colors " +
                    (feedTab === "products"
                      ? "bg-[var(--color-primary)] text-white shadow-ds-base"
                      : "text-[var(--ds-text-secondary)]")
                  }
                >
                  Produk Terbaru
                </button>
                <button
                  type="button"
                  onClick={() => setFeedTab("services")}
                  aria-pressed={feedTab === "services"}
                  className={
                    "rounded-ds-sm px-4 py-1.5 text-sm font-medium transition-colors " +
                    (feedTab === "services"
                      ? "bg-[var(--color-primary)] text-white shadow-ds-base"
                      : "text-[var(--ds-text-secondary)]")
                  }
                >
                  Jasa Vendor Populer
                </button>
              </div>
            </div>

            <div
              data-plazo-reveal
              className="plazo-scroll-reveal grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
            >
              {feedTab === "products"
                ? products.slice(0, 12).map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))
                : services.slice(0, 12).map((service) => (
                    <ServiceCard key={service.id} service={service} />
                  ))}
              {feedItems.length === 0 && (
                <p className="col-span-full rounded-ds-lg border border-dashed border-[var(--ds-border-default)] py-10 text-center text-sm text-[var(--ds-text-secondary)]">
                  Belum ada listing untuk ditampilkan.
                </p>
              )}
            </div>

            <div data-plazo-reveal className="plazo-scroll-reveal mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/products" className="plazo-btn plazo-btn--primary">
                Lihat Semua Produk <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/services" className="plazo-btn plazo-btn--ghost">
                Cari Jasa Vendor <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ── 8. Punya Bisnis? Buka Toko di Plazo ── */}
      <section id="buka-toko" className="scroll-mt-24 border-t border-[var(--ds-border-default)] bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div data-plazo-reveal className="plazo-scroll-reveal text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-primary)]">
              Untuk pemilik bisnis
            </p>
            <h2 className="mx-auto mt-3 max-w-2xl text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
              Punya Bisnis? Buka Toko di Plazo
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--ds-text-secondary)]">
              Mulai gratis, kelola produk dan jasa, lalu ubah pengunjung menjadi pelanggan.
            </p>
          </div>

          {/* Keunggulan */}
          <div className="mt-12">
            <h3 className="mb-5 text-center text-lg font-semibold tracking-[-0.03em]">Keunggulan Plazo</h3>
            <div
              data-plazo-reveal
              className="plazo-scroll-reveal grid gap-4 sm:grid-cols-3"
            >
              {advantages.slice(0, 3).map((advantage) => (
                <article
                  key={advantage.id || advantage.title}
                  className="rounded-ds-lg border border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)] p-5 shadow-ds-base"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-ds-md bg-[rgb(var(--color-primary-rgb)/0.10)] text-[var(--color-primary)]">
                    <Check className="h-5 w-5" />
                  </span>
                  <h4 className="mt-3 font-semibold">{advantage.title}</h4>
                  <p className="mt-1 text-sm leading-6 text-[var(--ds-text-secondary)]">
                    {advantage.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 9. Cara Kerja ── */}
      <section id="cara-kerja" className="scroll-mt-24 border-t border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)]">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div data-plazo-reveal className="plazo-scroll-reveal text-center">
            <h2 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">Cara Kerja</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--ds-text-secondary)]">
              Tiga langkah sederhana untuk mulai berjualan di Plazo.
            </p>
          </div>
          <div
            data-plazo-reveal
            className="plazo-scroll-reveal mt-10 grid gap-6 sm:grid-cols-3"
          >
            {steps.slice(0, 3).map((step, index) => (
              <div key={step.id || step.title} className="relative flex gap-3">
                <span className="plazo-step-marker shrink-0">{index + 1}</span>
                <div>
                  <h3 className="font-semibold leading-tight">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--ds-text-secondary)]">
                    {step.description}
                  </p>
                </div>
                {index < 2 && (
                  <div className="plazo-step-connector absolute left-11 top-1/2 hidden w-[calc(100%-3rem)] -translate-y-1/2 sm:block" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 10. Harga ── */}
      <section id="harga" className="scroll-mt-24 border-t border-[var(--ds-border-default)] bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div data-plazo-reveal className="plazo-scroll-reveal text-center">
            <h2 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">Pilihan Paket Harga</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--ds-text-secondary)]">
              Pilih paket yang sesuai dengan tahap bisnis Anda.
            </p>
          </div>
          <div
            data-plazo-reveal
            className="plazo-scroll-reveal mt-10 grid gap-4 lg:grid-cols-3"
          >
            {plans.slice(0, 3).map((plan) => {
              const features = getPlanFeatures(plan.features);
              const isFeatured = Boolean(plan.badge);
              return (
                <article
                  key={plan.id || plan.plan || plan.name}
                  className={
                    "relative flex flex-col rounded-ds-lg border p-6 " +
                    (isFeatured
                      ? "border-transparent bg-[var(--color-primary)] text-white shadow-ds-large"
                      : "border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)]")
                  }
                >
                  {plan.badge && (
                    <span className="absolute left-6 top-0 -translate-y-1/2 rounded-full bg-[var(--color-accent)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#1a1503]">
                      {plan.badge}
                    </span>
                  )}
                  <p
                    className={
                      "text-xs font-bold uppercase tracking-[0.16em] " +
                      (isFeatured ? "text-white/75" : "text-[var(--ds-text-tertiary)]")
                    }
                  >
                    {plan.name}
                  </p>
                  <p className="mt-4 text-3xl font-semibold tracking-[-0.04em]">
                    {formatPlanPrice(plan.monthlyPrice, plan.currency)}
                  </p>
                  <p
                    className={
                      "mt-1 text-sm " + (isFeatured ? "text-white/80" : "text-[var(--ds-text-secondary)]")
                    }
                  >
                    {plan.monthlyPrice === 0 ? "untuk mulai" : "per bulan"}
                  </p>
                  <ul
                    className={
                      "mt-5 space-y-2 border-t pt-5 text-sm " +
                      (isFeatured ? "border-white/20" : "border-[var(--ds-border-default)]")
                    }
                  >
                    {features.slice(0, 4).map((feature) => (
                      <li key={feature} className="flex gap-2">
                        <Check
                          className={
                            "mt-0.5 h-4 w-4 shrink-0 " +
                            (isFeatured ? "text-white" : "text-[var(--color-primary)]")
                          }
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={planCheckoutHref(plan)}
                    className={
                      "mt-6 inline-flex items-center justify-center gap-1 rounded-ds-md px-4 py-2.5 text-sm font-semibold transition-colors " +
                      (isFeatured
                        ? "bg-white text-[var(--color-primary)] hover:bg-white/90"
                        : "border border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[rgb(var(--color-primary-rgb)/0.06)]")
                    }
                  >
                    Pilih {plan.name} <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 11. Testimoni ── */}
      {testimonials.length > 0 && (
        <section className="border-t border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)]">
          <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
            <div data-plazo-reveal className="plazo-scroll-reveal text-center">
              <h2 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">Testimoni Seller</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--ds-text-secondary)]">
                Cerita dari seller yang sudah merasakan manfaat berjualan di Plazo.
              </p>
            </div>
            <div
              data-plazo-reveal
              className="plazo-scroll-reveal mt-10 grid gap-4 sm:grid-cols-3"
            >
              {testimonials.slice(0, 3).map((testimonial) => (
                <article
                  key={testimonial.id || testimonial.title}
                  className="flex flex-col rounded-ds-lg border border-[var(--ds-border-default)] bg-white p-6 shadow-ds-base"
                >
                  <div className="flex gap-0.5 text-[var(--color-accent)]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="mt-4 flex-1 text-sm leading-6 text-[var(--ds-text-secondary)]">
                    “{testimonial.description}”
                  </p>
                  <div className="mt-5 border-t border-[var(--ds-border-default)] pt-4">
                    <p className="font-semibold">{testimonial.title}</p>
                    {testimonial.label && (
                      <p className="text-xs text-[var(--ds-text-tertiary)]">{testimonial.label}</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 12. FAQ ── */}
      {faqs.length > 0 && (
        <section id="faq" className="scroll-mt-24 border-t border-[var(--ds-border-default)] bg-white">
          <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 lg:py-16">
            <div data-plazo-reveal className="plazo-scroll-reveal text-center">
              <h2 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">Pertanyaan yang Sering Diajukan</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--ds-text-secondary)]">
                Hal-hal yang sering ditanyakan sebelum membuka toko di Plazo.
              </p>
            </div>
            <div data-plazo-reveal className="plazo-scroll-reveal mt-8 space-y-3">
              {faqs.slice(0, 6).map((faq) => {
                const isOpen = expandedFaq === (faq.id || faq.question);
                return (
                  <div
                    key={faq.id || faq.question}
                    className="rounded-ds-lg border border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedFaq(isOpen ? null : (faq.id || faq.question))}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="font-semibold">{faq.question}</span>
                      <ChevronDown
                        className={
                          "h-5 w-5 shrink-0 text-[var(--color-primary)] transition-transform " +
                          (isOpen ? "rotate-180" : "")
                        }
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-[var(--ds-border-default)] px-5 py-4 text-sm leading-6 text-[var(--ds-text-secondary)]">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-8 text-center">
              <Link href="/faq" className="plazo-btn plazo-btn--ghost">
                Lihat semua FAQ <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      <ReportFloat />
    </main>
  );
}
