// Kunci platform setting berisi daftar kata kunci dasar (dipisah koma) yang
// dipakai sebagai bahan "Auto Text" pada field Meta Keywords produk.
export const PRODUCT_META_KEYWORDS_BASE_KEY = "product.meta_keywords_base";

const STOPWORDS = new Set([
  "dan", "atau", "untuk", "dengan", "yang", "di", "ke", "dari", "pada",
  "ini", "itu", "the", "and", "for", "with", "of", "to", "in", "on", "a",
]);

interface MetaKeywordSource {
  name?: string;
  tags?: string;
  categoryName?: string;
  baseKeywords?: string;
  limit?: number;
}

/**
 * Membangun saran Meta Keywords produk secara otomatis dari kategori, nama,
 * tag produk, dan kata kunci dasar yang diatur admin pada Pengaturan Platform.
 */
export function buildProductMetaKeywordSuggestions({
  name,
  tags,
  categoryName,
  baseKeywords,
  limit = 12,
}: MetaKeywordSource): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const push = (raw: string) => {
    const value = raw.trim().toLowerCase();
    if (value.length < 2 || seen.has(value)) return;
    seen.add(value);
    result.push(value);
  };

  // Nama kategori
  if (categoryName) push(categoryName);

  // Kata bermakna dari nama produk
  (name || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token))
    .forEach(push);

  // Tag produk
  (tags || "").split(",").forEach(push);

  // Kata kunci dasar dari pengaturan admin
  (baseKeywords || "").split(",").forEach(push);

  return result.slice(0, limit);
}
