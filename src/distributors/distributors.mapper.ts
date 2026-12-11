import type {
  Distributor,
  MovieRelease,
} from '../database/schemas/distributors.schema';
import type {
  DistributorResponse,
  MovieReleaseResponse,
  ScreeningDistributorResponse,
} from './distributors.types';

/** Distributor columns a screening listing loads through its release. */
export const screeningDistributorColumns = {
  slug: true,
  name: true,
  websiteUrl: true,
  logoUrl: true,
  isPartner: true,
} as const;

export type ScreeningReleaseInput = Pick<MovieRelease, 'url'> & {
  distributor: Pick<
    Distributor,
    'slug' | 'name' | 'websiteUrl' | 'logoUrl' | 'isPartner'
  >;
};

export const mapMovieRelease = ({
  id,
  movieId,
  url,
}: MovieRelease): MovieReleaseResponse => ({ id, movieId, url });

export const mapDistributor = (
  distributor: Distributor,
  releases: MovieRelease[] = [],
): DistributorResponse => ({
  id: distributor.id,
  slug: distributor.slug,
  name: distributor.name,
  websiteUrl: distributor.websiteUrl,
  logoUrl: distributor.logoUrl,
  isPartner: distributor.isPartner,
  releases: releases.map(mapMovieRelease),
});

export const mapScreeningDistributor = (
  release: ScreeningReleaseInput | null | undefined,
): ScreeningDistributorResponse | null => {
  if (!release) return null;
  const { distributor } = release;
  return {
    slug: distributor.slug,
    name: distributor.name,
    logoUrl: distributor.logoUrl,
    url: release.url ?? distributor.websiteUrl,
    isPartner: distributor.isPartner,
  };
};
