import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PrismaService } from "@modules/database/prisma.service";
import axios from "axios";
import { EstimateProductShippingDto } from "./shipping.dto";

interface ShippingDestinationRow {
  id?: number | string;
  label?: string;
  province_name?: string;
  city_name?: string;
  district_name?: string;
  subdistrict_name?: string;
  zip_code?: string;
}

export interface ShippingDestination {
  id: number;
  label: string;
  provinceName?: string;
  cityName?: string;
  districtName?: string;
  subdistrictName?: string;
  zipCode?: string;
}

interface RajaongkirCostRow {
  name?: string;
  code?: string;
  service?: string;
  description?: string;
  cost?: number | string;
  etd?: string;
}

export interface ShippingOption {
  courierName: string;
  courierCode: string;
  service: string;
  description?: string;
  cost: number;
  etd?: string;
}

@Injectable()
export class ShippingService {
  private readonly logger = new Logger(ShippingService.name);
  private readonly baseUrl =
    process.env.RAJAONGKIR_BASE_URL ||
    "https://rajaongkir.komerce.id/api/v1";

  constructor(private readonly prisma: PrismaService) {}

  async searchDestinations(
    search: string,
    limit = 10,
    offset = 0,
  ): Promise<ShippingDestination[]> {
    const keyword = search?.trim();
    if (!keyword || keyword.length < 3) {
      return [];
    }

    // Tanpa API key layanan ongkir, pencarian destinasi tidak tersedia.
    // Frontend memakai dropdown wilayah (Wilayah.id) + kode pos manual,
    // sehingga cukup kembalikan array kosong alih-alih melempar error.
    if (!this.isShippingApiConfigured()) {
      return [];
    }

    const payload = await this.getRajaongkir("/destination/domestic-destination", {
      search: keyword,
      limit,
      offset,
    });

    const rows: ShippingDestinationRow[] = Array.isArray(payload?.data) ? payload.data : [];
    return rows
      .map((row) => this.normalizeDestination(row))
      .filter((row): row is ShippingDestination => Boolean(row));
  }

