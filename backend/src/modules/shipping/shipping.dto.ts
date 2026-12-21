import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { Type } from "class-transformer";

export class SearchShippingDestinationDto {
  @IsString()
  @MaxLength(100)
  search: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class EstimateProductShippingDto {
  @IsString()
  productId: string;

  // Opsional: tanpa layanan ongkir eksternal (RajaOngkir), estimasi memakai
  // fallback kurir toko sehingga destinationId tidak lagi wajib.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  destinationId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999)
  quantity?: number;

  // Opsional: daftar kode ekspedisi dipisah titik dua, mis. "jne:jnt:sicepat".
  // Bila kosong, backend memakai daftar default ekspedisi populer.
  @IsOptional()
  @IsString()
  @MaxLength(120)
  courier?: string;
}
