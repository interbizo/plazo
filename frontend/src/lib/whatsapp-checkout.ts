export interface WhatsAppCheckoutShippingEstimate {
  courierName?: string;
  courierCode?: string;
  service?: string;
  cost: number;
  etd?: string;
  destinationLabel?: string;
  weightGram?: number;
  /** Link Google Maps lokasi pembeli (opsional). */
  mapsUrl?: string;
}

export interface WhatsAppCheckoutTemplate {
  phoneNumber: string;
  buyerName?: string | null;
  buyerAddress?: string | null;
  itemLabel: "Produk" | "Layanan";
  itemName: string;
  price: number;
  itemUrl: string;
  optionLabel?: string | null;
  optionValue?: string | null;
  quantity?: number;
  shippingEstimate?: WhatsAppCheckoutShippingEstimate | null;
  /** Catatan tambahan yang ditempel di akhir pesan (mis. peringatan GPS/ongkir). */
  note?: string | null;
  /** Template "auto text" yang dapat diubah admin (lihat AUTO_TEXT_PLACEHOLDERS). */
  autoTextTemplate?: string | null;
}

// ============================================
// AUTO TEXT (Pesan WhatsApp otomatis dari data lead)
// ============================================

/** Key PlatformSetting tempat template auto text disimpan. */
export const WHATSAPP_AUTO_TEXT_KEY = "whatsapp.auto_text_template";

export interface AutoTextPlaceholder {
  key: string;
  label: string;
  sample: string;
}

/**
 * Daftar placeholder yang didukung pada template auto text.
 * Placeholder non-wajib akan menghapus barisnya bila datanya kosong.
 */
export const AUTO_TEXT_PLACEHOLDERS: AutoTextPlaceholder[] = [
  { key: "nama", label: "Nama pembeli", sample: "Budi Santoso" },
  { key: "jenis", label: "Jenis (Produk/Layanan)", sample: "Produk" },
  { key: "produk", label: "Nama produk/layanan", sample: "Sepatu Sneakers Pria" },
  { key: "harga", label: "Harga satuan", sample: "Rp 250.000" },
  { key: "jumlah", label: "Jumlah", sample: "2" },
  { key: "subtotal", label: "Subtotal", sample: "Rp 500.000" },
  { key: "opsi", label: "Varian/Paket", sample: "Varian: Merah" },
  { key: "alamat", label: "Alamat pembeli", sample: "Jl. Merdeka No. 1, Jakarta" },
  { key: "tujuan", label: "Tujuan ongkir", sample: "Jakarta" },
  { key: "peta", label: "Link peta lokasi", sample: "https://www.google.com/maps?q=-6.2,106.8" },
  { key: "kurir", label: "Ekspedisi & layanan", sample: "JNE REG" },
  { key: "berat", label: "Berat total", sample: "1 kg" },
  { key: "ongkir", label: "Ongkos kirim", sample: "Rp 20.000" },
  { key: "etd", label: "Estimasi tiba", sample: "2 hari" },
  { key: "total", label: "Total estimasi", sample: "Rp 520.000" },
  { key: "link", label: "Link produk/layanan", sample: "https://plazo.id/products/sepatu" },
];

/** Placeholder wajib — barisnya tidak dihapus meski data kosong. */
const REQUIRED_PLACEHOLDER_KEYS = ["nama", "jenis", "produk", "harga", "link"];

/** Template bawaan bila admin belum mengatur auto text. */
export const DEFAULT_WHATSAPP_AUTO_TEXT = [
  "Halo, saya {nama} ingin {jenis}: {produk}",
  "",
  "Harga: {harga}",
  "Jumlah: {jumlah}",
  "Opsi: {opsi}",
  "Lokasi saya di: {tujuan}",
  "Peta lokasi: {peta}",
  "Ekspedisi: {kurir}",
  "Berat: {berat}",
  "Estimasi ongkir: {ongkir}",
  "Link: {link}",
].join("\n");

