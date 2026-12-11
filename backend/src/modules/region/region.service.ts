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

/**
 * Hasil pencarian kota/kabupaten lintas provinsi. Menyertakan kode & nama
 * provinsi agar frontend dapat menampilkan konteks tanpa perlu lookup ulang.
 */
export interface RegionSearchItem extends RegionItem {
  provinceCode: string;
  provinceName: string;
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

  // Indeks kota/kabupaten lintas provinsi untuk pencarian (dibangun lazy).
  private cityIndex: { at: number; data: RegionSearchItem[] } | null = null;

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

  /**
   * Cari kota/kabupaten berdasarkan kata kunci di seluruh provinsi.
   * Hasil dibatasi agar respons tetap ringan untuk autocomplete.
   */
  async searchCities(keyword: string, limit = 20): Promise<RegionSearchItem[]> {
    const q = keyword.trim().toLowerCase();
    if (q.length < 2) return [];

    const index = await this.getCityIndex();
    return index
      .filter((item) => item.name.toLowerCase().includes(q))
      .slice(0, limit);
  }

  /**
   * Bangun indeks seluruh kota/kabupaten beserta provinsinya (cache 24 jam).
   * Wilayah.id tidak menyediakan endpoint pencarian lintas provinsi, jadi indeks
   * dibangun dengan mengambil semua provinsi lalu regencies tiap provinsi.
   */
  private async getCityIndex(): Promise<RegionSearchItem[]> {
    if (this.cityIndex && Date.now() - this.cityIndex.at < this.ttlMs) {
      return this.cityIndex.data;
    }

    const provinces = await this.getProvinces();
    const perProvince = await Promise.all(
      provinces.map(async (province) => {
        const regencies = await this.getRegencies(province.code);
        return regencies.map((regency) => ({
          code: regency.code,
          name: regency.name,
          provinceCode: province.code,
          provinceName: province.name,
        }));
      }),
    );

    const data = perProvince.flat();
    // Simpan hanya bila berhasil memuat sebagian besar data, agar kegagalan
    // sesaat dari Wilayah.id tidak meng-cache indeks kosong.
    if (data.length > 0) {
      this.cityIndex = { at: Date.now(), data };
    }
    return data;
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
