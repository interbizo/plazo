"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { regionApi, type RegionItem } from "@/services/region.service";

function normalizeLocationName(value?: string) {
  return (value || "")
    .toUpperCase()
    .replace(/^(KOTA|KABUPATEN)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Cocokkan nilai terpilih (bisa berupa kode wilayah atau nama) dengan daftar
 * wilayah dari Wilayah.id. Mendukung nilai lama yang tersimpan sebagai nama.
 */
function findRegion(list: RegionItem[], value?: string) {
  if (!value) return undefined;
  return list.find(
    (item) =>
      item.code === value ||
      normalizeLocationName(item.name) === normalizeLocationName(value),
  );
}

interface LocationSelectProps {
  provinceValue?: string;
  cityValue?: string;
  districtValue?: string;
  villageValue?: string;
  onProvinceChange?: (provinceId: string, provinceName: string) => void;
  onCityChange?: (cityId: string, cityName: string) => void;
  onDistrictChange?: (districtId: string, districtName: string) => void;
  onVillageChange?: (villageId: string, villageName: string) => void;
  provinceError?: string;
  cityError?: string;
  districtError?: string;
  villageError?: string;
  required?: boolean;
  showDistrict?: boolean;
  showVillage?: boolean;
  disabled?: boolean;
}

export function LocationSelect({
  provinceValue = "",
  cityValue = "",
  districtValue = "",
  villageValue = "",
  onProvinceChange,
  onCityChange,
  onDistrictChange,
  onVillageChange,
  provinceError,
  cityError,
  districtError,
  villageError,
  required = false,
  showDistrict = false,
  showVillage = false,
  disabled = false,
}: LocationSelectProps) {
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

  const selectedProvince = findRegion(provinces, provinceValue);
  const selectedRegency = findRegion(regencies, cityValue);
  const selectedDistrict = findRegion(districts, districtValue);
  const selectedVillage = findRegion(villages, villageValue);

  const matchedProvinceId = selectedProvince?.code || "";
  const matchedRegencyId = selectedRegency?.code || "";
  const matchedDistrictId = selectedDistrict?.code || "";
  const matchedVillageId = selectedVillage?.code || "";

  // Provinsi
  useEffect(() => {
    let cancelled = false;
    setLoading((s) => ({ ...s, provinces: true }));
    regionApi
      .getProvinces()
      .then(({ data }) => {
        if (!cancelled) setProvinces(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("[LocationSelect] Failed to fetch provinces:", error);
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, provinces: false }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Kota/Kabupaten
  useEffect(() => {
    if (!matchedProvinceId) {
      setRegencies([]);
      setDistricts([]);
      setVillages([]);
      return;
    }
    let cancelled = false;
    setLoading((s) => ({ ...s, regencies: true }));
    regionApi
      .getRegencies(matchedProvinceId)
      .then(({ data }) => {
        if (!cancelled) setRegencies(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("[LocationSelect] Failed to fetch cities:", error);
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, regencies: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [matchedProvinceId]);

  // Kecamatan
  useEffect(() => {
    if (!matchedRegencyId) {
      setDistricts([]);
      setVillages([]);
      return;
    }
    let cancelled = false;
    setLoading((s) => ({ ...s, districts: true }));
    regionApi
      .getDistricts(matchedRegencyId)
      .then(({ data }) => {
        if (!cancelled) setDistricts(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("[LocationSelect] Failed to fetch districts:", error);
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, districts: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [matchedRegencyId]);

  // Kelurahan/Desa
  useEffect(() => {
    if (!showVillage || !matchedDistrictId) {
      setVillages([]);
      return;
    }
    let cancelled = false;
    setLoading((s) => ({ ...s, villages: true }));
    regionApi
      .getVillages(matchedDistrictId)
      .then(({ data }) => {
        if (!cancelled) setVillages(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("[LocationSelect] Failed to fetch villages:", error);
      })
      .finally(() => {
        if (!cancelled) setLoading((s) => ({ ...s, villages: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [matchedDistrictId, showVillage]);

  const selectClass = (hasError?: boolean, isDisabled?: boolean) =>
    [
      "w-full appearance-none rounded-lg border px-3 py-2 pr-10 text-sm text-gray-900 focus:outline-none focus:ring-1",
      hasError
        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
        : "border-gray-300 focus:border-blue-500 focus:ring-blue-500",
      isDisabled ? "cursor-not-allowed bg-gray-50" : "bg-white",
    ].join(" ");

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
              value={matchedProvinceId}
              onChange={(event) => {
                const item = provinces.find((p) => p.code === event.target.value);
                if (item) onProvinceChange?.(item.code, item.name);
              }}
              disabled={disabled || loading.provinces}
              className={selectClass(
                !!provinceError,
                disabled || loading.provinces,
              )}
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
          {provinceError && (
            <p className="mt-1 text-xs text-red-600">{provinceError}</p>
          )}
        </div>

        {/* Kota/Kabupaten */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Kota/Kabupaten {mark}
          </label>
          <div className="relative">
            <select
              value={matchedRegencyId}
              onChange={(event) => {
                const item = regencies.find((c) => c.code === event.target.value);
                if (item) onCityChange?.(item.code, item.name);
              }}
              disabled={!matchedProvinceId || disabled || loading.regencies}
              className={selectClass(
                !!cityError,
                !matchedProvinceId || disabled || loading.regencies,
              )}
            >
              <option value="">
                {!matchedProvinceId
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
          {cityError && <p className="mt-1 text-xs text-red-600">{cityError}</p>}
        </div>

        {/* Kecamatan */}
        {showDistrict && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kecamatan {mark}
            </label>
            <div className="relative">
              <select
                value={matchedDistrictId}
                onChange={(event) => {
                  const item = districts.find((d) => d.code === event.target.value);
                  if (item) onDistrictChange?.(item.code, item.name);
                }}
                disabled={!matchedRegencyId || disabled || loading.districts}
                className={selectClass(
                  !!districtError,
                  !matchedRegencyId || disabled || loading.districts,
                )}
              >
                <option value="">
                  {!matchedRegencyId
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
            {districtError && (
              <p className="mt-1 text-xs text-red-600">{districtError}</p>
            )}
          </div>
        )}

        {/* Kelurahan/Desa */}
        {showVillage && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kelurahan/Desa {mark}
            </label>
            <div className="relative">
              <select
                value={matchedVillageId}
                onChange={(event) => {
                  const item = villages.find((v) => v.code === event.target.value);
                  if (item) onVillageChange?.(item.code, item.name);
                }}
                disabled={!matchedDistrictId || disabled || loading.villages}
                className={selectClass(
                  !!villageError,
                  !matchedDistrictId || disabled || loading.villages,
                )}
              >
                <option value="">
                  {!matchedDistrictId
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
            {villageError && (
              <p className="mt-1 text-xs text-red-600">{villageError}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
