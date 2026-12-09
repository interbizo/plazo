"use client";

import { useEffect, useState } from "react";
import { addressApi } from "@/services/region.service";
import {
  RegionSelector,
  type RegionSelection,
} from "@/components/ui/region-selector";
import { MapPin, Plus, Check } from "lucide-react";

export interface ShippingData {
  name: string;
  phone: string;
  address: string;
  province: string;
  provinceId: string;
  city: string;
  cityId: string;
  district: string;
  districtId: string;
  postalCode: string;
  notes?: string;
}

interface SavedAddress extends ShippingData {
  id: string;
  label: string;
  isDefault: boolean;
}

interface ShippingFormProps {
  value: ShippingData | null;
  onChange: (data: ShippingData) => void;
  errors?: Partial<Record<keyof ShippingData, string>>;
}

const EMPTY_FORM: ShippingData = {
  name: "",
  phone: "",
  address: "",
  province: "",
  provinceId: "",
  city: "",
  cityId: "",
  district: "",
  districtId: "",
  postalCode: "",
  notes: "",
};

function toRegionSelection(data: ShippingData): RegionSelection {
  return {
    province: data.province,
    provinceId: data.provinceId,
    city: data.city,
    cityId: data.cityId,
    district: data.district,
    districtId: data.districtId,
    village: "",
    villageId: "",
  };
}

export function ShippingForm({ value, onChange, errors }: ShippingFormProps) {
  // Saved addresses
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  const [form, setForm] = useState<ShippingData>(value || EMPTY_FORM);

  // Load saved addresses
  useEffect(() => {
    addressApi
      .getMyAddresses()
      .then(({ data }) => {
        const addrs = Array.isArray(data) ? data : data?.data || [];
        setSavedAddresses(addrs);
        const defaultAddr = addrs.find((a: SavedAddress) => a.isDefault);
        if (defaultAddr && !value) {
          selectSavedAddress(defaultAddr);
        } else if (addrs.length === 0) {
          setShowNewForm(true);
        }
      })
      .catch(() => setShowNewForm(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateForm = (patch: Partial<ShippingData>) => {
    setForm((current) => {
      const updated = { ...current, ...patch };
      onChange(updated);
      return updated;
    });
  };

  const selectSavedAddress = (addr: SavedAddress) => {
    setSelectedSavedId(addr.id);
    setShowNewForm(false);
    const data: ShippingData = {
      name: addr.name,
      phone: addr.phone,
      address: addr.address,
      province: addr.province,
      provinceId: addr.provinceId || "",
      city: addr.city,
      cityId: addr.cityId || "",
      district: addr.district,
      districtId: addr.districtId || "",
      postalCode: addr.postalCode,
      notes: "",
    };
    setForm(data);
    onChange(data);
  };

  const inputClass = (field: keyof ShippingData) =>
    `w-full rounded-lg border px-3 py-2.5 text-sm focus:outline-none focus:ring-1 ${
      errors?.[field]
        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
        : "border-gray-300 focus:border-blue-500 focus:ring-blue-500"
    }`;

  return (
    <div className="space-y-4">
      <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
        <MapPin className="h-5 w-5 text-blue-600" />
        Alamat Pengiriman
      </h3>

      {/* Saved Addresses */}
      {savedAddresses.length > 0 && (
        <div className="space-y-2">
          {savedAddresses.map((addr) => (
            <button
              key={addr.id}
              type="button"
              onClick={() => selectSavedAddress(addr)}
              className={`w-full text-left rounded-lg border-2 p-3 transition-colors ${
                selectedSavedId === addr.id
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold text-gray-900">
                      {addr.label}
                    </span>
                    {addr.isDefault && (
                      <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">
                        Utama
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-700 font-medium">
                    {addr.name} - {addr.phone}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                    {addr.address}, {addr.district}, {addr.city},{" "}
                    {addr.province} {addr.postalCode}
                  </p>
                </div>
                {selectedSavedId === addr.id && (
                  <Check className="h-5 w-5 text-blue-600 shrink-0 mt-1" />
                )}
              </div>
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setSelectedSavedId(null);
              setShowNewForm(true);
              setForm(EMPTY_FORM);
            }}
            className="w-full rounded-lg border-2 border-dashed border-gray-300 p-3 text-sm text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Gunakan Alamat Baru
          </button>
        </div>
      )}

      {/* New Address Form */}
      {showNewForm && (
        <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
          {/* Name + Phone */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nama Penerima <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => updateForm({ name: e.target.value })}
                placeholder="Nama lengkap penerima"
                className={inputClass("name")}
              />
              {errors?.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                No. Telepon <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => updateForm({ phone: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className={inputClass("phone")}
              />
              {errors?.phone && (
                <p className="mt-1 text-xs text-red-600">{errors.phone}</p>
              )}
            </div>
          </div>

          {/* Region cascading select */}
          <RegionSelector
            value={toRegionSelection(form)}
            onChange={(selection) =>
              updateForm({
                province: selection.province,
                provinceId: selection.provinceId,
                city: selection.city,
                cityId: selection.cityId,
                district: selection.district,
                districtId: selection.districtId,
              })
            }
            errors={{
              province: errors?.province,
              city: errors?.city,
              district: errors?.district,
            }}
            required
          />

          {/* Full Address */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Alamat Lengkap <span className="text-red-500">*</span>
            </label>
            <textarea
              value={form.address}
              onChange={(e) => updateForm({ address: e.target.value })}
              placeholder="Nama jalan, nomor rumah, RT/RW, patokan..."
              rows={2}
              className={`${inputClass("address")} resize-none`}
            />
            {errors?.address && (
              <p className="mt-1 text-xs text-red-600">{errors.address}</p>
            )}
          </div>

          {/* Postal Code + Notes */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Kode Pos <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={form.postalCode}
                onChange={(e) =>
                  updateForm({
                    postalCode: e.target.value.replace(/\D/g, "").slice(0, 5),
                  })
                }
                placeholder="Contoh: 16121"
                maxLength={5}
                className={inputClass("postalCode")}
              />
              {errors?.postalCode && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.postalCode}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Catatan untuk Kurir{" "}
                <span className="text-gray-400 text-xs">(opsional)</span>
              </label>
              <input
                type="text"
                value={form.notes || ""}
                onChange={(e) => updateForm({ notes: e.target.value })}
                placeholder="Patokan, warna rumah, dll"
                className={inputClass("notes")}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
