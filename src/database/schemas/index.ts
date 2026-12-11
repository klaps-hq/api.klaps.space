export { actorsTable as actors } from './actors.schema';
export { cinemasTable as cinemas } from './cinemas.schema';
export { citiesTable as cities } from './cities.schema';
export { countriesTable as countries } from './countries.schema';
export { directorsTable as directors } from './directors.schema';
export { genresTable as genres } from './genres.schema';
export { landingIntrosTable as landing_intros } from './landing_intros.schema';
export { socialsImagesTable as socials_images } from './socials_images.schema';
export { socialsPostsTable as socials_posts } from './socials_posts.schema';
export {
  socialsPlansTable as socials_plans,
  socialsPlanMediaTable as socials_plan_media,
} from './socials_plans.schema';
export { partnerApiUsageTable as partner_api_usage } from './partner_api_usage.schema';
export { moviesTable as movies } from './movies.schema';
export { moviesActorsTable as movies_actors } from './movies_actors.schema';
export { moviesCountriesTable as movies_countries } from './movies_countries.schema';
export { moviesDirectorsTable as movies_directors } from './movies_directors.schema';
export { moviesGenresTable as movies_genres } from './movies_genres.schema';
export { moviesScriptwritersTable as movies_scriptwriters } from './movies_scriptwriters.schema';
export { screeningsTable as screenings } from './screenings.schema';
export {
  distributorsTable as distributors,
  movieReleasesTable as movie_releases,
} from './distributors.schema';
export {
  seriesTable as series,
  seriesAliasesTable as series_aliases,
} from './series.schema';
export { ticketingMatchesTable as ticketing_matches } from './ticketing_matches.schema';
export { scrapersTable as scrapers } from './scrapers.schema';
export { scraperRunsTable as scraper_runs } from './scraper_runs.schema';
export { scraperLogsTable as scraper_logs } from './scraper_logs.schema';
export { scriptwritersTable as scriptwriters } from './scriptwriters.schema';
export { showtimesTable as showtimes } from './showtimes.schema';

export * from './relations';
