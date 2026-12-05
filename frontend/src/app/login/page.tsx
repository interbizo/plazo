"use client";

import { useState, useEffect, Suspense, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/stores/auth.store";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Turnstile, TurnstileRef } from "@/components/ui/turnstile";
import { Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { PageTitle } from "@/components/shared/page-title";
import { HomeButton } from "@/components/shared/home-button";
import { Spinner } from "@/components/ui/spinner";

const DEV_TURNSTILE_TOKEN = "development-turnstile-bypass";
const USE_DEV_TURNSTILE_BYPASS =
  process.env.NODE_ENV === "development" &&
  !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

function getSafeReturnUrl(url: string | null): string | null {
  if (!url || !url.startsWith("/")) return null;
  return url;
}

function LoginForm() {
  const searchParams = useSearchParams();
  const { login } = useAuthStore();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string>(
    USE_DEV_TURNSTILE_BYPASS ? DEV_TURNSTILE_TOKEN : "",
  );
  const turnstileRef = useRef<TurnstileRef>(null);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>(
    {},
  );
  const [returnUrl, setReturnUrl] = useState<string | null>(null);
  const referralCode = searchParams.get("ref");

  const handleTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const handleTurnstileError = useCallback(() => {
    setTurnstileToken("");
    toast.error("Verifikasi keamanan gagal. Silakan coba lagi.");
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken("");
  }, []);

  useEffect(() => {
    const url =
      getSafeReturnUrl(searchParams.get("returnUrl")) ??
      getSafeReturnUrl(searchParams.get("redirect"));
    setReturnUrl(url);
    if (referralCode && typeof window !== "undefined") {
      window.localStorage.setItem("affiliateReferralCode", referralCode);
    }
  }, [searchParams, referralCode]);

  const validate = () => {
    const errs: typeof errors = {};
    const value = identifier.trim();
    if (!value) errs.identifier = "Email atau nomor HP wajib diisi";
    else if (value.includes("@")) {
      if (!/\S+@\S+\.\S+/.test(value))
        errs.identifier = "Format email tidak valid";
    } else if (!/^(\+62|62|0)[0-9]{9,13}$/.test(value.replace(/[\s-]/g, ""))) {
      errs.identifier = "Format nomor tidak valid";
    }
    if (!password) errs.password = "Password wajib diisi";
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

    setIsLoading(true);
    try {
      await login(identifier.trim(), password, turnstileToken);
      
      // Check if user is suspended
      const currentUser = useAuthStore.getState().user;
      if (currentUser?.accountStatus === "SUSPENDED" || currentUser?.accountStatus === "UNDER_APPEAL") {
        return;
      }

      toast.success("Login berhasil!");

      if (returnUrl) {
        window.location.href = returnUrl;
      } else {
        const user = useAuthStore.getState().user;
        if (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") {
          window.location.href = "/admin";
        } else {
          window.location.href = "/";
        }
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
      turnstileRef.current?.reset();
      setTurnstileToken("");
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-12">
      <PageTitle title="Masuk" />
      <div className="w-full max-w-sm">
        {/* Tombol kembali ke Home */}
        <div className="mb-6">
          <HomeButton variant="minimal" />
        </div>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Masuk ke Plazo
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Belum punya akun?{" "}
            <Link
              href={
                returnUrl
                  ? `/register?returnUrl=${encodeURIComponent(returnUrl)}${referralCode ? `&ref=${encodeURIComponent(referralCode)}` : ""}`
                  : referralCode
                    ? `/register?ref=${encodeURIComponent(referralCode)}`
                    : "/register"
              }
              className="font-medium text-blue-600 hover:text-blue-500"
            >
              Daftar gratis
            </Link>
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="identifier" className="block text-sm font-medium text-gray-700 mb-1.5">
              Email atau Nomor HP
            </label>
            <input
              id="identifier"
              type="text"
              placeholder="nama@email.com atau 08123456789"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none transition-colors ${
                errors.identifier
                  ? "border-red-400 focus:border-red-500 focus:ring-1 focus:ring-red-500"
                  : "border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              }`}
            />
            {errors.identifier && (
              <p className="mt-1.5 text-xs text-red-600">{errors.identifier}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-blue-600 hover:text-blue-500"
              >
                Lupa password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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
            {errors.password && (
              <p className="mt-1.5 text-xs text-red-600">{errors.password}</p>
            )}
          </div>

          {/* Turnstile */}
          <div className="flex justify-center">
            <Turnstile
              ref={turnstileRef}
              onSuccess={handleTurnstileSuccess}
              onError={handleTurnstileError}
              onExpire={handleTurnstileExpire}
            />
          </div>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            isLoading={isLoading}
            disabled={!turnstileToken}
          >
            Masuk
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[85vh]">
        <Spinner />
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
