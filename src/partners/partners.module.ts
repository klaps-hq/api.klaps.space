import { Global, Module } from '@nestjs/common';
import { PartnerApiKeysService } from './partner-api-keys.service';

/**
 * Global so that ReadAccessGuard (used in feature modules) and the global
 * throttler guard can both resolve partner keys.
 */
@Global()
@Module({
  providers: [PartnerApiKeysService],
  exports: [PartnerApiKeysService],
})
export class PartnersModule {}
