import { Controller, Get, Param, Query } from "@nestjs/common";
import { RegionService } from "./region.service";

/**
 * Proxy data wilayah administratif Indonesia berbasis Wilayah.id (gratis, tanpa API key).
 * Sumber: https://wilayah.id
 *
 * Proxy ini menghindari masalah CORS dan memungkinkan caching di server.
 * Format respons dinormalisasi menjadi array `{ code, name }`.
 */
@Controller("api/region")
export class RegionController {
  constructor(private readonly regionService: RegionService) {}

  /** GET /api/region/search?q=jakarta → kota/kabupaten lintas provinsi */
  @Get("search")
  searchCities(@Query("q") q: string) {
    return this.regionService.searchCities(q || "");
  }

  /** GET /api/region/provinces */
  @Get("provinces")
  getProvinces() {
    return this.regionService.getProvinces();
  }

  /** GET /api/region/regencies/:provinceCode → kabupaten/kota */
  @Get("regencies/:provinceCode")
  getRegencies(@Param("provinceCode") provinceCode: string) {
    return this.regionService.getRegencies(provinceCode);
  }

  /** GET /api/region/districts/:regencyCode → kecamatan */
  @Get("districts/:regencyCode")
  getDistricts(@Param("regencyCode") regencyCode: string) {
    return this.regionService.getDistricts(regencyCode);
  }

  /** GET /api/region/villages/:districtCode → kelurahan/desa */
  @Get("villages/:districtCode")
  getVillages(@Param("districtCode") districtCode: string) {
    return this.regionService.getVillages(districtCode);
  }
}
