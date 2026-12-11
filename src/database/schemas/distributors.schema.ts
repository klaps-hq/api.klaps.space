import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import { moviesTable } from './movies.schema';

// A film distributor (e.g. RESET). Written by hand, never by the scraper.
export const distributorsTable = pgTable('distributors', {
  id: serial().primaryKey(),
  slug: varchar({ length: 100 }).notNull().unique(),
  name: varchar({ length: 255 }).notNull(),
  websiteUrl: varchar({ length: 500 }),
  // White or monochrome logo for the dark site, served from object storage.
  logoUrl: varchar({ length: 500 }),
  // The cooperation includes a link exchange: the site marks links sponsored.
  isPartner: boolean().notNull().default(false),
  createdAt: timestamp().notNull().defaultNow(),
  updatedAt: timestamp().notNull().defaultNow(),
});

// One distributor's release of a film (a rerelease, a cycle run). Distribution
// belongs to a release rather than the film, so a film can have several.
export const movieReleasesTable = pgTable(
  'movie_releases',
  {
    id: serial().primaryKey(),
    movieId: integer()
      .references(() => moviesTable.id)
      .notNull(),
    distributorId: integer()
      .references(() => distributorsTable.id)
      .notNull(),
    // The film's page on the distributor's site.
    url: varchar({ length: 500 }),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (table) => [index('movie_releases_movie_id_idx').on(table.movieId)],
);

export type Distributor = typeof distributorsTable.$inferSelect;
export type NewDistributor = typeof distributorsTable.$inferInsert;
export type MovieRelease = typeof movieReleasesTable.$inferSelect;
