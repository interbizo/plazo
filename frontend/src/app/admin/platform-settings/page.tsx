"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import toast from "react-hot-toast";
import {
  SlidersHorizontal,
  AlertTriangle,
  Database,
  Trash2,
  Shield,
  Zap,
  BookOpen,
  FileText,
  MessageSquare,
  MessageCircle,
  Gift,
  CreditCard,
  Upload,
  X,
} from "lucide-react";
import {
  platformSettingsService,
  PlatformSetting,
  CacheStats,
} from "@/services/platform-settings.service";
import {
  AUTO_TEXT_PLACEHOLDERS,
  DEFAULT_WHATSAPP_AUTO_TEXT,
  WHATSAPP_AUTO_TEXT_KEY,
  buildAutoTextMessage,
} from "@/lib/whatsapp-checkout";
import {
  PRODUCT_META_KEYWORDS_BASE_KEY,
  buildProductMetaKeywordSuggestions,
} from "@/lib/product-meta-keywords";
import { uploadApi } from "@/services/upload.service";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { getErrorMessage } from "@/lib/api";

const MODULE_ICONS: Record<string, React.ReactNode> = {
  "module.forum": <MessageSquare className="h-5 w-5" />,
  "module.article": <BookOpen className="h-5 w-5" />,
  "module.jobs": <FileText className="h-5 w-5" />,
  "module.referral": <Gift className="h-5 w-5" />,
};

