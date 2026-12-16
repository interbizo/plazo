"use client";

import { useEffect, useState } from "react";
import { adminApi } from "@/services/admin.service";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/modal";
import {
  Search,
  RefreshCw,
  Server,
  Database,
  Package,
  Briefcase,
  Wrench,
  FileText,
  MessageSquare,
  Store,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
} from "lucide-react";
import toast from "react-hot-toast";

interface IndexStat {
  name: string;
  numberOfDocuments: number;
  isIndexing: boolean;
}

interface SearchStats {
  enabled: boolean;
  reachable: boolean;
  host: string | null;
  version: string | null;
  databaseSize: number;
  lastUpdate: string | null;
  indexes: IndexStat[];
}

interface SearchHit {
  id?: string | number;
  name?: string;
  categoryName?: string;
  tenantName?: string;
  price?: number;
  city?: string;
}

interface TestResult {
  enabled: boolean;
  query: string;
  correction: string | null;
  products: SearchHit[];
  services: SearchHit[];
}

// Label & ikon yang ramah pembaca untuk setiap nama index.
const INDEX_META: Record<string, { label: string; icon: typeof Package }> = {
  products: { label: "Produk", icon: Package },
  services: { label: "Jasa", icon: Briefcase },
  articles: { label: "Artikel", icon: FileText },
  "forum-posts": { label: "Forum", icon: MessageSquare },
  jobs: { label: "Jobs", icon: Wrench },
  sellers: { label: "Toko", icon: Store },
};

