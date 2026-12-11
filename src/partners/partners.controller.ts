import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { InternalApiKeyGuard } from '../guards/internal-api-key.guard';
import {
  PARTNER_USAGE_DEFAULT_DAYS,
  PARTNER_USAGE_MAX_DAYS,
  PartnerUsageResponse,
  PartnerUsageService,
} from './partner-usage.service';

export class GetPartnerUsageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PARTNER_USAGE_MAX_DAYS)
  days?: number;
}

/** Internal admin view of partner API usage (internal key only). */
@Controller('admin/partners')
export class PartnersController {
  constructor(private readonly usage: PartnerUsageService) {}

  @Get()
  @UseGuards(InternalApiKeyGuard)
  getUsage(
    @Query() query: GetPartnerUsageQueryDto,
  ): Promise<PartnerUsageResponse> {
    return this.usage.getUsage(query.days ?? PARTNER_USAGE_DEFAULT_DAYS);
  }
}
