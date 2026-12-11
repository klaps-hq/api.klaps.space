import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { QueryBoolean } from '../../lib/query-boolean';

export class GetCinemasQueryDto {
  @ApiPropertyOptional({
    type: Number,
    description: 'Tylko kina z jednego miasta.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cityId?: number;

  @ApiPropertyOptional({
    type: String,
    description: 'Tylko kina z jednego miasta (slug).',
  })
  @IsOptional()
  @IsString()
  citySlug?: string;

  @ApiPropertyOptional({ type: Number, description: 'Maksymalna liczba kin.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  /** Only open-air venues (summer cinema series). */
  @ApiPropertyOptional({ type: Boolean, description: 'Tylko kina plenerowe.' })
  @IsOptional()
  @QueryBoolean()
  @IsBoolean()
  openAir?: boolean;
}
