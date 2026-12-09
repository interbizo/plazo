"use client";

import { useEffect, useState } from "react";
import {
  Eye,
  MessageCircle,
  Star,
  Package,
  Briefcase,
  TrendingUp,
} from "lucide-react";
import {
  analyticsApi,
  type MarketplaceAnalyticsResponse,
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

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<MarketplaceAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await analyticsApi.getMarketplaceAnalytics(10);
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

  const storeViewsData: BarDatum[] = (data?.topStores || [])
    .filter((store) => store.views > 0)
    .map((store) => ({ label: store.name, value: store.views }));

  const storeWhatsappData: BarDatum[] = (data?.topStoresByWhatsapp || [])
    .filter((store) => store.whatsappClicks > 0)
    .map((store) => ({ label: store.name, value: store.whatsappClicks }));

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
      <PageTitle title="Analitik Marketplace" />

      <div className="rounded-3xl border border-indigo-100 bg-linear-to-br from-indigo-50 via-white to-blue-50 p-6">
        <h1 className="text-2xl font-bold text-gray-900">Analitik Marketplace</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">
          Pantau performa platform: total tayangan, klik WhatsApp, rating, serta
          toko dengan engagement tertinggi.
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
              hint={`Rating ${(summary?.averageRating || 0).toFixed(2)}`}
            />
            <StatCard
              label="Total Listing"
              value={(
                (summary?.totalProducts || 0) + (summary?.totalServices || 0)
              ).toLocaleString("id-ID")}
              icon={Package}
              color="bg-violet-50 text-violet-600"
              hint={`${summary?.totalProducts || 0} produk · ${summary?.totalServices || 0} jasa`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-gray-900">
                <Eye className="h-4 w-4 text-gray-400" />
                Toko Teratas (Tayangan)
              </h2>
              <BarChart
                data={storeViewsData}
                barClassName="bg-blue-500"
                emptyLabel="Belum ada tayangan listing."
              />
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-gray-900">
                <MessageCircle className="h-4 w-4 text-gray-400" />
                Toko Teratas (Klik WhatsApp)
              </h2>
              <BarChart
                data={storeWhatsappData}
                barClassName="bg-emerald-500"
                emptyLabel="Belum ada klik WhatsApp."
              />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-gray-900">
              <Briefcase className="h-4 w-4 text-gray-400" />
              Distribusi Rating Platform
            </h2>
            <BarChart
              data={ratingData}
              emptyLabel="Belum ada ulasan."
            />
          </div>
        </>
      )}
    </div>
  );
}
