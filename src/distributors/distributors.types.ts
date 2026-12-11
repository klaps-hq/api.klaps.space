export type MovieReleaseResponse = {
  id: number;
  movieId: number;
  url: string | null;
};

export type DistributorResponse = {
  id: number;
  slug: string;
  name: string;
  websiteUrl: string | null;
  logoUrl: string | null;
  isPartner: boolean;
  releases: MovieReleaseResponse[];
};

/** The distributor of a screening's release, as listings show it. */
export type ScreeningDistributorResponse = {
  slug: string;
  name: string;
  logoUrl: string | null;
  /** The film's page at the distributor, else the distributor's site. */
  url: string | null;
  /** Links to the distributor are marked rel="sponsored". */
  isPartner: boolean;
};
