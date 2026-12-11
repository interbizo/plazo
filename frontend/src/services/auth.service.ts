import api from "@/lib/api";
import type { 
  LoginResponse, 
  Login2FAResponse,
  RegisterResponse,
  RefreshTokenResponse,
  ProfileResponse,
  User,
  ApiResponse,
} from "@/types/api";

export const authApi = {
  // Login memakai email ATAU nomor HP (identifier)
  login: (identifier: string, password: string, returnUrl?: string) => {
    const params = returnUrl ? `?returnUrl=${encodeURIComponent(returnUrl)}` : "";
    return api.post<LoginResponse | Login2FAResponse>(`/api/auth/login${params}`, { identifier, password });
  },

  // Registrasi akun USER (pembeli): cukup salah satu email atau nomor HP + password
  register: (data: {
    email?: string;
    phone?: string;
    password: string;
    turnstileToken?: string;
  }) => api.post<RegisterResponse>("/api/auth/register", data),

  // Registrasi akun MITRA (seller): data lengkap tanpa kelurahan & kode pos, tanpa OTP
  registerMitra: (data: {
    firstName: string;
    lastName: string;
    email: string;
    whatsappNumber: string;
    password: string;
    address: string;
    city: string;
    province: string;
    turnstileToken?: string;
  }) => api.post<RegisterResponse>("/api/auth/register/mitra", data),

  createTenant: (data: {
    name: string;
    subdomain: string;
    address: string;
    province: string;
    city: string;
    postalCode: string;
    shippingOriginId?: string;
    shippingOriginLabel?: string;
    referralCode?: string;
  }) =>
    api.post("/api/auth/tenant/create", data),

  me: () => api.get<ProfileResponse>("/api/auth/profile"),

  verifyEmail: (token: string) => 
    api.post<{ message: string; accessToken?: string; refreshToken?: string; user?: User }>("/api/auth/verify-email", { token }),

  forgotPassword: (email: string, turnstileToken: string) =>
    api.post<ApiResponse<{ message: string }>>("/api/auth/forgot-password", { email, turnstileToken }),

  resetPassword: (token: string, newPassword: string, turnstileToken: string) =>
    api.post<ApiResponse<{ message: string }>>("/api/auth/reset-password", { token, newPassword, turnstileToken }),

  refreshToken: (refreshToken: string) =>
    api.post<RefreshTokenResponse>("/api/auth/refresh", { refreshToken }),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post<ApiResponse<{ message: string }>>("/api/auth/change-password", data),

  updateProfile: (data: { 
    avatar?: string; 
    firstName?: string; 
    lastName?: string; 
    phone?: string; 
    bio?: string;
    address?: string;
    city?: string;
    province?: string;
    postalCode?: string;
    whatsappNumber?: string;
    shippingDestinationId?: string;
    shippingDestinationLabel?: string;
  }) => api.patch<ApiResponse<User>>("/api/auth/profile", data),

  logout: () => 
    api.post<ApiResponse<{ message: string }>>("/api/auth/logout"),

  logoutAll: () =>
    api.post<ApiResponse<{ message: string }>>("/api/auth/logout-all"),

  // SSO endpoints
  ssoCheck: () => 
    api.get<ApiResponse<{ authenticated: boolean; user: User }>>("/api/auth/sso/check"),

  ssoLoginUrl: (returnUrl?: string) => {
    const params = returnUrl ? `?returnUrl=${encodeURIComponent(returnUrl)}` : "";
    return api.get<{ loginUrl: string }>(`/api/auth/sso/login-url${params}`);
  },

  ssoRegisterUrl: (returnUrl?: string) => {
    const params = returnUrl ? `?returnUrl=${encodeURIComponent(returnUrl)}` : "";
    return api.get<{ registerUrl: string }>(`/api/auth/sso/register-url${params}`);
  },

  validateReturnUrl: (url: string) =>
    api.get<{ valid: boolean }>(`/api/auth/sso/validate-url?url=${encodeURIComponent(url)}`),

  // OTP WhatsApp endpoints
  verifyOtp: (phone: string, code: string, type: 'REGISTRATION' | 'FORGOT_PASSWORD') =>
    api.post<{ message: string; userId?: string; accessToken?: string; refreshToken?: string; user?: User }>("/api/auth/verify-otp", { phone, code, type }),

  resendOtp: (phone: string, type: 'REGISTRATION' | 'FORGOT_PASSWORD') =>
    api.post<{ message: string; cooldown?: number }>("/api/auth/resend-otp", { phone, type }),

  // Kirim SATU kode OTP ke WhatsApp dan email (identifier = email atau nomor WA)
  forgotPasswordOtp: (identifier: string) =>
    api.post<{ message: string; cooldown?: number; phone?: string }>(
      "/api/auth/forgot-password-otp",
      { identifier },
    ),

  resetPasswordOtp: (phone: string, code: string, newPassword: string) =>
    api.post<ApiResponse<{ message: string }>>("/api/auth/reset-password-otp", { phone, code, newPassword }),
};
