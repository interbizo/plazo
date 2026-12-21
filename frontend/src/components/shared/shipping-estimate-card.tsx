"use client";

import { AlertCircle, Loader2, MapPin, Truck } from "lucide-react";
import { ShippingDestinationSelect } from "@/components/ui/shipping-destination-select";
import type { useShippingEstimate } from "@/hooks/use-shipping-estimate";
import { formatPrice } from "@/lib/utils";

type ShippingState = ReturnType<typeof useShippingEstimate>;

interface ShippingEstimateCardProps {
  shipping: ShippingState;
  /** Nonaktifkan seluruh kontrol saat proses checkout berlangsung. */
  disabled?: boolean;
}

const PROCESSING_TEXT: Record<string, string> = {
  locating: "Mendeteksi lokasi Anda...",
  resolving: "Mencocokkan wilayah dengan layanan ongkir...",
  calculating: "Menghitung ongkir...",
};

function optionKey(option: { courierCode: string; service: string }) {
  return `${option.courierCode}|${option.service}`;
}

function formatWeight(gram?: number) {
  if (!gram || gram <= 0) return "";
  if (gram < 1000) return `${gram} g`;
  const kg = gram / 1000;
  return `${Number.isInteger(kg) ? kg : kg.toFixed(2)} kg`;
}

/**
 * Kartu estimasi ongkir untuk halaman detail produk.
 *
 * Menampilkan status deteksi (lokasi/ongkir), tombol "Gunakan Lokasi Saya (GPS)",
 * dan dropdown pencarian kecamatan tujuan yang SELALU tampil agar pembeli dapat
 * memilih lokasi secara manual kapan pun (termasuk mengganti hasil GPS).
 */
export function ShippingEstimateCard({
  shipping,
  disabled = false,
}: ShippingEstimateCardProps) {
  const { status, estimate, options, selectedOption, destination, error, isLoading } =
    shipping;
  const isBusy = isLoading || disabled;

  const courierLabel = estimate
    ? [estimate.courierName, estimate.service].filter(Boolean).join(" ")
    : "";

  return (
    <div
      id="shipping-estimate-card"
      className="mt-4 rounded-xl border border-gray-200 bg-white p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <Truck className="h-4 w-4 text-blue-600" />
          Estimasi Ongkir
        </h3>
        <button
          type="button"
          onClick={() => {
            void shipping.estimateViaGps().catch(() => {});
          }}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <MapPin className="h-3.5 w-3.5" />
          )}
          Gunakan Lokasi Saya (GPS)
        </button>
      </div>

      <div className="mt-3 text-sm">
        {isLoading ? (
          <p className="flex items-center gap-2 text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            {PROCESSING_TEXT[status] ?? "Memproses..."}
          </p>
        ) : estimate ? (
          <div className="rounded-lg bg-emerald-50/70 p-3 text-emerald-900">
            <p className="flex items-start gap-2 font-medium">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              {estimate.destinationLabel || destination?.label || "Lokasi terpilih"}
            </p>

            {options.length > 1 && (
              <div className="mt-2 pl-6">
                <label className="mb-1 block text-xs text-emerald-700">
                  Pilih ekspedisi &amp; layanan
                </label>
                <select
                  value={selectedOption ? optionKey(selectedOption) : ""}
                  onChange={(event) => {
                    const found = options.find(
                      (opt) => optionKey(opt) === event.target.value,
                    );
                    if (found) shipping.selectOption(found);
                  }}
                  disabled={isBusy}
                  className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-sm text-gray-900 focus:border-emerald-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {options.map((opt) => (
                    <option key={optionKey(opt)} value={optionKey(opt)}>
                      {`${opt.courierName} ${opt.service} · ${formatPrice(opt.cost)}${
                        opt.etd ? ` · ${opt.etd}` : ""
                      }`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-2 flex items-baseline justify-between gap-2 pl-6">
              <span className="text-xs text-emerald-700">
                {courierLabel || "Kurir Toko"}
                {estimate.etd ? ` · ${estimate.etd}` : ""}
                {estimate.weightGram ? ` · ${formatWeight(estimate.weightGram)}` : ""}
              </span>
              <span className="font-semibold">{formatPrice(estimate.cost)}</span>
            </div>
            {estimate.mapsUrl && (
              <a
                href={estimate.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 block pl-6 text-xs text-emerald-700 underline hover:text-emerald-900"
              >
                Lihat lokasi di peta
              </a>
            )}
          </div>
        ) : status === "error" ? (
          <p className="flex items-start gap-2 text-amber-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error ||
              "Gagal mendeteksi lokasi. Pilih kecamatan tujuan secara manual."}
          </p>
        ) : (
          <p className="text-gray-500">
            Deteksi lokasi otomatis atau pilih kecamatan tujuan di bawah untuk
            melihat tarif ongkir.
          </p>
        )}
      </div>

      <div className="mt-3">
        <label className="mb-1 block text-xs font-medium text-gray-500">
          Atau pilih kecamatan/kota tujuan secara manual
        </label>
        <ShippingDestinationSelect
          value={destination?.id ?? null}
          selectedLabel={destination?.label}
          disabled={isBusy}
          onSelect={(dest) => {
            void shipping.estimateFromDestination(dest).catch(() => {});
          }}
          placeholder="Cari kecamatan/kota tujuan..."
        />
      </div>
    </div>
  );
}
