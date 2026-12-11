import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class GetMoviesQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    description: 'Numer strony, od 1.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be an integer' })
  @Min(1, { message: 'page must be at least 1' })
  page?: number;

  @ApiPropertyOptional({
    type: Number,
    minimum: 0,
    description:
      'Filmów na stronę (zalecane 100). Bez tego parametru: cały katalog.',
    example: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit must be an integer' })
  @Min(0, { message: 'limit must be at least 0' })
  limit?: number;
  @ApiPropertyOptional({ type: String, description: 'Wyszukiwanie po tytule.' })
  @IsOptional()
  @IsString({ message: 'search must be a string' })
  @MinLength(1, { message: 'search must be at least 1 character' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : undefined,
  )
  search?: string;

  @ApiPropertyOptional({ type: Number, description: 'Filtr po gatunku.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'genreId must be an integer' })
  @Min(1, { message: 'genreId must be a positive integer' })
  genreId?: number;

  @ApiPropertyOptional({
    type: String,
    description: 'Filtr po gatunku (slug).',
  })
  @IsOptional()
  @IsString({ message: 'genreSlug must be a string' })
  genreSlug?: string;

  @ApiPropertyOptional({ type: Number, description: 'Filtr po reżyserze.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'directorId must be an integer' })
  @Min(1, { message: 'directorId must be a positive integer' })
  directorId?: number;
}
