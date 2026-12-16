import { Controller, Get, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "@common/guards/jwt-auth.guard";
import { RolesGuard } from "@common/guards/roles.guard";
import { Roles } from "@common/decorators/roles.decorator";
import { BaileysService } from "@common/services/baileys.service";

// Endpoint admin untuk mengelola koneksi WhatsApp Baileys (status, QR, logout).
@Controller("api/whatsapp")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class WhatsAppController {
  constructor(private readonly baileysService: BaileysService) {}

  @Get("status")
  getStatus() {
    return this.baileysService.getStatus();
  }

  @Get("qr")
  getQr() {
    return this.baileysService.getQr();
  }

  @Post("start")
  start() {
    return this.baileysService.start();
  }

  @Post("logout")
  logout() {
    return this.baileysService.logout();
  }
}
