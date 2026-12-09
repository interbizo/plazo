-- Add whatsappClickCount to Product and Service models
ALTER TABLE "Product" ADD COLUMN "whatsappClickCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Service" ADD COLUMN "whatsappClickCount" INTEGER NOT NULL DEFAULT 0;
