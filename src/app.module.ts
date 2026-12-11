import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { CitiesModule } from './cities/cities.module';
import { DatabaseModule } from './database/database.module';
import { MoviesModule } from './movies/movies.module';
import { GenresModule } from './genres/genres.module';
import { DirectorsModule } from './directors/directors.module';
import { ScreeningsModule } from './screenings/screenings.module';
import { CinemasModule } from './cinemas/cinemas.module';
import { SocialsModule } from './socials/socials.module';
import { ScrapersModule } from './scrapers/scrapers.module';
import { ShowtimesModule } from './showtimes/showtimes.module';
import { SearchModule } from './search/search.module';
import { SitemapModule } from './sitemap/sitemap.module';
import { LandingIntrosModule } from './landing-intros/landing-intros.module';
import { AdminModule } from './admin/admin.module';
import { SeriesModule } from './series/series.module';
import { DistributorsModule } from './distributors/distributors.module';
import { TicketingMatchesModule } from './ticketing-matches/ticketing-matches.module';
import {
  InternalBypassThrottlerGuard,
  PARTNER_THROTTLER_NAME,
} from './guards/internal-bypass-throttler.guard';
import { PartnersModule } from './partners/partners.module';
import { DatabaseExceptionFilter } from './common/filters/database-exception.filter';
import { AppLoggerModule } from './logger/logger.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    AppLoggerModule,
    DatabaseModule,
    PartnersModule,
    HealthModule,
    MoviesModule,
    CitiesModule,
    CinemasModule,
    GenresModule,
    DirectorsModule,
    SocialsModule,
    ScrapersModule,
    ScreeningsModule,
    ShowtimesModule,
    SearchModule,
    LandingIntrosModule,
    SitemapModule,
    AdminModule,
    SeriesModule,
    DistributorsModule,
    TicketingMatchesModule,
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 10_000, limit: 30 },
      { name: 'long', ttl: 60_000, limit: 100 },
      // Partner keys only (the guard skips it for other traffic): an hourly
      // budget per key, generous for a full sync every few hours.
      { name: PARTNER_THROTTLER_NAME, ttl: 3_600_000, limit: 1000 },
    ]),
  ],
  providers: [
    { provide: APP_GUARD, useClass: InternalBypassThrottlerGuard },
    { provide: APP_FILTER, useClass: DatabaseExceptionFilter },
  ],
})
export class AppModule {}