const MODULE_LABELS: Record<string, string> = {
  "module.forum": "Forum Diskusi",
  "module.article": "Artikel",
  "module.jobs": "Jobs",
  "module.referral": "Program Referral",
};

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [cacheStats, setCacheStats] = useState<CacheStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [clearingCache, setClearingCache] = useState(false);
  const [activeTab, setActiveTab] = useState<"modules" | "maintenance" | "cache" | "payment" | "autotext">("modules");
  const [confirmFlush, setConfirmFlush] = useState("");
  const [isUploadingQris, setIsUploadingQris] = useState(false);
  const qrisInputRef = useRef<HTMLInputElement>(null);

  const [pendingToggle, setPendingToggle] = useState<{
    key: string;
    currentValue: string;
    label: string;
  } | null>(null);

  const [pendingMaintenanceToggle, setPendingMaintenanceToggle] = useState<boolean | null>(null);

  const [maintenanceForm, setMaintenanceForm] = useState({
    title: "",
    message: "",
    estimatedEnd: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    bankName: "",
    accountNumber: "",
    accountName: "",
    qrisImageUrl: "",
  });

  const [autoTextForm, setAutoTextForm] = useState({
    template: DEFAULT_WHATSAPP_AUTO_TEXT,
    metaKeywordsBase: "",
  });

  const loadSettings = useCallback(async () => {
    try {
      const data = await platformSettingsService.getAll();
      setSettings(data);
      const getVal = (key: string) => data.find((s) => s.key === key)?.value ?? "";
      setMaintenanceForm({
        title: getVal("maintenance.title"),
        message: getVal("maintenance.message"),
        estimatedEnd: getVal("maintenance.estimated_end"),
      });
      setPaymentForm({
        bankName: getVal("payment.bank_name"),
        accountNumber: getVal("payment.account_number"),
        accountName: getVal("payment.account_name"),
        qrisImageUrl: getVal("payment.qris_image_url"),
      });
      setAutoTextForm({
        template: getVal(WHATSAPP_AUTO_TEXT_KEY) || DEFAULT_WHATSAPP_AUTO_TEXT,
        metaKeywordsBase: getVal(PRODUCT_META_KEYWORDS_BASE_KEY),
      });
    } catch (error) {
      toast.error(`Gagal memuat platform settings: ${getErrorMessage(error)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCacheStats = useCallback(async () => {
    try {
      const stats = await platformSettingsService.getCacheStats();
      setCacheStats(stats);
    } catch {
      // Opsional
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadCacheStats();
  }, [loadSettings, loadCacheStats]);

  const isEnabled = (key: string) => settings.find((s) => s.key === key)?.value === "true";

  const executeToggle = async () => {
    if (!pendingToggle) return;
    const { key, currentValue, label } = pendingToggle;
    const newValue = currentValue === "true" ? "false" : "true";

    setUpdatingKey(key);
    try {
      const updated = await platformSettingsService.update(key, newValue);
      setSettings((prev) =>
        prev.map((s) => (s.key === key ? { ...s, value: updated.value } : s)),
      );
      toast.success(
        `${label} ${newValue === "true" ? "diaktifkan" : "dinonaktifkan"}`,
      );
    } catch (error) {
      toast.error(`Gagal mengubah status modul: ${getErrorMessage(error)}`);
    } finally {
      setUpdatingKey(null);
      setPendingToggle(null);
    }
  };

  const executeMaintenanceToggle = async () => {
    if (pendingMaintenanceToggle === null) return;
    const newValue = pendingMaintenanceToggle;

    setUpdatingKey("maintenance.enabled");
    try {
      await platformSettingsService.update("maintenance.enabled", String(newValue));
      setSettings((prev) =>
        prev.map((s) =>
          s.key === "maintenance.enabled" ? { ...s, value: String(newValue) } : s,
        ),
      );
      toast.success(
        newValue
          ? "Maintenance mode AKTIF — pengguna non-admin akan diarahkan ke halaman perbaikan"
          : "Maintenance mode DINONAKTIFKAN — sistem berjalan normal",
        { duration: 4000 },
      );
    } catch (error) {
      toast.error(`Gagal mengubah Maintenance mode: ${getErrorMessage(error)}`);
    } finally {
      setUpdatingKey(null);
      setPendingMaintenanceToggle(null);
    }
  };

  const handleSaveMaintenanceDetails = async () => {
    setUpdatingKey("maintenance.details");
    try {
      await Promise.all([
        platformSettingsService.update("maintenance.title", maintenanceForm.title),
        platformSettingsService.update("maintenance.message", maintenanceForm.message),
        platformSettingsService.update("maintenance.estimated_end", maintenanceForm.estimatedEnd),
      ]);
      toast.success("Detail pesan maintenance berhasil disimpan");
      loadSettings();
    } catch (error) {
      toast.error(`Gagal menyimpan detail maintenance: ${getErrorMessage(error)}`);
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleQrisUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("File QRIS harus berupa gambar");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran gambar QRIS maksimal 5MB");
      return;
    }

    setIsUploadingQris(true);
    try {
      const { data } = await uploadApi.uploadFile(file, "ATTACHMENT", "ADMIN_TOOL");
      setPaymentForm((prev) => ({ ...prev, qrisImageUrl: data.file.url }));
      toast.success("Gambar QRIS berhasil diunggah");
    } catch (error) {
      toast.error(`Gagal mengunggah QRIS: ${getErrorMessage(error)}`);
    } finally {
      setIsUploadingQris(false);
      if (qrisInputRef.current) qrisInputRef.current.value = "";
    }
  };

  const handleSavePayment = async () => {
    setUpdatingKey("payment.details");
    try {
      await Promise.all([
        platformSettingsService.update("payment.bank_name", paymentForm.bankName.trim()),
        platformSettingsService.update("payment.account_number", paymentForm.accountNumber.trim()),
        platformSettingsService.update("payment.account_name", paymentForm.accountName.trim()),
        platformSettingsService.update("payment.qris_image_url", paymentForm.qrisImageUrl.trim()),
      ]);
      toast.success("Pengaturan pembayaran berhasil disimpan");
      loadSettings();
    } catch (error) {
      toast.error(`Gagal menyimpan pengaturan pembayaran: ${getErrorMessage(error)}`);
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleSaveAutoText = async () => {
    setUpdatingKey("whatsapp.autotext");
    try {
      await Promise.all([
        platformSettingsService.update(
          WHATSAPP_AUTO_TEXT_KEY,
          autoTextForm.template,
          "Template pesan WhatsApp otomatis (auto text) dari data lead",
        ),
        platformSettingsService.update(
          PRODUCT_META_KEYWORDS_BASE_KEY,
          autoTextForm.metaKeywordsBase.trim(),
          "Kata kunci dasar untuk saran otomatis Meta Keywords produk",
        ),
      ]);
      toast.success("Pengaturan auto text berhasil disimpan");
      loadSettings();
    } catch (error) {
      toast.error(`Gagal menyimpan auto text: ${getErrorMessage(error)}`);
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleFlushAll = async () => {
    if (confirmFlush !== "CONFIRM") {
      toast.error('Ketik "CONFIRM" terlebih dahulu');
      return;
    }
    setClearingCache(true);
    try {
      const result = await platformSettingsService.flushAllCache();
      if (result.skipped) {
        toast.success("Penyimpanan cache tidak aktif, tidak ada yang perlu dibersihkan");
      } else {
        toast.success("Seluruh cache berhasil dibersihkan");
      }
      setConfirmFlush("");
      loadCacheStats();
    } catch (error) {
      toast.error(`Gagal membersihkan cache: ${getErrorMessage(error)}`);
    } finally {
      setClearingCache(false);
    }
  };

  const moduleSettings = settings.filter((s) => s.key.startsWith("module."));
  const maintenanceEnabled = isEnabled("maintenance.enabled");
  const autoTextPreview = buildAutoTextMessage(
    autoTextForm.template,
    Object.fromEntries(AUTO_TEXT_PLACEHOLDERS.map((p) => [p.key, p.sample])),
  );

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-2.5 text-blue-600">
            <SlidersHorizontal className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Platform Settings</h1>
            <p className="text-sm text-gray-500">
              Kelola modul platform dan maintenance mode
            </p>
          </div>
        </div>
      </div>

      {maintenanceEnabled && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 text-red-500" />
          <div>
            <p className="text-sm font-semibold text-red-800">Maintenance Mode Aktif</p>
            <p className="text-xs text-red-600">
              Semua pengguna non-admin saat ini melihat halaman perbaikan. Admin tetap dapat mengakses admin panel.
            </p>
          </div>
        </div>
      )}

      <div className="flex gap-1 rounded-xl bg-gray-100 p-1 w-fit">
        {([
          { id: "modules", label: "Toggle Module", icon: <Zap className="h-4 w-4" /> },
          { id: "maintenance", label: "Maintenance Mode", icon: <Shield className="h-4 w-4" /> },
          { id: "payment", label: "Pembayaran", icon: <CreditCard className="h-4 w-4" /> },
          { id: "autotext", label: "Auto Text", icon: <MessageCircle className="h-4 w-4" /> },
          { id: "cache", label: "Cache", icon: <Database className="h-4 w-4" /> },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.id
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "modules" && (
        <div className="space-y-4">
          <div className="grid gap-4">
            {moduleSettings.map((setting) => {
              const enabled = setting.value === "true";
              const label = MODULE_LABELS[setting.key] || setting.key;
              const isUpdating = updatingKey === setting.key;

              return (
                <div
                  key={setting.key}
                  className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all hover:border-gray-300"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`rounded-xl p-3 ${
                        enabled ? "bg-blue-50 text-blue-600" : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {MODULE_ICONS[setting.key] ?? <SlidersHorizontal className="h-5 w-5" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-gray-900">{label}</p>
                        <Badge variant={enabled ? "success" : "danger"}>
                          {enabled ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <Switch
                    checked={enabled}
                    variant="primary"
                    disabled={isUpdating}
                    onCheckedChange={() =>
                      setPendingToggle({
                        key: setting.key,
                        currentValue: setting.value,
                        label,
                      })
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "maintenance" && (
        <div className="space-y-6">
          <div
            className={`rounded-xl border p-6 transition-all ${
              maintenanceEnabled
                ? "border-red-300 bg-red-50"
                : "border-gray-200 bg-white shadow-sm"
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-bold text-gray-900">Maintenance Mode</h3>
                  <Badge variant={maintenanceEnabled ? "danger" : "success"}>
                    {maintenanceEnabled ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-gray-500">
                  {maintenanceEnabled
                    ? "Semua pengunjung publik melihat halaman perbaikan. Admin tetap bisa login & akses admin panel."
                    : "Sistem berjalan normal untuk semua pengunjung."}
                </p>
              </div>

              <Switch
                checked={maintenanceEnabled}
                variant="danger"
                disabled={updatingKey === "maintenance.enabled"}
                onCheckedChange={() => setPendingMaintenanceToggle(!maintenanceEnabled)}
              />
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="font-semibold text-gray-900">Pengaturan Pesan Maintenance</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Judul Halaman</label>
              <input
                type="text"
                value={maintenanceForm.title}
                onChange={(e) => setMaintenanceForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Sedang Dalam Perbaikan"
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Pesan Untuk Pengunjung</label>
              <textarea
                rows={3}
                value={maintenanceForm.message}
                onChange={(e) => setMaintenanceForm((f) => ({ ...f, message: e.target.value }))}
                placeholder="Kami sedang melakukan pemeliharaan sistem..."
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Estimasi Selesai (Opsional)</label>
              <input
                type="datetime-local"
                value={maintenanceForm.estimatedEnd}
                onChange={(e) => setMaintenanceForm((f) => ({ ...f, estimatedEnd: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <Button
              onClick={handleSaveMaintenanceDetails}
              disabled={updatingKey === "maintenance.details"}
              isLoading={updatingKey === "maintenance.details"}
            >
              Simpan Perubahan Pesan
            </Button>
          </div>
        </div>
      )}

      {activeTab === "payment" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h3 className="font-semibold text-gray-900">Rekening Pembayaran Platform</h3>
              <p className="mt-1 text-sm text-gray-500">
                Nomor rekening dan QRIS ini akan ditampilkan ke mitra saat membayar langganan paket.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nama Bank</label>
                <input
                  type="text"
                  value={paymentForm.bankName}
                  onChange={(e) => setPaymentForm((f) => ({ ...f, bankName: e.target.value }))}
                  placeholder="Contoh: BCA"
                  className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nomor Rekening</label>
                <input
                  type="text"
                  value={paymentForm.accountNumber}
                  onChange={(e) => setPaymentForm((f) => ({ ...f, accountNumber: e.target.value }))}
                  placeholder="Contoh: 1234567890"
                  className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Atas Nama</label>
                <input
                  type="text"
                  value={paymentForm.accountName}
                  onChange={(e) => setPaymentForm((f) => ({ ...f, accountName: e.target.value }))}
                  placeholder="Contoh: PT Plazo Indonesia"
                  className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gambar QRIS (Statis)</label>
              {paymentForm.qrisImageUrl ? (
                <div className="relative inline-block">
                  <img
                    src={paymentForm.qrisImageUrl}
                    alt="QRIS"
                    className="h-56 w-56 rounded-lg border border-gray-200 object-contain bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setPaymentForm((f) => ({ ...f, qrisImageUrl: "" }))}
                    className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1.5 text-white hover:bg-red-600"
                    title="Hapus QRIS"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => qrisInputRef.current?.click()}
                  disabled={isUploadingQris}
                  className="flex h-40 w-full max-w-sm flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-500 transition-colors hover:border-blue-500"
                >
                  {isUploadingQris ? (
                    <Spinner />
                  ) : (
                    <>
                      <Upload className="mb-2 h-8 w-8 text-gray-400" />
                      <p className="text-sm">Klik untuk mengunggah gambar QRIS</p>
                      <p className="mt-1 text-xs text-gray-400">Format: JPG, PNG (Max 5MB)</p>
                    </>
                  )}
                </button>
              )}
              <input
                ref={qrisInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrisUpload}
                className="hidden"
              />
            </div>

            <Button
              onClick={handleSavePayment}
              disabled={updatingKey === "payment.details"}
              isLoading={updatingKey === "payment.details"}
            >
              Simpan Pengaturan Pembayaran
            </Button>
          </div>
        </div>
      )}

      {activeTab === "autotext" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-semibold text-gray-900">Template Auto Text WhatsApp</h3>
              <p className="mt-1 text-sm text-gray-500">
                Pesan otomatis yang terisi dari data lead saat pembeli menekan tombol
                WhatsApp pada halaman produk/jasa. Gunakan placeholder di bawah agar
                data terisi otomatis. Baris dengan placeholder opsional yang kosong akan
                dihapus otomatis.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Placeholder tersedia
              </label>
              <div className="flex flex-wrap gap-2">
                {AUTO_TEXT_PLACEHOLDERS.map((ph) => (
                  <button
                    key={ph.key}
                    type="button"
                    title={ph.label}
                    onClick={() =>
                      setAutoTextForm((f) => ({
                        ...f,
                        template: `${f.template}{${ph.key}}`,
                      }))
                    }
                    className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                  >
                    {`{${ph.key}}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Template Pesan
                </label>
                <textarea
                  rows={12}
                  value={autoTextForm.template}
                  onChange={(e) =>
                    setAutoTextForm((f) => ({ ...f, template: e.target.value }))
                  }
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pratinjau
                </label>
                <div className="h-full min-h-[8rem] whitespace-pre-wrap rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
                  {autoTextPreview || "Pratinjau kosong"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                onClick={handleSaveAutoText}
                disabled={updatingKey === "whatsapp.autotext"}
                isLoading={updatingKey === "whatsapp.autotext"}
              >
                Simpan Template Auto Text
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setAutoTextForm((f) => ({
                    ...f,
                    template: DEFAULT_WHATSAPP_AUTO_TEXT,
                  }))
                }
              >
                Gunakan Template Bawaan
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-semibold text-gray-900">Auto Text Meta Keywords Produk</h3>
              <p className="mt-1 text-sm text-gray-500">
                Kata kunci dasar (dipisah koma) yang dipakai sebagai bahan saran
                otomatis pada field Meta Keywords di form produk seller. Saran
                menggabungkan kategori, nama, tag produk, dan kata kunci dasar ini.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Kata Kunci Dasar
                </label>
                <textarea
                  rows={5}
                  value={autoTextForm.metaKeywordsBase}
                  onChange={(e) =>
                    setAutoTextForm((f) => ({ ...f, metaKeywordsBase: e.target.value }))
                  }
                  placeholder="jual beli online, umkm, produk lokal, toko online"
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Pisahkan setiap kata kunci dengan koma.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Contoh Saran Otomatis
                </label>
                <div className="min-h-[5rem] rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                  {(() => {
                    const preview = buildProductMetaKeywordSuggestions({
                      name: "Keripik Pisang Manis",
                      tags: "makanan, snack",
                      categoryName: "Makanan & Minuman",
                      baseKeywords: autoTextForm.metaKeywordsBase,
                    });
                    return preview.length === 0 ? (
                      <p className="text-sm text-gray-400">Belum ada saran</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {preview.map((kw) => (
                          <span
                            key={kw}
                            className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "cache" && (
        <div className="space-y-6">
          {cacheStats && !cacheStats.error && (
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500"></span>
                    </span>
                    <h3 className="font-semibold text-gray-900">Penyimpanan Cache Aktif</h3>
                  </div>
                  <p className="text-sm text-gray-500">
                    Sistem memori sementara aktif untuk mempercepat respons dan performa aplikasi.
                  </p>
                </div>
                <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-4 py-3 text-left sm:text-right">
                  <p className="text-xs font-medium text-emerald-800">Kapasitas Terpakai</p>
                  <p className="text-2xl font-bold text-emerald-900">
                    {cacheStats.used_memory_human || "-"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {cacheStats?.error && (
            <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
              Penyimpanan cache tidak aktif (Aplikasi tetap berjalan normal menggunakan database).
            </div>
          )}

          <div className="rounded-xl border border-red-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-red-600">
              <Trash2 className="h-5 w-5" />
              <h3 className="font-semibold">Hapus Semua Cache</h3>
            </div>
            <p className="text-sm text-gray-500">
              Menghapus seluruh data cache secara permanen (termasuk cache modul, notifikasi, dan lainnya). Data di database tetap aman. Gunakan hanya jika diperlukan.
            </p>
            <div className="flex gap-3">
              <input
                type="text"
                value={confirmFlush}
                onChange={(e) => setConfirmFlush(e.target.value)}
                placeholder='Ketik "CONFIRM" untuk membuka tombol'
                className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
              />
              <Button
                variant="danger"
                onClick={handleFlushAll}
                disabled={clearingCache || confirmFlush !== "CONFIRM"}
                isLoading={clearingCache}
              >
                Hapus Semua Cache
              </Button>
            </div>
          </div>
        </div>
      )}

      {pendingToggle && (
        <ConfirmDialog
          isOpen={!!pendingToggle}
          onClose={() => setPendingToggle(null)}
          onConfirm={executeToggle}
          title={`Konfirmasi Status Modul ${pendingToggle.label}`}
          message={`Apakah Anda yakin ingin ${
            pendingToggle.currentValue === "true" ? "MENONAKTIFKAN" : "MENGAKTIFKAN"
          } modul ${pendingToggle.label}? ${
            pendingToggle.currentValue === "true"
              ? "Menu publik akan disembunyikan dan modul tidak lagi dapat diakses oleh pengunjung."
              : "Modul akan langsung dapat diakses oleh semua pengunjung."
          }`}
          confirmText={pendingToggle.currentValue === "true" ? "Ya, Nonaktifkan" : "Ya, Aktifkan"}
          variant={pendingToggle.currentValue === "true" ? "danger" : "info"}
          isLoading={updatingKey === pendingToggle.key}
        />
      )}

      {pendingMaintenanceToggle !== null && (
        <ConfirmDialog
          isOpen={pendingMaintenanceToggle !== null}
          onClose={() => setPendingMaintenanceToggle(null)}
          onConfirm={executeMaintenanceToggle}
          title={`Konfirmasi Maintenance Mode`}
          message={`Apakah Anda yakin ingin ${
            pendingMaintenanceToggle ? "MENGAKTIFKAN" : "MENONAKTIFKAN"
          } Maintenance Mode? ${
            pendingMaintenanceToggle
              ? "Semua pengunjung publik akan langsung diarahkan ke halaman perbaikan (Sedang Dalam Perbaikan). Admin tetap dapat mengakses admin panel."
              : "Sistem akan kembali berjalan normal untuk semua pengguna."
          }`}
          confirmText={pendingMaintenanceToggle ? "Ya, Aktifkan Maintenance" : "Ya, Matikan Maintenance"}
          variant={pendingMaintenanceToggle ? "danger" : "info"}
          isLoading={updatingKey === "maintenance.enabled"}
        />
      )}
    </div>
  );
}
