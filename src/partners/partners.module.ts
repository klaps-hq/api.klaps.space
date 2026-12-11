import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PartnerApiKeysService } from './partner-api-keys.service';
import { PartnerUsageRepository } from './partner-usage.repository';
import { PartnerUsageService } from './partner-usage.service';
import { PartnerUsageInterceptor } from './partner-usage.interceptor';
import { PartnerResponseInterceptor } from './partner-response.interceptor';
import { PartnersController } from './partners.controller';

/**
 * Partner API access: read-only keys, usage statistics and the admin view.
 * Global so that ReadAccessGuard (used in feature modules) and the global
 * throttler guard can both resolve partner keys.
 */
@Global()
@Module({
  controllers: [PartnersController],
  providers: [
    PartnerApiKeysService,
    PartnerUsageRepository,
    PartnerUsageService,
    { provide: APP_INTERCEPTOR, useClass: PartnerUsageInterceptor },
    { provide: APP_INTERCEPTOR, useClass: PartnerResponseInterceptor },
  ],
  exports: [PartnerApiKeysService],
})
export class PartnersModule {}
