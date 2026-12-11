import api from "@/lib/api";

/**
 * Data wilayah administratif dari Wilayah.id (via proxy backend).
 * Format respons dinormalisasi menjadi `{ code, name }`.
 */
export interface RegionItem {
  code: string;
  name: string;
}

/** Hasil pencarian kota lintas provinsi dari Wilayah.id. */
export interface RegionSearchItem extends RegionItem {
  provinceCode: string;
  provinceName: string;
}

export const regionApi = {
  getProvinces: () => api.get<RegionItem[]>("/api/region/provinces"),

  getRegencies: (provinceCode: string) =>
    api.get<RegionItem[]>(
      `/api/region/regencies/${encodeURIComponent(provinceCode)}`,
    ),

  getDistricts: (regencyCode: string) =>
    api.get<RegionItem[]>(
      `/api/region/districts/${encodeURIComponent(regencyCode)}`,
    ),

  getVillages: (districtCode: string) =>
    api.get<RegionItem[]>(
      `/api/region/villages/${encodeURIComponent(districtCode)}`,
    ),

  /** Pencarian kota/kabupaten lintas provinsi (Wilayah.id). */
  searchCities: async (q: string): Promise<CitySearchItem[]> => {
    const { data } = await api.get<RegionSearchItem[]>("/api/region/search", {
      params: { q },
    });
    return (Array.isArray(data) ? data : []).map((item) => ({
      id: item.code,
      name: item.name,
      provinceId: item.provinceCode,
      province: item.provinceName ? { name: item.provinceName } : null,
    }));
  },
};

export interface CitySearchItem {
  id: string;
  name: string;
  provinceId: string;
  province?: { name: string } | null;
}

export const addressApi = {
  getMyAddresses: () => api.get("/api/addresses"),

  getDefaultAddress: () => api.get("/api/addresses/default"),

  createAddress: (data: {
    label: string;
    name: string;
    phone: string;
    address: string;
    province: string;
    provinceId?: string;
    city: string;
    cityId?: string;
    district: string;
    districtId?: string;
    postalCode: string;
    isDefault?: boolean;
  }) => api.post("/api/addresses", data),

  updateAddress: (id: string, data: unknown) =>
    api.put(`/api/addresses/${id}`, data),

  deleteAddress: (id: string) => api.delete(`/api/addresses/${id}`),

  setDefault: (id: string) => api.post(`/api/addresses/${id}/set-default`),
};
