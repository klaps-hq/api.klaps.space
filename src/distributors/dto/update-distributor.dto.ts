import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { DistributorFieldsDto } from './create-distributor.dto';

/** PATCH /distributors/:slug - the slug never changes. */
export class UpdateDistributorDto extends DistributorFieldsDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;
}
