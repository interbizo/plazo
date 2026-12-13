"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ShieldCheck, Store } from "lucide-react";
import { sellerApi } from "@/services/seller.service";
import { marketplaceApi } from "@/services/marketplace.service";
import { useAuthStore } from "@/stores/auth.store";
import { Spinner } from "@/components/ui/spinner";
import { PageTitle } from "@/components/shared/page-title";

type CheckoutPlan = {
  id?: string;
  plan?: string;
  name: string;
  description?: string | null;
  badge?: string | null;
  monthlyPrice: number;
  yearlyPrice?: number;
  currency?: string;
  features?: unknown;
};

const DEFAULT_PLANS: CheckoutPlan[] = [
  { plan: "FREE", name: "Gratis", description: "Untuk mulai membangun toko", monthlyPrice: 0, currency: "IDR", features: ["10 produk atau jasa", "Toko online + subdomain", "Chat dengan pelanggan"] },
  { plan: "BASIC", name: "Basic", description: "Untuk bisnis yang mulai berkembang", badge: "Paling dipilih", monthlyPrice: 49000, currency: "IDR", features: ["50 produk atau jasa", "Publikasi marketplace", "Badge terverifikasi"] },
  { plan: "PREMIUM", name: "Premium", description: "Untuk jangkauan lebih luas", monthlyPrice: 99000, currency: "IDR", features: ["100 produk atau jasa", "Analitik lanjutan", "Tema toko kustom"] },
];

const formatPlanPrice = (price: number, currency = "IDR") =>
  price === 0
    ? "Gratis"
    : new Intl.NumberFormat("id-ID", { style: "currency", currency, maximumFractionDigits: 0 }).format(price);

const getPlanFeatures = (features: unknown) =>
  Array.isArray(features) ? features.filter((feature): feature is string => typeof feature === "string") : [];