  async estimateProduct(dto: EstimateProductShippingDto) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: dto.productId,
        deletedAt: null,
        isPublished: true,
        productType: "PHYSICAL",
        isDigital: false,
        tenant: {
          isActive: true,
          deletedAt: null,
        },
      },
      include: {
        tenant: {
          select: {
            city: true,
            province: true,
            shippingOriginId: true,
            shippingOriginLabel: true,
          },
        },
      },
    });

    if (!product) {
      throw new BadRequestException("Produk fisik tidak ditemukan");
    }

    const quantity = Math.max(1, dto.quantity || 1);
    const defaultWeight = Number(process.env.RAJAONGKIR_DEFAULT_WEIGHT_GRAM) || 1000;
    // Batas atas kewajaran berat satuan (gram). Nilai di luar rentang wajar
    // (mis. data kotor / tidak realistis) diperlakukan sebagai tidak valid.
    const maxUnitWeight =
      Number(process.env.RAJAONGKIR_MAX_UNIT_WEIGHT_GRAM) || 100000;
    // Berat satuan dalam GRAM. Bila data berat produk null/0/negatif atau di
    // luar batas wajar, pakai default (1 kg). Berat TIDAK digandakan — hanya
    // dikalikan jumlah beli (quantity).
    const rawUnitWeight = Number(product.weightGram);
    const unitWeightGram =
      Number.isFinite(rawUnitWeight) &&
      rawUnitWeight > 0 &&
      rawUnitWeight <= maxUnitWeight
        ? rawUnitWeight
        : defaultWeight;
    const weightGram = Math.max(1, Math.ceil(unitWeightGram * quantity));

    // Fallback aman saat layanan ongkir eksternal belum dikonfigurasi:
    // sediakan opsi "Kurir Toko" agar checkout tidak gagal (400/500).
    if (!this.isShippingApiConfigured()) {
      return this.buildManualShipping(product.tenant, dto.destinationId, weightGram);
    }

    const origin = await this.resolveOrigin(product.tenant);

    // Tanpa destinationId yang valid, jangan meneruskan "undefined" ke
    // RajaOngkir (memicu 400). Beri pesan yang jelas ke frontend.
    if (!Number.isInteger(dto.destinationId) || (dto.destinationId ?? 0) <= 0) {
      throw new BadRequestException(
        "Lokasi tujuan pengiriman belum ditentukan. Pilih kecamatan tujuan terlebih dahulu.",
      );
    }

    // Selalu gunakan daftar multi-ekspedisi aktif (tanpa mengunci ke kurir
    // tunggal bawaan tenant) agar pembeli punya banyak pilihan layanan.
    const courier = this.resolveCourier(dto.courier);

    const params = new URLSearchParams();
    params.set("origin", String(origin.id));
    params.set("destination", String(dto.destinationId));
    params.set("weight", String(weightGram));
    params.set("courier", courier);
    // Catatan: parameter "price=lowest" sengaja TIDAK dipakai agar RajaOngkir
    // mengembalikan seluruh layanan (REG, YES, OKE, EZ, SIUNT, dll.).

    // Log debug sementara agar nilai persis yang dikirim ke RajaOngkir terlihat.
    this.logger.debug(
      `RajaOngkir estimate -> origin=${origin.id} destination=${dto.destinationId} weight=${weightGram} courier=${courier}`,
    );

    const payload = await this.postRajaongkir("/calculate/domestic-cost", params);
    const rows: RajaongkirCostRow[] = Array.isArray(payload?.data) ? payload.data : [];
    // Parsing SEMUA layanan (REG, YES, EZ, SIUNT, GOKIL, dll.) lalu urutkan
    // dari harga termurah ke termahal sebelum dikirim ke frontend.
    const allOptions = rows
      .map((row) => this.normalizeCost(row))
      .filter((row): row is ShippingOption => Boolean(row))
      .sort((a, b) => a.cost - b.cost);

    // Ambil maksimal 2 layanan termurah dari tiap ekspedisi, lalu gabungkan dan
    // urutkan kembali dari yang paling murah sebelum dikirim ke frontend.
    const options = this.pickLowestPerCourier(allOptions, 2);

    if (!options.length) {
      throw new BadRequestException("Estimasi ongkir tidak tersedia untuk tujuan ini");
    }

    return {
      origin,
      destinationId: dto.destinationId,
      weightGram,
      courier,
      cheapest: options[0],
      options,
    };
  }

  private resolveOrigin(tenant: {
    city?: string | null;
    province?: string | null;
    shippingOriginId?: string | null;
    shippingOriginLabel?: string | null;
  }): ShippingDestination {
    // Prioritas 1: lokasi pengiriman yang dipilih seller di pengaturan toko
    // (ID kelurahan/kecamatan RajaOngkir V2). Selalu diutamakan.
    const storedOriginId = Number(tenant.shippingOriginId);
    if (Number.isInteger(storedOriginId) && storedOriginId > 0) {
      return {
        id: storedOriginId,
        label:
          tenant.shippingOriginLabel ||
          [tenant.city, tenant.province].filter(Boolean).join(", ") ||
          "Asal toko",
      };
    }

    // Prioritas 2: fallback tingkat operator (env) agar deployment tanpa
    // pengaturan per-toko tetap dapat menghitung ongkir.
    const defaultOriginId = Number(process.env.RAJAONGKIR_DEFAULT_ORIGIN_ID);
    if (Number.isInteger(defaultOriginId) && defaultOriginId > 0) {
      return {
        id: defaultOriginId,
        label: process.env.RAJAONGKIR_DEFAULT_ORIGIN_LABEL || "Asal toko",
      };
    }

    // Tidak ada origin yang dapat dipakai: minta seller mengatur lokasi kirim.
    throw new BadRequestException(
      "Lokasi pengiriman toko belum diatur. Atur lokasi pengiriman toko di Dashboard → Pengaturan Toko agar estimasi ongkir dapat dihitung.",
    );
  }

  private isShippingApiConfigured(): boolean {
    return Boolean(process.env.RAJAONGKIR_API_KEY);
  }

  /**
   * Fallback saat layanan ongkir eksternal (RajaOngkir) tidak dikonfigurasi.
   * Mengembalikan satu opsi "Kurir Toko" agar alur checkout tetap berjalan
   * dan biaya ongkir dikonfirmasi manual oleh penjual.
   */
  private buildManualShipping(
    tenant: {
      city?: string | null;
      province?: string | null;
      shippingOriginId?: string | null;
      shippingOriginLabel?: string | null;
    },
    destinationId: number | undefined,
    weightGram: number,
  ) {
    const storedOriginId = Number(tenant.shippingOriginId);
    const origin: ShippingDestination = {
      id: Number.isInteger(storedOriginId) && storedOriginId > 0 ? storedOriginId : 0,
      label:
        tenant.shippingOriginLabel ||
        [tenant.city, tenant.province].filter(Boolean).join(", ") ||
        "Asal toko",
    };

    const option: ShippingOption = {
      courierName: "Kurir Toko",
      courierCode: "manual",
      service: "Ongkir Manual",
      description: "Biaya ongkir akan dikonfirmasi oleh penjual",
      cost: Number(process.env.SHIPPING_FALLBACK_FLAT_RATE) || 0,
      etd: "-",
    };

    return {
      origin,
      destinationId: destinationId ?? 0,
      weightGram,
      courier: "manual",
      cheapest: option,
      options: [option],
      manual: true,
    };
  }

  /** Daftar ekspedisi default (multi-ekspedisi) bila tidak ada permintaan khusus. */
  private getDefaultCouriers(): string {
    return (
      process.env.RAJAONGKIR_DEFAULT_COURIERS ||
      process.env.RAJAONGKIR_DEFAULT_COURIER ||
      "jne:jnt:sicepat:anteraja:pos:tiki:ninja:idexpress"
    );
  }

  /** Pisahkan string kode kurir ":" menjadi daftar unik lowercase. */
  private parseCourierList(value?: string | null): string[] {
    return (value || "")
      .split(":")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
  }

  /**
   * Tentukan daftar ekspedisi yang dipakai saat memanggil RajaOngkir:
   * 1) Permintaan eksplisit dari frontend (`dto.courier`) selalu diprioritaskan.
   * 2) Tanpa permintaan: gunakan daftar multi-ekspedisi default. Kurir bawaan
   *    tenant tidak lagi dipakai sebagai pengunci, sehingga pembeli tetap dapat
   *    memilih ekspedisi lain.
   */
  private resolveCourier(requested?: string): string {
    const requestedList = this.parseCourierList(requested);
    if (requestedList.length) {
      return Array.from(new Set(requestedList)).join(":");
    }
    return Array.from(
      new Set(this.parseCourierList(this.getDefaultCouriers())),
    ).join(":");
  }

  /**
   * Ambil `maxPerCourier` layanan termurah untuk tiap ekspedisi. Input harus
   * sudah terurut menaik berdasarkan harga agar hasilnya tepat.
   */
  private pickLowestPerCourier(
    options: ShippingOption[],
    maxPerCourier = 2,
  ): ShippingOption[] {
    const grouped = new Map<string, ShippingOption[]>();
    for (const option of options) {
      const key = option.courierCode || option.courierName;
      const list = grouped.get(key);
      if (list) {
        if (list.length < maxPerCourier) list.push(option);
      } else {
        grouped.set(key, [option]);
      }
    }
    return Array.from(grouped.values())
      .flat()
      .sort((a, b) => a.cost - b.cost);
  }

  private normalizeDestination(
    row: ShippingDestinationRow,
  ): ShippingDestination | null {
    const id = Number(row.id);
    if (!Number.isInteger(id) || id <= 0) {
      return null;
    }

    return {
      id,
      label: row.label || [
        row.subdistrict_name,
        row.district_name,
        row.city_name,
        row.province_name,
        row.zip_code,
      ].filter(Boolean).join(", "),
      provinceName: row.province_name,
      cityName: row.city_name,
      districtName: row.district_name,
      subdistrictName: row.subdistrict_name,
      zipCode: row.zip_code,
    };
  }

  private normalizeCost(row: RajaongkirCostRow): ShippingOption | null {
    const cost = Number(row.cost);
    if (!Number.isFinite(cost) || cost < 0 || !row.service) {
      return null;
    }

    return {
      courierName: row.name || row.code || "Kurir",
      courierCode: row.code || "",
      service: row.service,
      description: row.description,
      cost,
      etd: row.etd,
    };
  }

  private async getRajaongkir(path: string, params: Record<string, unknown>) {
    this.ensureApiKey();

    try {
      const response = await axios.get(`${this.baseUrl}${path}`, {
        headers: { key: process.env.RAJAONGKIR_API_KEY },
        params,
        timeout: 10000,
      });
      return response.data;
    } catch (error) {
      this.handleRajaongkirError(error);
    }
  }

  private async postRajaongkir(path: string, data: URLSearchParams) {
    this.ensureApiKey();

    try {
      const response = await axios.post(`${this.baseUrl}${path}`, data, {
        headers: {
          key: process.env.RAJAONGKIR_API_KEY,
          "content-type": "application/x-www-form-urlencoded",
        },
        timeout: 10000,
      });
      return response.data;
    } catch (error) {
      this.handleRajaongkirError(error);
    }
  }

  private ensureApiKey() {
    if (!process.env.RAJAONGKIR_API_KEY) {
      throw new ServiceUnavailableException("API key layanan ongkir belum dikonfigurasi");
    }
  }

  private handleRajaongkirError(error: unknown): never {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const message = (error.response?.data as { meta?: { message?: string } })?.meta?.message;
      this.logger.warn(`RajaOngkir request failed: ${status || error.code || error.message}`);

      if (status && status >= 400 && status < 500) {
        throw new BadRequestException(message || "Permintaan ongkir tidak valid");
      }
    }

    throw new ServiceUnavailableException("Layanan ongkir belum tersedia");
  }
}