function applyAutoText(template: string, vars: Record<string, string>): string {
  const lines = template.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  for (const line of lines) {
    const keys = [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    const hasEmptyOptional = keys.some(
      (key) =>
        !REQUIRED_PLACEHOLDER_KEYS.includes(key) && (vars[key] ?? "") === "",
    );
    if (hasEmptyOptional) continue;

    out.push(
      line.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "").replace(/\s+$/, ""),
    );
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Bangun pesan auto text dari template + data listing/lead. */
export function buildAutoTextMessage(
  template: string,
  vars: Partial<Record<string, string>>,
): string {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(vars)) {
    normalized[key] = value ?? "";
  }
  return applyAutoText(template, normalized);
}

function normalizeWhatsAppNumber(phoneNumber: string) {
  const digits = phoneNumber.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

function formatCheckoutPrice(price: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);
}

function formatShippingEtd(etd?: string) {
  const value = etd?.trim();
  if (!value) return "";
  return /\b(day|hari)\b/i.test(value) ? value : `${value} hari`;
}

function formatShippingWeight(gram?: number) {
  if (!gram || gram <= 0) return "";
  if (gram < 1000) return `${gram} g`;
  const kg = gram / 1000;
  return `${Number.isInteger(kg) ? kg : kg.toFixed(2)} kg`;
}

function formatCourierLabel(shipping?: WhatsAppCheckoutShippingEstimate | null) {
  if (!shipping) return "";
  return [shipping.courierName, shipping.service].filter(Boolean).join(" ");
}

export function createWhatsAppCheckoutUrl(template: WhatsAppCheckoutTemplate) {
  const phone = normalizeWhatsAppNumber(template.phoneNumber);
  if (!phone) return "";

  const buyerName = template.buyerName?.trim() || "-";
  const safePrice = Number.isFinite(Number(template.price)) ? Number(template.price) : 0;
  const safeQuantity = template.quantity && template.quantity > 0 ? template.quantity : 0;
  const itemTotal = safeQuantity ? safePrice * safeQuantity : safePrice;
  const shippingCost = template.shippingEstimate?.cost || 0;
  const grandTotal = itemTotal + shippingCost;

  const customTemplate = template.autoTextTemplate?.trim();

  let message: string;
  if (customTemplate) {
    message = buildAutoTextMessage(customTemplate, {
      nama: buyerName,
      jenis: template.itemLabel,
      produk: template.itemName,
      harga: formatCheckoutPrice(safePrice),
      jumlah: safeQuantity ? String(safeQuantity) : "",
      subtotal: safeQuantity ? formatCheckoutPrice(itemTotal) : "",
      opsi:
        template.optionLabel && template.optionValue
          ? `${template.optionLabel}: ${template.optionValue}`
          : "",
      alamat: template.buyerAddress?.trim() || "",
      tujuan: template.shippingEstimate?.destinationLabel || "",
      peta: template.shippingEstimate?.mapsUrl || "",
      kurir: formatCourierLabel(template.shippingEstimate),
      berat: formatShippingWeight(template.shippingEstimate?.weightGram),
      ongkir: template.shippingEstimate ? formatCheckoutPrice(shippingCost) : "",
      etd: template.shippingEstimate?.etd
        ? formatShippingEtd(template.shippingEstimate.etd)
        : "",
      total: template.shippingEstimate ? formatCheckoutPrice(grandTotal) : "",
      link: template.itemUrl,
    });

    if (!message) {
      message = `Halo, saya ${buyerName} ingin menanyakan ${template.itemName}.`;
    }
  } else {
    const details = [
      `Nama: ${buyerName}`,
      `${template.itemLabel}: ${template.itemName}`,
      template.optionLabel && template.optionValue
        ? `${template.optionLabel}: ${template.optionValue}`
        : null,
      `Harga: ${formatCheckoutPrice(safePrice)}`,
      safeQuantity ? `Jumlah: ${safeQuantity}` : null,
      safeQuantity ? `Subtotal: ${formatCheckoutPrice(itemTotal)}` : null,
      template.buyerAddress?.trim() ? `Alamat: ${template.buyerAddress.trim()}` : null,
      template.shippingEstimate?.destinationLabel
        ? `Tujuan ongkir: ${template.shippingEstimate.destinationLabel}`
        : null,
      template.shippingEstimate?.mapsUrl
        ? `Peta lokasi: ${template.shippingEstimate.mapsUrl}`
        : null,
      formatCourierLabel(template.shippingEstimate)
        ? `Ekspedisi: ${formatCourierLabel(template.shippingEstimate)}`
        : null,
      formatShippingWeight(template.shippingEstimate?.weightGram)
        ? `Berat: ${formatShippingWeight(template.shippingEstimate?.weightGram)}`
        : null,
      template.shippingEstimate
        ? `Ongkir: ${formatCheckoutPrice(shippingCost)}`
        : null,
      template.shippingEstimate?.etd
        ? `Estimasi tiba: ${formatShippingEtd(template.shippingEstimate.etd)}`
        : null,
      template.shippingEstimate ? `Total estimasi: ${formatCheckoutPrice(grandTotal)}` : null,
      `Link: ${template.itemUrl}`,
    ].filter(Boolean);

    message = ["Halo, saya ingin checkout.", "", ...details].join("\n");
  }

  const note = template.note?.trim();
  if (note) {
    message = `${message}\n\n${note}`;
  }

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
