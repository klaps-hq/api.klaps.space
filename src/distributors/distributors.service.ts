import { Injectable, NotFoundException } from '@nestjs/common';
import { toSlug } from '../lib/slug';
import type { Distributor } from '../database/schemas/distributors.schema';
import { DistributorsRepository } from './distributors.repository';
import { mapDistributor, mapMovieRelease } from './distributors.mapper';
import type { CreateDistributorDto } from './dto/create-distributor.dto';
import type { UpdateDistributorDto } from './dto/update-distributor.dto';
import type { CreateMovieReleaseDto } from './dto/create-movie-release.dto';
import type {
  DistributorResponse,
  MovieReleaseResponse,
} from './distributors.types';

@Injectable()
export class DistributorsService {
  constructor(private readonly repo: DistributorsRepository) {}

  async getDistributors(): Promise<DistributorResponse[]> {
    const rows = await this.repo.findAll();
    return rows.map(({ releases, ...distributor }) =>
      mapDistributor(distributor, releases),
    );
  }

  async createDistributor(
    dto: CreateDistributorDto,
  ): Promise<DistributorResponse> {
    const { slug, ...values } = dto;
    const row = await this.repo.insert({
      ...values,
      slug: slug ?? toSlug(dto.name),
    });
    return mapDistributor(row);
  }

  async updateDistributor(
    slug: string,
    dto: UpdateDistributorDto,
  ): Promise<DistributorResponse> {
    const distributor = await this.getBySlug(slug);
    const row = Object.keys(dto).length
      ? await this.repo.update(distributor.id, dto)
      : distributor;
    return mapDistributor(row);
  }

  async createRelease(
    slug: string,
    dto: CreateMovieReleaseDto,
  ): Promise<MovieReleaseResponse> {
    const distributor = await this.getBySlug(slug);
    const release = await this.repo.insertRelease(
      distributor.id,
      dto.movieId,
      dto.url ?? null,
    );
    return mapMovieRelease(release);
  }

  private async getBySlug(slug: string): Promise<Distributor> {
    const distributor = await this.repo.findBySlug(slug);
    if (!distributor) {
      throw new NotFoundException(`Distributor "${slug}" not found`);
    }
    return distributor;
  }
}
