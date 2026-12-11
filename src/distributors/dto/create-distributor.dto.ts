import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

const URL_OPTIONS = {
  protocols: ['https', 'http'],
  require_protocol: true,
};

/** Fields shared by creating and editing a distributor. */
export class DistributorFieldsDto {
  @IsOptional()
  @IsUrl(URL_OPTIONS)
  @MaxLength(500)
  websiteUrl?: string | null;

  /** White or monochrome logo for the dark site. */
  @IsOptional()
  @IsUrl(URL_OPTIONS)
  @MaxLength(500)
  logoUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isPartner?: boolean;
}

/** POST /distributors */
export class CreateDistributorDto extends DistributorFieldsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  /** Defaults to the slug of the name. */
  @IsOptional()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug?: string;
}
