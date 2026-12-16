import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { existsSync, mkdirSync, rmSync } from "fs";
import { join } from "path";
import * as QRCode from "qrcode";
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
} from "@whiskeysockets/baileys";
import type { WASocket } from "@whiskeysockets/baileys";

export type BaileysStatus = "disconnected" | "connecting" | "connected";

export interface WhatsAppConnectionStatus {
  provider: "baileys";
  enabled: boolean;
  status: BaileysStatus;
  connected: boolean;
  qrAvailable: boolean;
  connectedNumber: string | null;
  authDir: string;
}

// Layanan WhatsApp berbasis Baileys (WhatsApp Web).
// Koneksi dimulai hanya ketika BAILEYS_ENABLED=true agar default environment
// tetap memakai penyedia lain bila ada.
@Injectable()
export class BaileysService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BaileysService.name);

  private sock: WASocket | null = null;
  private status: BaileysStatus = "disconnected";
  private lastQrDataUrl: string | null = null;
  private connectedNumber: string | null = null;
  private starting = false;
  private reconnectTimer: NodeJS.Timeout | null = null;

  private readonly authDir: string;
  private readonly enabled: boolean;
  // Logger silent untuk Baileys agar tidak membanjiri log aplikasi.
  private readonly silentLogger: Record<string, unknown>;

  constructor(private readonly configService: ConfigService) {
    this.authDir =
      this.configService.get<string>("BAILEYS_AUTH_DIR") ||
      join(process.cwd(), "baileys-auth");
    this.enabled =
      (this.configService.get<string>("BAILEYS_ENABLED") || "").toLowerCase() ===
      "true";

    this.silentLogger = {
      level: "silent",
      fatal: () => undefined,
      error: () => undefined,
      warn: () => undefined,
      info: () => undefined,
      debug: () => undefined,
      trace: () => undefined,
      child: () => this.silentLogger,
    };
  }

  async onModuleInit() {
    if (!this.enabled) {
      this.logger.log(
        "WhatsApp Baileys tidak aktif (set BAILEYS_ENABLED=true untuk mengaktifkan).",
      );
      return;
    }
    await this.start();
  }

  async onModuleDestroy() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      this.sock?.end(undefined);
    } catch {
      // abaikan error saat menutup koneksi
    }
  }

  // Mulai (atau lanjutkan) koneksi WhatsApp Web.
  async start(): Promise<WhatsAppConnectionStatus> {
    if (this.starting || this.status === "connected") {
      return this.getStatus();
    }

    this.starting = true;
    try {
      if (!existsSync(this.authDir)) {
        mkdirSync(this.authDir, { recursive: true });
      }

      const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
      const { version } = await fetchLatestBaileysVersion();

      this.status = "connecting";

      const sock = makeWASocket({
        version,
        auth: state,
        logger: this.silentLogger as any,
        browser: Browsers.ubuntu("Chrome"),
        syncFullHistory: false,
        markOnlineOnConnect: false,
        generateHighQualityLinkPreview: false,
      });

      this.sock = sock;
      sock.ev.on("creds.update", saveCreds);
      sock.ev.on("connection.update", (update) => {
        void this.handleConnectionUpdate(update);
      });

      this.logger.log("WhatsApp Baileys: memulai koneksi...");
    } catch (error) {
      this.status = "disconnected";
      this.logger.error(
        `Gagal memulai WhatsApp Baileys: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    } finally {
      this.starting = false;
    }

    return this.getStatus();
  }

  // tangani perubahan status koneksi: QR baru, tersambung, atau terputus.
  private async handleConnectionUpdate(update: any) {
    const { connection, lastDisconnect, qr } = update || {};

    if (qr) {
      try {
        this.lastQrDataUrl = await QRCode.toDataURL(qr, { width: 320 });
      } catch {
        this.lastQrDataUrl = null;
      }
      this.logger.warn(
        "WhatsApp Baileys belum tertaut. Ambil QR di GET /api/whatsapp/qr lalu scan dari WhatsApp > Perangkat Tertaut.",
      );
    }

    if (connection === "open") {
      this.status = "connected";
      this.lastQrDataUrl = null;
      this.connectedNumber =
        (this.sock?.user?.id || "").split(":")[0].replace(/\D/g, "") || null;
      this.logger.log(
        `WhatsApp Baileys terhubung${
          this.connectedNumber ? ` (${this.connectedNumber})` : ""
        }.`,
      );
      return;
    }

    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;

      this.status = "disconnected";
      this.connectedNumber = null;
      this.sock = null;

      if (loggedOut) {
        this.logger.error(
          "WhatsApp Baileys logout. Sesi dihapus, perlu scan QR ulang.",
        );
        this.clearAuthState();
      } else {
        this.logger.warn(
          `WhatsApp Baileys terputus (kode ${statusCode ?? "?"}). Menjadwalkan koneksi ulang...`,
        );
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect() {
    if (!this.enabled || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.start();
    }, 5000);
  }

  private clearAuthState() {
    try {
      if (existsSync(this.authDir)) {
        rmSync(this.authDir, { recursive: true, force: true });
      }
    } catch (error) {
      this.logger.warn(
        `Gagal menghapus sesi Baileys: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  isReady(): boolean {
    return this.status === "connected" && this.sock !== null;
  }

  // Kirim pesan teks ke nomor WhatsApp tujuan.
  async sendMessage(phone: string, message: string): Promise<boolean> {
    if (!this.isReady() || !this.sock) {
      this.logger.warn("WhatsApp Baileys belum siap; pesan tidak dikirim.");
      return false;
    }

    const jid = this.toJid(phone);
    if (!jid) {
      this.logger.warn(`Nomor WhatsApp tidak valid: ${phone}`);
      return false;
    }

    try {
      await this.sock.sendMessage(jid, { text: message });
      return true;
    } catch (error) {
      this.logger.error(
        `Gagal mengirim WhatsApp ke ${jid}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return false;
    }
  }

  // Normalisasi nomor Indonesia menjadi JID WhatsApp.
  private toJid(phone: string): string | null {
    if (!phone) return null;
    let digits = phone.replace(/\D/g, "");
    if (!digits) return null;

    if (digits.startsWith("0")) {
      digits = `62${digits.slice(1)}`;
    } else if (digits.startsWith("8")) {
      digits = `62${digits}`;
    }

    if (!digits.startsWith("62") || digits.length < 11) return null;
    return `${digits}@s.whatsapp.net`;
  }

  getStatus(): WhatsAppConnectionStatus {
    return {
      provider: "baileys",
      enabled: this.enabled,
      status: this.status,
      connected: this.isReady(),
      qrAvailable: Boolean(this.lastQrDataUrl),
      connectedNumber: this.connectedNumber,
      authDir: this.authDir,
    };
  }

  getQr(): { available: boolean; qr: string | null; status: BaileysStatus } {
    return {
      available: Boolean(this.lastQrDataUrl),
      qr: this.lastQrDataUrl,
      status: this.status,
    };
  }

  // Putuskan sesi dan hapus kredensial agar perlu scan QR ulang.
  async logout(): Promise<{ success: boolean }> {
    try {
      if (this.sock) {
        await this.sock.logout();
      }
    } catch {
      // abaikan error logout, tetap bersihkan state lokal
    }
    this.sock = null;
    this.status = "disconnected";
    this.connectedNumber = null;
    this.lastQrDataUrl = null;
    this.clearAuthState();
    return { success: true };
  }
}
