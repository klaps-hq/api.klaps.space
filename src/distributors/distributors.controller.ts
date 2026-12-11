import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InternalApiKeyGuard } from '../guards/internal-api-key.guard';
import { DistributorsService } from './distributors.service';
import { CreateDistributorDto } from './dto/create-distributor.dto';
import { UpdateDistributorDto } from './dto/update-distributor.dto';
import { CreateMovieReleaseDto } from './dto/create-movie-release.dto';
import type {
  DistributorResponse,
  MovieReleaseResponse,
} from './distributors.types';

/**
 * Hand-kept distributor data. A screening joins a release through
 * PATCH /screenings/:id with `releaseId`.
 */
@Controller('distributors')
@UseGuards(InternalApiKeyGuard)
export class DistributorsController {
  constructor(private readonly distributorsService: DistributorsService) {}

  @Get()
  getDistributors(): Promise<DistributorResponse[]> {
    return this.distributorsService.getDistributors();
  }

  @Post()
  createDistributor(
    @Body() body: CreateDistributorDto,
  ): Promise<DistributorResponse> {
    return this.distributorsService.createDistributor(body);
  }

  @Patch(':slug')
  updateDistributor(
    @Param('slug') slug: string,
    @Body() body: UpdateDistributorDto,
  ): Promise<DistributorResponse> {
    return this.distributorsService.updateDistributor(slug, body);
  }

  @Post(':slug/releases')
  createRelease(
    @Param('slug') slug: string,
    @Body() body: CreateMovieReleaseDto,
  ): Promise<MovieReleaseResponse> {
    return this.distributorsService.createRelease(slug, body);
  }
}
