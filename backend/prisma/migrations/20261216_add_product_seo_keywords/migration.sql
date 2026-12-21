-- Multi-keyword / long-tail SEO per produk.
ALTER TABLE "Product"
ADD COLUMN "seoKeywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