export default function SmartSearchPage() {
  const [stats, setStats] = useState<SearchStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isReindexing, setIsReindexing] = useState(false);
  const [confirmReindex, setConfirmReindex] = useState(false);

  // Uji pencarian
  const [query, setQuery] = useState("");
  const [isTesting, setIsTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setIsLoading(true);
    try {
      const response = await adminApi.getSearchStats();
      setStats(response.data || null);
    } catch (error: any) {
      console.error("Error loading search stats:", error);
      toast.error(
        error?.response?.data?.message || "Gagal memuat statistik pencarian",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleReindex = async () => {
    setConfirmReindex(false);
    setIsReindexing(true);
    toast.loading("Menjalankan reindex...", { id: "reindex-search" });
    try {
      await adminApi.reindexSearch();
      toast.success("Reindex berhasil dijalankan", { id: "reindex-search" });
      loadStats();
    } catch (error: any) {
      console.error("Error reindexing search:", error);
      toast.error(
        error?.response?.data?.message || "Gagal menjalankan reindex",
        { id: "reindex-search" },
      );
    } finally {
      setIsReindexing(false);
    }
  };

  const handleTestSearch = async () => {
    const q = query.trim();
    if (!q) {
      toast.error("Masukkan kata kunci pencarian");
      return;
    }
    setIsTesting(true);
    try {
      const response = await adminApi.testSearch(q, 10);
      setResult(response.data || null);
    } catch (error: any) {
      console.error("Error testing search:", error);
      toast.error(
        error?.response?.data?.message || "Gagal menjalankan uji pencarian",
      );
    } finally {
      setIsTesting(false);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  const formatDateTime = (date: string | null): string => {
    if (!date) return "-";
    const d = new Date(date);
    if (isNaN(d.getTime())) return "-";
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  };

  const formatPrice = (price?: number): string => {
    if (price === undefined || price === null) return "-";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const totalDocuments =
    stats?.indexes.reduce((acc, idx) => acc + idx.numberOfDocuments, 0) || 0;
  const hitCount = result
    ? result.products.length + result.services.length
    : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Smart Search</h1>
        <p className="text-sm text-gray-500">
          Kelola mesin pencari Meilisearch: statistik index, reindex, dan uji
          pencarian dengan toleransi kesalahan ketik
        </p>
      </div>

      {/* Status Mesin Pencari */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                stats?.reachable ? "bg-emerald-100" : "bg-red-100"
              }`}
            >
              {stats?.reachable ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-red-600" />
              )}
            </div>
            <div>
              <p className="text-xs text-gray-500">Status</p>
              <p className="text-sm font-bold text-gray-900">
                {!stats?.enabled
                  ? "Nonaktif"
                  : stats.reachable
                    ? "Terhubung"
                    : "Tidak Terjangkau"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
              <Server className="h-5 w-5 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-500">Versi</p>
              <p className="text-sm font-bold text-gray-900 truncate">
                {stats?.version || "-"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100">
              <Database className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Ukuran Index</p>
              <p className="text-sm font-bold text-gray-900">
                {formatBytes(stats?.databaseSize || 0)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100">
              <Clock className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Total Dokumen</p>
              <p className="text-sm font-bold text-gray-900">
                {totalDocuments.toLocaleString("id-ID")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Info host & aksi */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="text-xs text-gray-500">
          Host: <span className="font-mono text-gray-700">{stats?.host || "-"}</span>
          {" · "}
          Update terakhir: {formatDateTime(stats?.lastUpdate || null)}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadStats}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setConfirmReindex(true)}
            isLoading={isReindexing}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Reindex Sekarang
          </Button>
        </div>
      </div>

      {/* Statistik per index */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 mb-6">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">
          Statistik Index
        </h3>
        {!stats?.indexes?.length ? (
          <p className="text-sm text-gray-500">Tidak ada data index.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {stats.indexes.map((idx) => {
              const meta = INDEX_META[idx.name] || {
                label: idx.name,
                icon: Database,
              };
              const Icon = meta.icon;
              return (
                <div
                  key={idx.name}
                  className="rounded-lg border border-gray-100 bg-gray-50 p-3"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className="h-4 w-4 text-gray-500" />
                    <span className="text-xs font-medium text-gray-700 truncate">
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-lg font-bold text-gray-900">
                    {idx.numberOfDocuments.toLocaleString("id-ID")}
                  </p>
                  {idx.isIndexing && (
                    <Badge variant="warning" size="sm">
                      Indexing
                    </Badge>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Uji Pencarian */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-gray-900">
            Uji Pencarian
          </h3>
        </div>

        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleTestSearch();
              }}
              placeholder="Coba kata kunci (mis. 'sepatu' atau salah ketik 'sptu')"
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <Button onClick={handleTestSearch} isLoading={isTesting}>
            Cari
          </Button>
        </div>

        {!result ? (
          <EmptyState
            icon={<Search className="h-12 w-12 text-gray-300" />}
            title="Belum ada pencarian"
            description="Masukkan kata kunci untuk menguji hasil pencarian Meilisearch"
          />
        ) : !result.enabled ? (
          <EmptyState
            icon={<AlertTriangle className="h-12 w-12 text-gray-300" />}
            title="Mesin pencari nonaktif"
            description="Aktifkan Meilisearch di konfigurasi server untuk menguji pencarian"
          />
        ) : (
          <div>
            {/* Koreksi typo */}
            {result.correction && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
                <p className="text-sm text-amber-800">
                  Apakah maksud Anda:{" "}
                  <button
                    onClick={() => {
                      setQuery(result.correction!);
                      setIsTesting(true);
                      adminApi
                        .testSearch(result.correction!, 10)
                        .then((res) => setResult(res.data || null))
                        .catch(() => toast.error("Gagal menjalankan uji ulang"))
                        .finally(() => setIsTesting(false));
                    }}
                    className="font-semibold underline hover:no-underline"
                  >
                    {result.correction}
                  </button>
                  ?
                </p>
              </div>
            )}

            {hitCount === 0 ? (
              <EmptyState
                icon={<Search className="h-12 w-12 text-gray-300" />}
                title="Tidak ada hasil"
                description={`Tidak ditemukan hasil untuk "${result.query}"`}
              />
            ) : (
              <div className="space-y-6">
                {/* Produk */}
                <ResultGroup
                  title="Produk"
                  icon={<Package className="h-4 w-4 text-indigo-600" />}
                  hits={result.products}
                  formatPrice={formatPrice}
                />
                {/* Jasa */}
                <ResultGroup
                  title="Jasa"
                  icon={<Briefcase className="h-4 w-4 text-emerald-600" />}
                  hits={result.services}
                  formatPrice={formatPrice}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Konfirmasi Reindex */}
      <ConfirmDialog
        isOpen={confirmReindex}
        onClose={() => setConfirmReindex(false)}
        onConfirm={handleReindex}
        title="Reindex Mesin Pencari"
        message="Menyinkronkan ulang seluruh data ke Meilisearch. Proses ini dapat memakan waktu pada beberapa saat. Lanjutkan?"
        confirmText="Ya, Reindex"
        variant="info"
        isLoading={isReindexing}
      />
    </div>
  );
}

function ResultGroup({
  title,
  icon,
  hits,
  formatPrice,
}: {
  title: string;
  icon: React.ReactNode;
  hits: SearchHit[];
  formatPrice: (price?: number) => string;
}) {
  if (!hits.length) return null;

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <h4 className="text-sm font-semibold text-gray-800">
          {title} ({hits.length})
        </h4>
      </div>
      <div className="space-y-2">
        {hits.map((hit, i) => (
          <div
            key={String(hit.id ?? i)}
            className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {hit.name || "(tanpa nama)"}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                {hit.categoryName && (
                  <span className="text-[11px] text-gray-500">
                    {hit.categoryName}
                  </span>
                )}
                {hit.tenantName && (
                  <span className="flex items-center gap-1 text-[11px] text-gray-500">
                    <Store className="h-3 w-3" />
                    {hit.tenantName}
                  </span>
                )}
                {hit.city && (
                  <span className="flex items-center gap-1 text-[11px] text-gray-500">
                    <MapPin className="h-3 w-3" />
                    {hit.city}
                  </span>
                )}
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold text-gray-900">
              {formatPrice(hit.price)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
