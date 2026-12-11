import { IsInt, IsOptional, IsUrl, MaxLength, Min } from 'class-validator';

/** POST /distributors/:slug/releases */
export class CreateMovieReleaseDto {
  @IsInt()
  @Min(1)
  movieId: number;

  /** The film's page on the distributor's site. */
  @IsOptional()
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true })
  @MaxLength(500)
  url?: string | null;
}
