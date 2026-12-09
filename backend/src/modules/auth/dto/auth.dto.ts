import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  Matches,
} from "class-validator";

// Registrasi AKUN USER (pembeli): cukup salah satu (email atau nomor HP) + password.
// Akun langsung aktif tanpa verifikasi.
export class RegisterDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone?: string;

  @IsString()
  @MinLength(8)
  password: string;

  // Turnstile token (opsional; diverifikasi bila dikonfigurasi)
  @IsOptional()
  @IsString()
  turnstileToken?: string;
}

// Registrasi AKUN MITRA (seller): data lengkap tanpa kelurahan & kode pos.
// Tidak ada OTP WhatsApp; akun langsung aktif.
export class RegisterMitraDto {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  firstName: string;

  @IsString()
  @MinLength(2)
  @MaxLength(50)
  lastName: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(10)
  @MaxLength(20)
  whatsappNumber: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  @MinLength(10)
  @MaxLength(500)
  address: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  province: string;

  // Turnstile token (opsional; diverifikasi bila dikonfigurasi)
  @IsOptional()
  @IsString()
  turnstileToken?: string;
}

export class LoginDto {
  // Email atau nomor HP
  @IsString()
  @MinLength(3)
  identifier: string;

  @IsString()
  password: string;

  // Turnstile token (opsional; diverifikasi bila dikonfigurasi)
  @IsOptional()
  @IsString()
  turnstileToken?: string;
}

export class RefreshTokenDto {
  @IsString()
  refreshToken: string;
}

export class CreateTenantDto {
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  subdomain: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  province: string;

  @IsString()
  @MinLength(10)
  @MaxLength(500)
  address: string;

  @IsString()
  @Matches(/^\d{5}$/, { message: "Kode pos harus 5 digit angka" })
  postalCode: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  shippingOriginId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  shippingOriginLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  referralCode?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string;

  // Turnstile token
  @IsString()
  turnstileToken: string;
}

export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(8)
  newPassword: string;

  // Turnstile token
  @IsString()
  turnstileToken: string;
}

export class VerifyEmailDto {
  @IsString()
  token: string;
}

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  @IsString()
  @MinLength(8)
  newPassword: string;
}

// ============ TWO-FACTOR AUTH ============

export class Verify2FADto {
  @IsString()
  code: string;
}

export class LoginWith2FADto {
  @IsString()
  userId: string;

  @IsString()
  code: string;
}

export class Disable2FADto {
  @IsString()
  code: string;
}

// ============ PROFILE UPDATE ============

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  // Address fields
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  province?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{5}$/, { message: "Kode pos harus 5 digit angka" })
  postalCode?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  whatsappNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  shippingDestinationId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  shippingDestinationLabel?: string;
}

// ============ GOOGLE AUTH ============

export class GoogleAuthDto {
  @IsString()
  @MinLength(10)
  idToken: string;

  @IsOptional()
  @IsString()
  turnstileToken?: string;
}
