import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

/** Validasi kode pos Indonesia: tepat 5 digit angka. */
const POSTAL_CODE_PATTERN = /^\d{5}$/;
const POSTAL_CODE_MESSAGE = "Kode pos harus 5 digit angka";

export class CreateAddressDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  label: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsString()
  @MinLength(8)
  @MaxLength(20)
  phone: string;

  @IsString()
  @MinLength(5)
  @MaxLength(500)
  address: string;

  @IsString()
  province: string;

  @IsOptional()
  @IsString()
  provinceId?: string;

  @IsString()
  city: string;

  @IsOptional()
  @IsString()
  cityId?: string;

  @IsString()
  district: string;

  @IsOptional()
  @IsString()
  districtId?: string;

  @IsString()
  @Matches(POSTAL_CODE_PATTERN, { message: POSTAL_CODE_MESSAGE })
  postalCode: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  label?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  province?: string;

  @IsOptional()
  @IsString()
  provinceId?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  cityId?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  districtId?: string;

  @IsOptional()
  @IsString()
  @Matches(POSTAL_CODE_PATTERN, { message: POSTAL_CODE_MESSAGE })
  postalCode?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
