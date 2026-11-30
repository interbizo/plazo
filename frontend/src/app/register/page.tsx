"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/stores/auth.store";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Turnstile, TurnstileRef } from "@/components/ui/turnstile";
import { LocationSelect } from "@/components/ui/location-select";
import { Eye, EyeOff, Check, ShoppingBag, Store } from "lucide-react";
import { PageTitle } from "@/components/shared/page-title";
import toast from "react-hot-toast";

type RegisterTab = "user" | "mitra";

const EMAIL_REGEX = /\S+@\S+\.\S+/;
const PHONE_REGEX = /^(\+62|62|0)[0-9]{9,13}$/;

function getSafeReturnUrl(url: string | null): string | null {
  if (!url || !url.startsWith("/")) return null;
  return url;
}

function normalizePhone(value: string): string {
  return value.replace(/[\s-]/g, "");
}

function RegisterPageContent() {
  const searchParams = useSearchParams();
  const { register, registerMitra } = useAuthStore();
  const returnUrl =
    getSafeReturnUrl(searchParams.get("returnUrl")) ??
    getSafeReturnUrl(searchParams.get("redirect"));
  const referralCode = searchParams.get("ref")?.trim().toUpperCase();
  const planParam = searchParams.get("plan")?.trim().toUpperCase() || "";

  const initialTab: RegisterTab =
    searchParams.get("tab") === "mitra" ||
    searchParams.get("role")?.toUpperCase() === "SELLER"
      ? "mitra"
      : "user";

  const [activeTab, setActiveTab] = useState<RegisterTab>(initialTab);
  const [form, setForm] = useState({
    // akun user
    identifier: "",
    // akun mitra
    firstName: "",
    lastName: "",
    email: "",
    whatsappNumber: "",
    address: "",
    province: "",
    provinceId: "",
    city: "",
    cityId: "",
    // shared
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const turnstileRef = useRef<TurnstileRef>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("pendingVerification");
      if (referralCode) {
        window.localStorage.setItem("affiliateReferralCode", referralCode);
      }
    }
  }, [referralCode]);

  const update = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const switchTab = (tab: RegisterTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setErrors({});
    setTurnstileToken("");
    turnstileRef.current?.reset();
  };

  const validate = () => {
    const errs: Record<string, string> = {};

    if (activeTab === "user") {
      const identifier = form.identifier.trim();
      if (!identifier) errs.identifier = "Email atau nomor HP wajib diisi";
      else if (identifier.includes("@")) {
        if (!EMAIL_REGEX.test(identifier)) errs.identifier = "Format email tidak valid";
      } else if (!PHONE_REGEX.test(normalizePhone(identifier))) {
        errs.identifier = "Format nomor tidak valid (contoh: 08123456789)";
      }
    } else {
      if (!form.firstName.trim()) errs.firstName = "Nama depan wajib diisi";
      if (!form.lastName.trim()) errs.lastName = "Nama belakang wajib diisi";
      if (!form.email.trim()) errs.email = "Email wajib diisi";
      else if (!EMAIL_REGEX.test(form.email.trim()))
        errs.email = "Format email tidak valid";
      if (!form.whatsappNumber.trim())
        errs.whatsappNumber = "Nomor WhatsApp wajib diisi";
      else if (!PHONE_REGEX.test(normalizePhone(form.whatsappNumber)))
        errs.whatsappNumber = "Format nomor tidak valid (contoh: 08123456789)";
      if (!form.address.trim() || form.address.trim().length < 10)
        errs.address = "Alamat lengkap minimal 10 karakter";
      if (!form.province.trim()) errs.province = "Provinsi wajib diisi";
      if (!form.city.trim()) errs.city = "Kota wajib diisi";
    }

    if (!form.password) errs.password = "Password wajib diisi";
    else if (form.password.length < 8) errs.password = "Password minimal 8 karakter";
    if (form.password !== form.confirmPassword)
      errs.confirmPassword = "Password tidak cocok";

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (!turnstileToken) {
      toast.error("Mohon selesaikan verifikasi keamanan");
      return;
    }

    try {
      setIsLoading(true);

      if (activeTab === "user") {
        const identifier = form.identifier.trim();
        const isEmail = identifier.includes("@");
        await register({
          ...(isEmail
            ? { email: identifier.toLowerCase() }
            : { phone: normalizePhone(identifier) }),
          password: form.password,
          turnstileToken,
        });
        toast.success("Registrasi berhasil!");
        window.location.href = returnUrl || "/";
      } else {
        await registerMitra({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim().toLowerCase(),
          whatsappNumber: normalizePhone(form.whatsappNumber),
          password: form.password,
          address: form.address.trim(),
          city: form.city.trim(),
          province: form.province.trim(),
          turnstileToken,
        });
        toast.success("Akun mitra berhasil dibuat!");
        window.location.href = planParam
          ? `/dashboard/sell?plan=${encodeURIComponent(planParam)}`
          : "/dashboard/sell";
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
      turnstileRef.current?.reset();
      setTurnstileToken("");
    } finally {
      setIsLoading(false);
    }
  };

  const passwordChecks = [
    { label: "Minimal 8 karakter", ok: form.password.length >= 8 },
    { label: "Mengandung huruf", ok: /[a-zA-Z]/.test(form.password) },
    { label: "Mengandung angka", ok: /\d/.test(form.password) },
  ];

  const passwordField = (
    <>
      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1.5">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Minimal 8 karakter"
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
            autoComplete="new-password"
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 pr-10 text-sm text-gray-900 placeholder-gray-400 outline-none transition-colors ${
              errors.password
                ? "border-red-400 focus:border-red-500 focus:ring-1 focus:ring-red-500"
                : "border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && <p className="mt-1.5 text-xs text-red-600">{errors.password}</p>}
        {form.password && (
          <div className="mt-2 space-y-1">
            {passwordChecks.map((c) => (
              <div key={c.label} className="flex items-center gap-1.5 text-xs">
                <Check className={`h-3 w-3 ${c.ok ? "text-green-600" : "text-gray-300"}`} />
                <span className={c.ok ? "text-green-700" : "text-gray-400"}>{c.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Input
        id="confirmPassword"
        type="password"
        label="Konfirmasi Password"
        placeholder="Ulangi password"
        value={form.confirmPassword}
        onChange={(e) => update("confirmPassword", e.target.value)}
        error={errors.confirmPassword}
        autoComplete="new-password"
      />
    </>
  );

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-12">
      <PageTitle title="Daftar" />
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Buat Akun Plazo
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Sudah punya akun?{" "}
            <Link
              href={returnUrl ? `/login?returnUrl=${encodeURIComponent(returnUrl)}` : "/login"}
              className="font-medium text-blue-600 hover:text-blue-500"
            >
              Masuk
            </Link>
          </p>
        </div>

        {/* Tab switcher */}
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
          <button
            type="button"
            onClick={() => switchTab("user")}
            className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === "user"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            Pembeli
          </button>
          <button
            type="button"
            onClick={() => switchTab("mitra")}
            className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === "mitra"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <Store className="h-4 w-4" />
            Mitra
          </button>
        </div>

        <p className="mb-5 text-xs text-gray-500">
          {activeTab === "user"
            ? "Daftar sebagai pembeli cukup dengan email atau nomor HP dan password."
            : "Daftar sebagai mitra untuk membuka toko. Isi data berikut tanpa kelurahan & kode pos."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          {activeTab === "user" ? (
            <>
              <Input
                id="identifier"
                label="Email atau Nomor HP"
                placeholder="nama@email.com atau 08123456789"
                value={form.identifier}
                onChange={(e) => update("identifier", e.target.value)}
                error={errors.identifier}
                autoComplete="username"
              />
              {passwordField}
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  id="firstName"
                  label="Nama Depan"
                  placeholder="John"
                  value={form.firstName}
                  onChange={(e) => update("firstName", e.target.value)}
                  error={errors.firstName}
                  autoComplete="given-name"
                />
                <Input
                  id="lastName"
                  label="Nama Belakang"
                  placeholder="Doe"
                  value={form.lastName}
                  onChange={(e) => update("lastName", e.target.value)}
                  error={errors.lastName}
                  autoComplete="family-name"
                />
              </div>

              <Input
                id="email"
                type="email"
                label="Email"
                placeholder="nama@email.com"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                error={errors.email}
                autoComplete="email"
              />

              <Input
                id="whatsappNumber"
                label="Nomor WhatsApp"
                placeholder="08123456789"
                value={form.whatsappNumber}
                onChange={(e) => update("whatsappNumber", e.target.value)}
                error={errors.whatsappNumber}
                required
              />

              {passwordField}

              <div className="space-y-4 rounded-lg border border-gray-200 bg-gray-50 p-5">
                <h3 className="text-sm font-semibold text-gray-900">Alamat</h3>

                <Input
                  id="address"
                  label="Alamat Lengkap"
                  placeholder="Jl. Contoh No. 123, RT/RW 01/02"
                  value={form.address}
                  onChange={(e) => update("address", e.target.value)}
                  error={errors.address}
                  required
                />

                <LocationSelect
                  provinceValue={form.provinceId}
                  cityValue={form.cityId}
                  onProvinceChange={(id, name) => {
                    setForm((prev) => ({
                      ...prev,
                      provinceId: id,
                      province: name,
                      cityId: "",
                      city: "",
                    }));
                    setErrors((prev) => ({ ...prev, province: "", city: "" }));
                  }}
                  onCityChange={(id, name) => {
                    setForm((prev) => ({ ...prev, cityId: id, city: name }));
                    setErrors((prev) => ({ ...prev, city: "" }));
                  }}
                  provinceError={errors.province}
                  cityError={errors.city}
                  required
                />
              </div>
            </>
          )}

          {/* Turnstile */}
          <div className="flex justify-center">
            <Turnstile
              ref={turnstileRef}
              onSuccess={(token) => setTurnstileToken(token)}
              onError={() => {
                setTurnstileToken("");
                toast.error("Verifikasi keamanan gagal.");
              }}
              onExpire={() => {
                setTurnstileToken("");
              }}
            />
          </div>

          {/* Terms */}
          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              id="agreeTerms"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <label htmlFor="agreeTerms" className="text-xs text-gray-500 cursor-pointer select-none leading-relaxed">
              Saya menyetujui{" "}
              <Link href="/terms" className="text-blue-600 hover:underline">Syarat & Ketentuan</Link>{" "}
              dan{" "}
              <Link href="/privacy" className="text-blue-600 hover:underline">Kebijakan Privasi</Link>{" "}
              Plazo.
            </label>
          </div>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            isLoading={isLoading}
            disabled={!turnstileToken || !agreedToTerms}
          >
            {activeTab === "user" ? "Daftar Sekarang" : "Daftar Sebagai Mitra"}
          </Button>

          {!agreedToTerms && (
            <p className="text-center text-xs text-gray-400">
              Centang persetujuan untuk melanjutkan
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[85vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
        </div>
      }
    >
      <RegisterPageContent />
    </Suspense>
  );
}
