"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authApi } from "@/services/auth.service";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, CheckCircle, MessageSquare, Mail } from "lucide-react";
import toast from "react-hot-toast";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = identifier.trim();

    if (!value) {
      setError("Email atau nomor WhatsApp wajib diisi");
      return;
    }

    // Validasi: harus email ATAU nomor WhatsApp yang valid
    const isEmail = /\S+@\S+\.\S+/.test(value);
    const isPhone = /^(\+62|62|0)[0-9]{8,13}$/.test(value.replace(/[\s-]/g, ""));
    if (!isEmail && !isPhone) {
      setError("Masukkan email atau nomor WhatsApp yang valid");
      return;
    }

    setIsLoading(true);
    try {
      const { data } = await authApi.forgotPasswordOtp(value);

      // Backend mengembalikan nomor tujuan OTP bila akun ditemukan.
      if (data.phone) {
        toast.success(data.message || "Kode OTP telah dikirim ke WhatsApp dan email Anda");
        // Lanjut ke halaman reset: user memasukkan kode OTP + password baru.
        // OTP diverifikasi sekali di sini (tidak lewat /verify-otp agar tidak
        // terpakai dua kali).
        router.push(`/reset-password?phone=${encodeURIComponent(data.phone)}`);
        return;
      }

      // Akun tidak ditemukan → tetap tampilkan pesan netral (tanpa membocorkan).
      setSent(true);
    } catch (err) {
      const errorMsg = getErrorMessage(err);
      toast.error(errorMsg);
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Permintaan Diterima</h1>
          <p className="mt-2 text-sm text-gray-600">
            Jika akun dengan {identifier.trim()} terdaftar, kode OTP akan dikirim
            ke WhatsApp dan email Anda.
          </p>
          <div className="mt-6">
            <Link
              href="/login"
              className="text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              ← Kembali ke halaman login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link
          href="/login"
          className="mb-6 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke login
        </Link>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Lupa Password</h1>
          <p className="mt-2 text-sm text-gray-600">
            Masukkan email atau nomor WhatsApp yang terdaftar. Kami akan
            mengirim kode OTP ke <strong>WhatsApp dan email</strong> Anda.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            id="identifier"
            type="text"
            label="Email atau Nomor WhatsApp"
            placeholder="nama@email.com atau 08123456789"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              setError("");
            }}
            error={error}
            autoComplete="username"
          />

          <div className="flex items-start gap-2 rounded-lg bg-blue-50 border border-blue-200 p-3">
            <div className="flex-shrink-0 pt-0.5 text-blue-600">
              <Mail className="h-4 w-4" />
              <MessageSquare className="h-4 w-4" />
            </div>
            <p className="text-xs text-blue-800">
              Kode OTP yang sama akan dikirim ke WhatsApp dan email Anda. Kode
              berlaku selama 1 menit.
            </p>
          </div>

          <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
            Kirim Kode OTP
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Login di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
