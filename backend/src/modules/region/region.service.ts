import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";

/**
 * Data wilayah administratif Indonesia dari Wilayah.id (gratis, tanpa API key).
 * Sumber: https://wilayah.id
 *
 * Hasil dinormalisasi ke format konsisten `{ code, name }` agar mudah
 * dikonsumsi frontend untuk dropdown bertingkat.
 */
export interface RegionItem {
  code: string;
  name: string;
}

interface WilayahApiResponse {
  data?: Array<{ code?: string; name?: string }>;
}

@Injectable()
export class RegionService {
  private readonly logger = new Logger(RegionService.name);
  private readonly baseUrl =
    process.env.WILAYAH_API_BASE_URL || "https://wilayah.id/api";
  private readonly ttlMs = 24 * 60 * 60 * 1000; // data statis: cache 24 jam

  // Cache in-memory sederhana: cukup karena data wilayah sangat jarang berubah
  // dan tidak butuh Redis untuk kebutuhan ini (prinsip KISS).
  private readonly cache = new Map<string, { at: number; data: RegionItem[] }>();

  getProvinces(): Promise<RegionItem[]> {
    return this.fetchRegion("provinces.json");
  }

  getRegencies(provinceCode: string): Promise<RegionItem[]> {
    return this.fetchRegion(`regencies/${encodeURIComponent(provinceCode)}.json`);
  }

  getDistricts(regencyCode: string): Promise<RegionItem[]> {
    return this.fetchRegion(`districts/${encodeURIComponent(regencyCode)}.json`);
  }

  getVillages(districtCode: string): Promise<RegionItem[]> {
    return this.fetchRegion(`villages/${encodeURIComponent(districtCode)}.json`);
  }

  private async fetchRegion(path: string): Promise<RegionItem[]> {
    const cached = this.cache.get(path);
    if (cached && Date.now() - cached.at < this.ttlMs) {
      return cached.data;
    }

    try {
      const response = await axios.get<WilayahApiResponse>(
        `${this.baseUrl}/${path}`,
        { timeout: 10000 },
      );
      const rows = Array.isArray(response.data?.data) ? response.data.data : [];
      const data = rows
        .map((row) => ({
          code: String(row.code ?? "").trim(),
          name: String(row.name ?? "").trim(),
        }))
        .filter((row) => row.code && row.name);

      this.cache.set(path, { at: Date.now(), data });
      return data;
    } catch (error) {
      this.logger.warn(
        `Gagal memuat data wilayah "${path}" dari Wilayah.id: ${
          (error as Error)?.message
        }`,
      );
      // Kembalikan cache lama bila ada agar UI tetap punya data.
      return cached?.data ?? [];
    }
  }
}
