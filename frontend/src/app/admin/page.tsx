"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Store,
  Package,
  Briefcase,
  FileText,
  Flag,
  Shield,
  Bell,
  FolderTree,
  Settings,
  BarChart3,
  Eye,
  MessageCircle,
  TrendingUp,
  Wallet,
  Star,
} from "lucide-react";
import { adminApi } from "@/services/admin.service";
import {
  analyticsApi,
  type MarketplaceAnalyticsResponse,
} from "@/services/analytics.service";
import {
  BarChart,
  StatCard,
  type BarDatum,
} from "@/components/ui/analytics-charts";
import { Spinner } from "@/components/ui/spinner";
import { formatPrice } from "@/lib/utils";

const moderationCards = [
  {
    href: "/admin/users",
    label: "Pengguna",
    desc: "Kelola akun buyer, seller, dan admin.",
    icon: Users,
    color: "bg-blue-50 text-blue-600",
  },
  {
    href: "/admin/tenants",
    label: "Toko / Tenant",
    desc: "Pantau toko seller, kelengkapan profil, dan status verifikasi.",
    icon: Store,
    color: "bg-emerald-50 text-emerald-600",
  },
  {
    href: "/admin/products",
    label: "Produk",
    desc: "Moderasi katalog produk publik dan kualitas listing.",
    icon: Package,
    color: "bg-violet-50 text-violet-600",
  },
  {
    href: "/admin/services",
    label: "Layanan",
    desc: "Review jasa, paket layanan, dan konten seller.",
    icon: Briefcase,
    color: "bg-amber-50 text-amber-600",
  },
  {
    href: "/admin/jobs",
    label: "Lowongan",
    desc: "Pantau posting job dan aktivitas proposal seller premium.",
    icon: FileText,
    color: "bg-cyan-50 text-cyan-600",
  },
  {
    href: "/admin/reports",
    label: "Laporan",
    desc: "Tangani pelanggaran, komplain konten, dan laporan user.",
    icon: Flag,
    color: "bg-rose-50 text-rose-600",
  },
];

const quickLinks = [
  {
    href: "/admin/analytics",
    label: "Analitik Marketplace",
    icon: BarChart3,
    desc: "Pantau tayangan, klik WhatsApp, dan rating seluruh toko dalam grafik.",
  },
  {
    href: "/admin/kyc",
    label: "Review KYC",
    icon: Shield,
    desc: "Verifikasi identitas seller dan dokumen pendukung.",
  },
  {
    href: "/admin/broadcast",
    label: "Broadcast",
    icon: Bell,
    desc: "Kirim pengumuman dan notifikasi massal ke pengguna.",
  },
  {
    href: "/admin/categories",
    label: "Kategori",
    icon: FolderTree,
    desc: "Rapikan struktur kategori produk, jasa, dan lowongan.",
  },
  {
    href: "/admin/cms",
    label: "CMS",
    icon: Settings,
    desc: "Kelola halaman situs, banner, FAQ, dan pengaturan umum.",
  },
];

interface SubscriptionPlanStats {
  FREE: number;
  BASIC: number;
  PREMIUM: number;
  PROFESSIONAL: number;
  ENTERPRISE: number;
  ULTIMATE: number;
  byPlan?: Record<string, number>;
  totalTenants?: number;
  sellerTiers: { FREE: number; MEMBER: number };
  totalMonthlyRevenue: number;
}

// Urutan + label + warna distribusi paket langganan pada Dashboard.
const PLAN_ORDER = [
  "FREE",
  "BASIC",
  "PREMIUM",
  "PROFESSIONAL",
  "ENTERPRISE",
  "ULTIMATE",
] as const;

const PLAN_META: Record<string, { label: string; color: string }> = {
  FREE: { label: "Free", color: "bg-gray-400" },
  BASIC: { label: "Basic", color: "bg-blue-500" },
  PREMIUM: { label: "Premium", color: "bg-fuchsia-500" },
  PROFESSIONAL: { label: "Professional", color: "bg-indigo-500" },
  ENTERPRISE: { label: "Enterprise", color: "bg-emerald-500" },
  ULTIMATE: { label: "Ultimate", color: "bg-amber-500" },
};

