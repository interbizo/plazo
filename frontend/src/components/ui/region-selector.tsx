"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { regionApi, type RegionItem } from "@/services/region.service";

/**
 * Nilai terpilih dari dropdown bertingkat wilayah (Wilayah.id).
 * `*Id` menyimpan kode wilayah, sedangkan `province|city|district|village`
 * menyimpan nama untuk disimpan bersama alamat.
 */
export interface RegionSelection {
  province: string;
  provinceId: string;
  city: string;
  cityId: string;
  district: string;
  districtId: string;
  village: string;
  villageId: string;
}

export const EMPTY_REGION_SELECTION: RegionSelection = {
  province: "",
  provinceId: "",
  city: "",
  cityId: "",
  district: "",
  districtId: "",
  village: "",
  villageId: "",
};

interface RegionSelectorProps {
  value: RegionSelection;
  onChange: (value: RegionSelection) => void;
  errors?: Partial<Record<keyof RegionSelection, string>>;
  required?: boolean;
  showVillage?: boolean;
  disabled?: boolean;
}

export function RegionSelector({
  value,
  onChange,
  errors,
  required = false,
  showVillage = true,
  disabled = false,
}: RegionSelectorProps) {
  const [provinces, setProvinces] = useState<RegionItem[]>([]);
  const [regencies, setRegencies] = useState<RegionItem[]>([]);
  const [districts, setDistricts] = useState<RegionItem[]>([]);
  const [villages, setVillages] = useState<RegionItem[]>([]);

  const [loading, setLoading] = useState({
    provinces: false,
    regencies: false,
    districts: false,
    villages: false,
  });
  const [error, setError] = useState("");

  // Provinsi
  useEffect(() => {
    let cancelled = false;
    setLoading((s) => ({ ...s, provinces: true }));
    regionApi
      .getProvinces()
      .then(({ data }) => {
        if (!cancelled) setProvinces(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setError("Gagal memuat data provinsi");
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, provinces: false }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Kabupaten/Kota
  useEffect(() => {
    if (!value.provinceId) {
      setRegencies([]);
      setDistricts([]);
      setVillages([]);
      return;
    }
    let cancelled = false;
    setLoading((s) => ({ ...s, regencies: true }));
    regionApi
      .getRegencies(value.provinceId)
      .then(({ data }) => {
        if (!cancelled) setRegencies(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setError("Gagal memuat data kota/kabupaten");
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, regencies: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [value.provinceId]);

  // Kecamatan
  useEffect(() => {
    if (!value.cityId) {
      setDistricts([]);
      setVillages([]);
      return;
    }
    let cancelled = false;
    setLoading((s) => ({ ...s, districts: true }));
    regionApi
      .getDistricts(value.cityId)
      .then(({ data }) => {
        if (!cancelled) setDistricts(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setError("Gagal memuat data kecamatan");
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, districts: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [value.cityId]);

  // Kelurahan/Desa
  useEffect(() => {
    if (!showVillage || !value.districtId) {
      setVillages([]);
      return;
    }
    let cancelled = false;
    setLoading((s) => ({ ...s, villages: true }));
    regionApi
      .getVillages(value.districtId)
      .then(({ data }) => {
        if (!cancelled) setVillages(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setError("Gagal memuat data kelurahan");
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, villages: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [value.districtId, showVillage]);

  const handleProvince = (code: string) => {
    const item = provinces.find((p) => p.code === code);
    onChange({
      ...EMPTY_REGION_SELECTION,
      province: item?.name || "",
      provinceId: code,
    });
  };

  const handleRegency = (code: string) => {
    const item = regencies.find((r) => r.code === code);
    onChange({
      ...value,
      city: item?.name || "",
      cityId: code,
      district: "",
      districtId: "",
      village: "",
      villageId: "",
    });
  };

  const handleDistrict = (code: string) => {
    const item = districts.find((d) => d.code === code);
    onChange({
      ...value,
      district: item?.name || "",
      districtId: code,
      village: "",
      villageId: "",
    });
  };

  const handleVillage = (code: string) => {
    const item = villages.find((v) => v.code === code);
    onChange({
      ...value,
      village: item?.name || "",
      villageId: code,
    });
  };

  const selectClass = (hasError?: boolean) =>
    `w-full appearance-none rounded-lg border px-3 py-2 pr-10 text-sm text-gray-900 focus:outline-none focus:ring-1 ${
      hasError
        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
        : "border-gray-300 focus:border-blue-500 focus:ring-blue-500"
    }`;

  const mark = required ? <span className="text-red-500">*</span> : null;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {/* Provinsi */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Provinsi {mark}
          </label>
          <div className="relative">
            <select
              value={value.provinceId}
              onChange={(e) => handleProvince(e.target.value)}
              disabled={disabled || loading.provinces}
              className={`${selectClass(!!errors?.province)} ${
                disabled || loading.provinces
                  ? "cursor-not-allowed bg-gray-50"
                  : "bg-white"
              }`}
            >
              <option value="">
                {loading.provinces ? "Memuat provinsi..." : "Pilih Provinsi"}
              </option>
              {provinces.map((province) => (
                <option key={province.code} value={province.code}>
                  {province.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          </div>
          {errors?.province && (
            <p className="mt-1 text-xs text-red-600">{errors.province}</p>
          )}
        </div>

        {/* Kota/Kabupaten */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Kota/Kabupaten {mark}
          </label>
          <div className="relative">
            <select
              value={value.cityId}
              onChange={(e) => handleRegency(e.target.value)}
              disabled={!value.provinceId || disabled || loading.regencies}
              className={`${selectClass(!!errors?.city)} ${
                !value.provinceId || disabled || loading.regencies
                  ? "cursor-not-allowed bg-gray-50"
                  : "bg-white"
              }`}
            >
              <option value="">
                {!value.provinceId
                  ? "Pilih provinsi dulu"
                  : loading.regencies
                    ? "Memuat..."
                    : "Pilih Kota/Kabupaten"}
              </option>
              {regencies.map((regency) => (
                <option key={regency.code} value={regency.code}>
                  {regency.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          </div>
          {errors?.city && (
            <p className="mt-1 text-xs text-red-600">{errors.city}</p>
          )}
        </div>

        {/* Kecamatan */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Kecamatan {mark}
          </label>
          <div className="relative">
            <select
              value={value.districtId}
              onChange={(e) => handleDistrict(e.target.value)}
              disabled={!value.cityId || disabled || loading.districts}
              className={`${selectClass(!!errors?.district)} ${
                !value.cityId || disabled || loading.districts
                  ? "cursor-not-allowed bg-gray-50"
                  : "bg-white"
              }`}
            >
              <option value="">
                {!value.cityId
                  ? "Pilih kota dulu"
                  : loading.districts
                    ? "Memuat..."
                    : "Pilih Kecamatan"}
              </option>
              {districts.map((district) => (
                <option key={district.code} value={district.code}>
                  {district.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          </div>
          {errors?.district && (
            <p className="mt-1 text-xs text-red-600">{errors.district}</p>
          )}
        </div>

        {/* Kelurahan/Desa */}
        {showVillage && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kelurahan/Desa {mark}
            </label>
            <div className="relative">
              <select
                value={value.villageId}
                onChange={(e) => handleVillage(e.target.value)}
                disabled={!value.districtId || disabled || loading.villages}
                className={`${selectClass(!!errors?.village)} ${
                  !value.districtId || disabled || loading.villages
                    ? "cursor-not-allowed bg-gray-50"
                    : "bg-white"
                }`}
              >
                <option value="">
                  {!value.districtId
                    ? "Pilih kecamatan dulu"
                    : loading.villages
                      ? "Memuat..."
                      : "Pilih Kelurahan/Desa"}
                </option>
                {villages.map((village) => (
                  <option key={village.code} value={village.code}>
                    {village.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            </div>
            {errors?.village && (
              <p className="mt-1 text-xs text-red-600">{errors.village}</p>
            )}
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
