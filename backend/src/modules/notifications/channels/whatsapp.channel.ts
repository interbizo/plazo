import { Injectable, Logger, Optional } from "@nestjs/common";
import { NotificationChannel } from "@prisma/client";
import { FontteService } from "@common/services/fonnte.service";
import { BaileysService } from "@common/services/baileys.service";
import {
  NotificationChannelAdapter,
  ChannelSendOptions,
} from "../notification-channel";

// WhatsApp channel mengirim via Baileys (WhatsApp Web) bila sesi aktif,
// dan otomatis fallback ke Fonnte API bila Baileys tidak siap.
@Injectable()
export class WhatsAppChannelAdapter implements NotificationChannelAdapter {
  readonly name = NotificationChannel.WHATSAPP;
  private readonly logger = new Logger(WhatsAppChannelAdapter.name);

  constructor(
    private readonly fonnteService: FontteService,
    @Optional() private readonly baileysService?: BaileysService,
  ) {}

  isAvailable(): boolean {
    return (
      Boolean(this.baileysService?.isReady()) ||
      Boolean(process.env.FONNTE_API_TOKEN)
    );
  }

  async send(options: ChannelSendOptions): Promise<boolean> {
    // Prioritaskan Baileys jika sesi WhatsApp Web sedang aktif.
    if (this.baileysService?.isReady()) {
      const ok = await this.baileysService.sendMessage(
        options.recipient,
        options.message,
      );
      if (ok) return true;
      this.logger.warn(
        `Baileys gagal mengirim ke ${options.recipient}, mencoba fallback Fonnte.`,
      );
    }

    if (!process.env.FONNTE_API_TOKEN) {
      this.logger.warn(
        `WhatsApp tidak tersedia untuk ${options.recipient} (Baileys nonaktif & Fonnte tidak dikonfigurasi).`,
      );
      return false;
    }

    try {
      const ok = await this.fonnteService.sendMessage(
        options.recipient,
        options.message,
      );
      if (!ok) {
        this.logger.warn(
          `WhatsApp send returned false for ${options.recipient}`,
        );
      }
      return ok;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.error(`WhatsApp send failed for ${options.recipient}: ${message}`);
      return false;
    }
  }
}
