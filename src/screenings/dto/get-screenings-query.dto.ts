import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { getTodayInPoland } from '../../lib/date';
import { VOIVODESHIPS, type Voivodeship } from '../../lib/voivodeships';
import { QueryBoolean } from '../../lib/query-boolean';
import {
  SPECIAL_TYPES,
  type SpecialType,
} from '../../database/schemas/series.schema';

export class GetScreeningsQueryDto {
  @ApiPropertyOptional({
    type: String,
    format: 'date',
    description: 'Początek okna (RRRR-MM-DD, czas polski). Domyślnie dziś.',
    example: '2026-12-08',
  })
  @IsOptional()
  @IsDateString({})
  @Transform(
    ({ value }: { value: unknown }) => (value as string) ?? getTodayInPoland(),
  )
  dateFrom?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    description:
      'Koniec okna włącznie (RRRR-MM-DD). Domyślnie dateFrom + 30 dni. Prosimy o okna do ok. 60 dni.',
    example: '2027-01-07',
  })
  @IsOptional()
  @IsDateString({})
  @Transform(
    ({ value }: { value: unknown }) => (value as string) ?? getTodayInPoland(),
  )
  dateTo?: string;

  @ApiPropertyOptional({
    type: Number,
    description: 'Tylko jeden film; odpowiedź to wtedy płaska lista seansów.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'movieId must be an integer' })
  @Min(1, { message: 'movieId must be a positive integer' })
  movieId?: number;

  @ApiPropertyOptional({
    type: Number,
    description: 'Tylko jedno miasto (id z GET /cities).',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'cityId must be an integer' })
  @Min(1, { message: 'cityId must be a positive integer' })
  cityId?: number;

  @ApiPropertyOptional({
    type: String,
    description: 'Tylko jedno miasto (slug z GET /cities).',
    example: 'krakow',
  })
  @IsOptional()
  @IsString({ message: 'citySlug must be a string' })
  citySlug?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Tylko jedno województwo.',
    example: 'mazowieckie',
  })
  @IsOptional()
  @IsIn(VOIVODESHIPS)
  voivodeship?: Voivodeship;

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

  @ApiPropertyOptional({ type: Number, description: 'Tylko jedno kino.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'cinemaId must be an integer' })
  @Min(1, { message: 'cinemaId must be a positive integer' })
  cinemaId?: number;

  @ApiPropertyOptional({
    type: String,
    description: 'Tylko jedno kino (slug z GET /cinemas).',
  })
  @IsOptional()
  @IsString({ message: 'cinemaSlug must be a string' })
  cinemaSlug?: string;

  @ApiPropertyOptional({
    type: Number,
    description: 'Maksymalna liczba filmów (grup) w odpowiedzi.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit must be an integer' })
  @Min(1, { message: 'limit must be a positive integer' })
  limit?: number;

  @ApiPropertyOptional({
    type: String,
    description: 'Wyszukiwanie po tytule filmu.',
  })
  @IsOptional()
  @IsString({ message: 'search must be a string' })
  @MinLength(1, { message: 'search must be at least 1 character' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : undefined,
  )
  search?: string;

  /** Only screenings at open-air venues (`cinemas.isOpenAir`). */
  @ApiPropertyOptional({ type: Boolean, description: 'Tylko kina plenerowe.' })
  @IsOptional()
  @QueryBoolean()
  @IsBoolean()
  openAir?: boolean;

  /**
   * Only classics: screenings of films made at least CLASSIC_MIN_AGE_YEARS
   * before the screening year (lib/classic.ts).
   */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Tylko klasyka (film co najmniej 25 lat starszy od seansu).',
  })
  @IsOptional()
  @QueryBoolean()
  @IsBoolean()
  classic?: boolean;

  /** Only special screenings (cycles, anniversaries, festivals...). */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Tylko seanse specjalne (cykle, rocznice, festiwale...).',
  })
  @IsOptional()
  @QueryBoolean()
  @IsBoolean()
  special?: boolean;

  @ApiPropertyOptional({
    enum: [
      'cycle',
      'anniversary',
      'rerelease',
      'festival',
      'meeting',
      'live_music',
      'club',
      'marathon',
    ],
    description: 'Jeden rodzaj seansu specjalnego.',
  })
  @IsOptional()
  @IsIn(SPECIAL_TYPES)
  specialType?: SpecialType;

  @ApiPropertyOptional({
    type: String,
    description: 'Tylko seanse z jednego cyklu.',
  })
  @IsOptional()
  @IsString({ message: 'seriesSlug must be a string' })
  seriesSlug?: string;
}
