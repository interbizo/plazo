-- DEF-06: pelacakan lifecycle langganan otomatis pada Tenant
ALTER TABLE "Tenant" ADD COLUMN "planDowngradedAt" TIMESTAMP(3);
ALTER TABLE "Tenant" ADD COLUMN "deletionScheduledAt" TIMESTAMP(3);
CREATE INDEX "Tenant_deletionScheduledAt_idx" ON "Tenant"("deletionScheduledAt");

-- DEF-07: kunci listing (Product) saat paket tenant habis
ALTER TABLE "Product" ADD COLUMN "isLocked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN "lockedAt" TIMESTAMP(3);
CREATE INDEX "Product_isLocked_idx" ON "Product"("isLocked");

-- DEF-07: kunci listing (Service) saat paket tenant habis
ALTER TABLE "Service" ADD COLUMN "isLocked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Service" ADD COLUMN "lockedAt" TIMESTAMP(3);
CREATE INDEX "Service_isLocked_idx" ON "Service"("isLocked");
