"use client";

import { useEffect, useState } from "react";
import {
  Eye,
  MessageCircle,
  Star,
  Package,
  TrendingUp,
} from "lucide-react";
import {
  analyticsApi,
  type StorePerformanceResponse,
} from "@/services/analytics.service";
import { getErrorMessage } from "@/lib/api";
import {
  BarChart,
  StatCard,
  type BarDatum,
} from "@/components/ui/analytics-charts";
import { PageTitle } from "@/components/shared/page-title";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";

export default function SellerAnalyticsPage() {
  const [data, setData] = useState<StorePerformanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await analyticsApi.getStorePerformance();
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const summary = data?.summary;

  const viewsData: BarDatum[] = (data?.topByViews || [])
    .filter((item) => item.viewCount > 0)
    .map((item) => ({
      label: item.name,
      value: item.viewCount,
      sublabel: item.type === "service" ? "Jasa" : "Produk",
    }));

  const whatsappData: BarDatum[] = (data?.topByWhatsapp || [])
    .filter((item) => item.whatsappClickCount > 0)
    .map((item) => ({
      label: item.name,
      value: item.whatsappClickCount,
      sublabel: item.type === "service" ? "Jasa" : "Produk",
    }));

  const ratingData: BarDatum[] = (data?.ratingDistribution || [])
    .slice()
    .reverse()
    .map((bucket) => ({
      label: `${bucket.rating} bintang`,
      value: bucket.count,
      color: "bg-amber-400",
    }));

  return (
    <div className="space-y-6">
      <PageTitle title="Performa Toko" />

      <div className="rounded-3xl border border-emerald-100 bg-linear-to-br from-emerald-50 via-white to-blue-50 p-6">
        <h1 className="text-2xl font-bold text-gray-900">Performa Toko</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">
          Pantau jumlah tayangan, klik WhatsApp, dan rating listing Anda untuk
          mengukur minat buyer dan mengoptimalkan katalog toko.
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : error ? (
        <EmptyState
          icon={<TrendingUp className="h-10 w-10" />}
          title="Gagal memuat data"
          description={error}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Tayangan"
              value={(summary?.totalViews || 0).toLocaleString("id-ID")}
              icon={Eye}
              color="bg-blue-50 text-blue-600"
              hint={`${summary?.totalListings || 0} listing`}
            />
            <StatCard
              label="Klik WhatsApp"
              value={(summary?.totalWhatsappClicks || 0).toLocaleString("id-ID")}
              icon={MessageCircle}
              color="bg-emerald-50 text-emerald-600"
              hint={`Konversi ${summary?.conversionRate ?? 0}%`}
            />
            <StatCard
              label="Total Ulasan"
              value={(summary?.totalReviews || 0).toLocaleString("id-ID")}
              icon={Star}
              color="bg-amber-50 text-amber-600"
            />
            <StatCard
              label="Rating Rata-rata"
              value={(summary?.averageRating || 0).toFixed(2)}
              icon={Package}
              color="bg-violet-50 text-violet-600"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 text-base font-semibold text-gray-900">
                Tayangan Teratas
              </h2>
              <BarChart
                data={viewsData}
                barClassName="bg-blue-500"
                emptyLabel="Belum ada tayangan pada listing."
              />
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 text-base font-semibold text-gray-900">
                Klik WhatsApp Teratas
              </h2>
              <BarChart
                data={whatsappData}
                barClassName="bg-emerald-500"
                emptyLabel="Belum ada klik WhatsApp."
              />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="mb-4 text-base font-semibold text-gray-900">
              Distribusi Rating
            </h2>
            <BarChart
              data={ratingData}
              emptyLabel="Belum ada ulasan dari buyer."
            />
          </div>
        </>
      )}
    </div>
  );
}
