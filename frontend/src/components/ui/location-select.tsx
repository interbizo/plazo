"use client";

import { useEffect, useState } from "react";
import { regionApi, type RegionItem } from "@/services/region.service";
import { SearchableSelect } from "@/components/ui/searchable-select";

/**
 * Normalisasi nama wilayah untuk perbandingan: jadikan huruf besar dan rapikan
 * spasi. Prefiks "KOTA"/"KABUPATEN" SENGAJA dipertahankan agar "KOTA BANDUNG"
 * tidak dianggap sama dengan "KABUPATEN BANDUNG".
 */
function normalizeLocationName(value?: string) {
  return (value || "").toUpperCase().replace(/\s+/g, " ").trim();
}

/**
 * Cocokkan nilai terpilih (bisa berupa kode wilayah atau nama) dengan daftar
 * wilayah dari Wilayah.id.
 * Prioritas 1: kode wilayah unik. Prioritas 2: nama lengkap (dengan prefiks
 * KOTA/KABUPATEN tetap diperhatikan) sebagai fallback nilai lama berbasis nama.
 */
function findRegion(list: RegionItem[], value?: string) {
  if (!value) return undefined;

  const byCode = list.find((item) => item.code === value);
  if (byCode) return byCode;

  const target = normalizeLocationName(value);
  return list.find((item) => normalizeLocationName(item.name) === target);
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

  const toOptions = (items: RegionItem[]) =>
    items.map((item) => ({ value: item.code, label: item.name }));

  const handleProvince = (code: string) => {
    const item = provinces.find((p) => p.code === code);
    if (item) onProvinceChange?.(item.code, item.name);
  };

  const handleRegency = (code: string) => {
    const item = regencies.find((c) => c.code === code);
    if (item) onCityChange?.(item.code, item.name);
  };

  const handleDistrict = (code: string) => {
    const item = districts.find((d) => d.code === code);
    if (item) onDistrictChange?.(item.code, item.name);
  };

  const handleVillage = (code: string) => {
    const item = villages.find((v) => v.code === code);
    if (item) onVillageChange?.(item.code, item.name);
  };

  const mark = required ? <span className="text-red-500">*</span> : null;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {/* Provinsi */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Provinsi {mark}
          </label>
          <SearchableSelect
            value={matchedProvinceId}
            onChange={handleProvince}
            options={toOptions(provinces)}
            placeholder="Pilih Provinsi"
            searchPlaceholder="Cari provinsi..."
            disabled={disabled || loading.provinces}
            loading={loading.provinces}
            hasError={!!provinceError}
          />
          {provinceError && (
            <p className="mt-1 text-xs text-red-600">{provinceError}</p>
          )}
        </div>

        {/* Kota/Kabupaten */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Kota/Kabupaten {mark}
          </label>
          <SearchableSelect
            value={matchedRegencyId}
            onChange={handleRegency}
            options={toOptions(regencies)}
            placeholder={matchedProvinceId ? "Pilih Kota/Kabupaten" : "Pilih provinsi dulu"}
            searchPlaceholder="Cari kota/kabupaten..."
            disabled={!matchedProvinceId || disabled || loading.regencies}
            loading={loading.regencies}
            hasError={!!cityError}
          />
          {cityError && <p className="mt-1 text-xs text-red-600">{cityError}</p>}
        </div>

        {/* Kecamatan */}
        {showDistrict && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kecamatan {mark}
            </label>
            <SearchableSelect
              value={matchedDistrictId}
              onChange={handleDistrict}
              options={toOptions(districts)}
              placeholder={matchedRegencyId ? "Pilih Kecamatan" : "Pilih kota dulu"}
              searchPlaceholder="Cari kecamatan..."
              disabled={!matchedRegencyId || disabled || loading.districts}
              loading={loading.districts}
              hasError={!!districtError}
            />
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
            <SearchableSelect
              value={matchedVillageId}
              onChange={handleVillage}
              options={toOptions(villages)}
              placeholder={
                matchedDistrictId ? "Pilih Kelurahan/Desa" : "Pilih kecamatan dulu"
              }
              searchPlaceholder="Cari kelurahan..."
              disabled={!matchedDistrictId || disabled || loading.villages}
              loading={loading.villages}
              hasError={!!villageError}
            />
            {villageError && (
              <p className="mt-1 text-xs text-red-600">{villageError}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
