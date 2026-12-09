import api from "@/lib/api";

/**
 * Data wilayah administratif dari Wilayah.id (via proxy backend).
 * Format respons dinormalisasi menjadi `{ code, name }`.
 */
export interface RegionItem {
  code: string;
  name: string;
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
};

export interface CitySearchItem {
  id: string;
  name: string;
  provinceId: string;
  province?: { name: string } | null;
}

/**
 * Pencarian kota berdasarkan kata kunci (lintas provinsi).
 * Menggunakan endpoint /api/location/cities/search yang mengquery tabel City lokal.
 */
export const locationApi = {
  searchCities: (q: string) =>
    api.get<{ data: CitySearchItem[] }>("/api/location/cities/search", {
      params: { q },
    }),
};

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
