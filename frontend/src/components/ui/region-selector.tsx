"use client";

import { useEffect, useState } from "react";
import { regionApi, type RegionItem } from "@/services/region.service";
import { SearchableSelect } from "@/components/ui/searchable-select";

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

  const toOptions = (items: RegionItem[]) =>
    items.map((item) => ({ value: item.code, label: item.name }));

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
            value={value.provinceId}
            onChange={handleProvince}
            options={toOptions(provinces)}
            placeholder="Pilih Provinsi"
            searchPlaceholder="Cari provinsi..."
            disabled={disabled || loading.provinces}
            loading={loading.provinces}
            hasError={!!errors?.province}
          />
          {errors?.province && (
            <p className="mt-1 text-xs text-red-600">{errors.province}</p>
          )}
        </div>

        {/* Kota/Kabupaten */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Kota/Kabupaten {mark}
          </label>
          <SearchableSelect
            value={value.cityId}
            onChange={handleRegency}
            options={toOptions(regencies)}
            placeholder={value.provinceId ? "Pilih Kota/Kabupaten" : "Pilih provinsi dulu"}
            searchPlaceholder="Cari kota/kabupaten..."
            disabled={!value.provinceId || disabled || loading.regencies}
            loading={loading.regencies}
            hasError={!!errors?.city}
          />
          {errors?.city && (
            <p className="mt-1 text-xs text-red-600">{errors.city}</p>
          )}
        </div>

        {/* Kecamatan */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Kecamatan {mark}
          </label>
          <SearchableSelect
            value={value.districtId}
            onChange={handleDistrict}
            options={toOptions(districts)}
            placeholder={value.cityId ? "Pilih Kecamatan" : "Pilih kota dulu"}
            searchPlaceholder="Cari kecamatan..."
            disabled={!value.cityId || disabled || loading.districts}
            loading={loading.districts}
            hasError={!!errors?.district}
          />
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
            <SearchableSelect
              value={value.villageId}
              onChange={handleVillage}
              options={toOptions(villages)}
              placeholder={
                value.districtId ? "Pilih Kelurahan/Desa" : "Pilih kecamatan dulu"
              }
              searchPlaceholder="Cari kelurahan..."
              disabled={!value.districtId || disabled || loading.villages}
              loading={loading.villages}
              hasError={!!errors?.village}
            />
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
