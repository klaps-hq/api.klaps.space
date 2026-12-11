import { Inject, Injectable } from '@nestjs/common';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { asc, eq } from 'drizzle-orm';
import * as schema from '../database/schemas';
import * as relations from '../database/schemas/relations';
import { DRIZZLE } from '../database/constants';
import type {
  Distributor,
  MovieRelease,
  NewDistributor,
} from '../database/schemas/distributors.schema';

type FullSchema = typeof schema & typeof relations;

export type DistributorWithReleases = Distributor & {
  releases: MovieRelease[];
};

export type DistributorChanges = Partial<
  Pick<Distributor, 'name' | 'websiteUrl' | 'logoUrl' | 'isPartner'>
>;

@Injectable()
export class DistributorsRepository {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: NodePgDatabase<FullSchema>,
  ) {}

  findAll(): Promise<DistributorWithReleases[]> {
    return this.db.query.distributors.findMany({
      orderBy: asc(schema.distributors.name),
      with: {
        releases: { orderBy: asc(schema.movie_releases.id) },
      },
    });
  }

  findBySlug(slug: string): Promise<Distributor | undefined> {
    return this.db.query.distributors.findFirst({
      where: eq(schema.distributors.slug, slug),
    });
  }

  async insert(values: NewDistributor): Promise<Distributor> {
    const [row] = await this.db
      .insert(schema.distributors)
      .values(values)
      .returning();
    return row;
  }

  async update(id: number, set: DistributorChanges): Promise<Distributor> {
    const [row] = await this.db
      .update(schema.distributors)
      .set({ ...set, updatedAt: new Date() })
      .where(eq(schema.distributors.id, id))
      .returning();
    return row;
  }

  async insertRelease(
    distributorId: number,
    movieId: number,
    url: string | null,
  ): Promise<MovieRelease> {
    const [row] = await this.db
      .insert(schema.movie_releases)
      .values({ distributorId, movieId, url })
      .returning();
    return row;
  }
}