const planKey = (plan: CheckoutPlan) => (plan.plan ?? plan.name).toUpperCase();

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planParam = (searchParams.get("plan") ?? "").trim().toUpperCase();
  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();

  const [plans, setPlans] = useState<CheckoutPlan[]>(DEFAULT_PLANS);
  const [isLoading, setIsLoading] = useState(true);

  // ── Muat daftar paket: prioritas endpoint seller saat sudah login, ──
  // ── fallback ke konten landing (publik) atau data default saat pengunjung. ──
  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      try {
        if (isAuthenticated) {
          const res = await sellerApi.getSubscriptionPlans();
          const data = Array.isArray(res.data) ? (res.data as CheckoutPlan[]) : [];
          if (active && data.length) {
            setPlans(data);
            return;
          }
        }
      } catch {
        // abaikan, lanjut ke fallback
      }
      try {
        const res = await marketplaceApi.getLandingContent();
        const raw = (res.data?.data || res.data) as { plans?: CheckoutPlan[] };
        if (active && Array.isArray(raw?.plans) && raw.plans.length) {
          setPlans(raw.plans);
        }
      } catch {
        // gunakan DEFAULT_PLANS
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const plan = useMemo(
    () => plans.find((item) => planKey(item) === planParam) ?? null,
    [plans, planParam],
  );

  // ── Arahkan pengguna yang sudah siap ke langkah berikutnya ──
  useEffect(() => {
    if (authLoading || !isAuthenticated || !user || !plan) return;
    const key = planKey(plan);

    if (user.role === "SELLER" && user.tenantSubdomain) {
      router.replace(
        key === "FREE"
          ? "/seller/dashboard/subscription"
          : `/seller/dashboard/subscription/payment?plan=${encodeURIComponent(key)}`,
      );
      return;
    }
    // SELLER tanpa toko atau BUYER: lanjutkan ke pembuatan toko
    if (user.role === "SELLER" || user.role === "BUYER") {
      router.replace(`/dashboard/sell?plan=${encodeURIComponent(key)}`);
    }
  }, [authLoading, isAuthenticated, user, plan, router]);

  if (isLoading || authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16 text-center">
        <PageTitle title="Checkout" />
        <h1 className="text-2xl font-semibold tracking-[-0.03em]">Paket tidak ditemukan</h1>
        <p className="mt-3 text-sm text-[var(--ds-text-secondary)]">
          Paket yang Anda pilih tidak tersedia. Silakan pilih paket kembali dari halaman harga.
        </p>
        <div className="mt-6 flex justify-center">
          <Link href="/#harga" className="plazo-btn plazo-btn--primary">
            Lihat Paket <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const key = planKey(plan);
  const isFree = plan.monthlyPrice === 0;
  const features = getPlanFeatures(plan.features);
  const registerHref = `/register?tab=mitra&plan=${encodeURIComponent(key)}`;
  const loginHref = `/login?returnUrl=${encodeURIComponent(`/checkout?plan=${key}`)}`;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 lg:py-14">
      <PageTitle title={`Checkout ${plan.name}`} />
      <Link
        href="/#harga"
        className="inline-flex items-center gap-2 text-sm text-[var(--ds-text-secondary)] transition-colors hover:text-[var(--ds-text-default)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke daftar paket
      </Link>

      <div className="mt-6">
        <h1 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">Konfirmasi Paket</h1>
        <p className="mt-2 text-sm text-[var(--ds-text-secondary)]">
          Tinjau paket pilihan Anda, lalu lanjutkan untuk mengaktifkan toko.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Ringkasan paket */}
        <div className="plazo-surface plazo-surface-lg overflow-hidden">
          <div className="plazo-awning" />
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold">{plan.name}</h2>
                  {plan.badge && <span className="plazo-badge">{plan.badge}</span>}
                </div>
                <p className="mt-1 text-sm text-[var(--ds-text-secondary)]">{plan.description}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-semibold tracking-[-0.03em]">
                  {formatPlanPrice(plan.monthlyPrice, plan.currency)}
                </p>
                {!isFree && <p className="text-xs text-[var(--ds-text-tertiary)]">per bulan</p>}
              </div>
            </div>

            {features.length > 0 && (
              <ul className="mt-5 space-y-2.5 border-t border-[var(--ds-border-default)] pt-5 text-sm">
                {features.map((feature) => (
                  <li key={feature} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                    <span className="text-[var(--ds-text-secondary)]">{feature}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Panel aksi */}
        <div className="flex flex-col gap-4">
          <div className="rounded-ds-lg border border-[var(--ds-border-default)] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ds-text-tertiary)]">
              Ringkasan
            </p>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-[var(--ds-text-secondary)]">Paket</span>
              <span className="font-semibold">{plan.name}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-[var(--ds-text-secondary)]">Metode</span>
              <span className="font-semibold">{isFree ? "Aktivasi instan" : "Transfer manual"}</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[var(--ds-border-default)] pt-3">
              <span className="text-sm text-[var(--ds-text-secondary)]">Total</span>
              <span className="text-lg font-semibold">
                {formatPlanPrice(plan.monthlyPrice, plan.currency)}
              </span>
            </div>
          </div>

          {!isAuthenticated ? (
            <div className="rounded-ds-lg border border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)] p-5">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Store className="h-4 w-4 text-[var(--color-primary)]" />
                Masuk atau daftar untuk melanjutkan
              </p>
              <p className="mt-2 text-xs text-[var(--ds-text-secondary)]">
                Paket ini akan diterapkan pada toko milik akun Anda.
              </p>
              <Link href={registerHref} className="plazo-btn plazo-btn--primary mt-4 w-full">
                Daftar &amp; Lanjutkan <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href={loginHref} className="plazo-btn plazo-btn--ghost mt-2 w-full">
                Sudah punya akun? Masuk
              </Link>
            </div>
          ) : (
            <div className="rounded-ds-lg border border-[var(--ds-border-default)] bg-[var(--ds-bg-secondary)] p-5">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Spinner size="sm" />
                Mengalihkan ke langkah berikutnya...
              </p>
              <p className="mt-2 text-xs text-[var(--ds-text-secondary)]">
                Jika tidak berpindah otomatis,{" "}
                <Link
                  href={
                    user?.role === "SELLER" && user?.tenantSubdomain
                      ? isFree
                        ? "/seller/dashboard/subscription"
                        : `/seller/dashboard/subscription/payment?plan=${encodeURIComponent(key)}`
                      : `/dashboard/sell?plan=${encodeURIComponent(key)}`
                  }
                  className="font-semibold text-[var(--color-primary)] hover:underline"
                >
                  klik di sini
                </Link>
                .
              </p>
            </div>
          )}

          <p className="flex items-start gap-2 rounded-ds-md bg-[rgb(var(--color-primary-rgb)/0.06)] p-3 text-xs text-[var(--ds-text-secondary)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
            Pembayaran diproses manual dan diverifikasi admin maksimal 1x24 jam. Paket Gratis aktif langsung tanpa pembayaran.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