export default function AdminDashboardPage() {
  const [planStats, setPlanStats] = useState<SubscriptionPlanStats | null>(null);
  const [marketplace, setMarketplace] =
    useState<MarketplaceAnalyticsResponse | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [statsRes, marketplaceRes] = await Promise.allSettled([
        adminApi.getSubscriptionPlanStats(),
        analyticsApi.getMarketplaceAnalytics(5),
      ]);
      if (!active) return;
      if (statsRes.status === "fulfilled") setPlanStats(statsRes.value.data);
      if (marketplaceRes.status === "fulfilled") setMarketplace(marketplaceRes.value.data);
      setIsLoadingAnalytics(false);
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const summary = marketplace?.summary;

  // Sumber hitungan: pakai `byPlan` dari backend agar SEMUA paket (termasuk
  // Premium & Ultimate) ikut terhitung dan sinkron dengan daftar tenant.
  const planCounts: Record<string, number> =
    planStats?.byPlan ??
    (planStats as unknown as Record<string, number> | null) ??
    {};

  const planDistributions: BarDatum[] = PLAN_ORDER.map((plan) => ({
    label: PLAN_META[plan].label,
    value: planCounts[plan] ?? 0,
    color: PLAN_META[plan].color,
  }));

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-indigo-100 bg-linear-to-br from-indigo-50 via-white to-blue-50 p-6">
        <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">
          Panel admin saat ini difokuskan pada moderasi marketplace, pengawasan
          seller, verifikasi, dan komunikasi platform. Flow transaksi internal
          sedang dipensiunkan dari permukaan utama agar sistem lebih konsisten
          dengan model kontak langsung buyer dan seller.
        </p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <BarChart3 className="h-4 w-4 text-indigo-600" />
              Analitik Marketplace by Subscription Plan
            </h2>
            <p className="text-sm text-gray-500">
              Ringkasan performa marketplace dan distribusi toko per paket
              langganan.
            </p>
          </div>
          <Link
            href="/admin/analytics"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Lihat detail
          </Link>
        </div>

        {isLoadingAnalytics ? (
          <div className="flex items-center justify-center py-12">
            <Spinner />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Tayangan"
                value={(summary?.totalViews || 0).toLocaleString("id-ID")}
                icon={Eye}
                color="bg-blue-50 text-blue-600"
              />
              <StatCard
                label="Klik WhatsApp"
                value={(summary?.totalWhatsappClicks || 0).toLocaleString("id-ID")}
                icon={MessageCircle}
                color="bg-emerald-50 text-emerald-600"
                hint={`Konversi ${summary?.conversionRate ?? 0}%`}
              />
              <StatCard
                label="Rating Platform"
                value={(summary?.averageRating || 0).toFixed(2)}
                icon={Star}
                color="bg-amber-50 text-amber-600"
                hint={`${(summary?.totalReviews || 0).toLocaleString("id-ID")} ulasan`}
              />
              <StatCard
                label="Pendapatan Bulanan"
                value={formatPrice(planStats?.totalMonthlyRevenue ?? 0)}
                icon={Wallet}
                color="bg-indigo-50 text-indigo-600"
                hint="Dari langganan aktif"
              />
            </div>

            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-900">
                <TrendingUp className="h-4 w-4 text-gray-400" />
                Distribusi Toko per Paket Langganan
              </h3>
              <BarChart
                data={planDistributions}
                valueFormatter={(value) => `${value} toko`}
                emptyLabel="Belum ada data toko."
              />
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {moderationCards.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-2xl border border-gray-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-sm"
          >
            <div className={`mb-4 inline-flex rounded-2xl p-3 ${item.color}`}>
              <item.icon className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900">{item.label}</h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">{item.desc}</p>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="text-base font-semibold text-gray-900">Akses Cepat</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-2xl border border-gray-100 bg-gray-50 px-4 py-4 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50"
            >
              <div className="flex items-center gap-2 text-gray-900">
                <item.icon className="h-4 w-4 text-indigo-600" />
                <span className="text-sm font-semibold">{item.label}</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-gray-600">{item.desc}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
