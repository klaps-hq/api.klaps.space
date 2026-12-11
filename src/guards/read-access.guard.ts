import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { INTERNAL_API_KEY_HEADER } from './internal-api-key.guard';
import {
  PARTNER_API_KEY_HEADER,
  PartnerApiKeysService,
} from '../partners/partner-api-keys.service';

/** Request augmented with the partner name once a partner key is accepted. */
export type PartnerRequest = Request & { partner?: string };

/**
 * Guard for the public read endpoints shared with partners
 * (GET /screenings, /movies, /movies/:slug, /cinemas, /cinemas/:slug, /cities).
 *
 * Accepts either the internal API key (frontend, scraper) or a read-only
 * partner key from PARTNER_API_KEYS. Partner keys are only honoured on GET
 * requests; every other endpoint keeps InternalApiKeyGuard, which ignores
 * partner keys entirely.
 */
@Injectable()
export class ReadAccessGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    private readonly partnerApiKeys: PartnerApiKeysService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<PartnerRequest>();

    const internalKey = request.headers[INTERNAL_API_KEY_HEADER];
    const expectedInternalKey =
      this.configService.get<string>('INTERNAL_API_KEY');
    if (
      expectedInternalKey &&
      typeof internalKey === 'string' &&
      internalKey === expectedInternalKey
    ) {
      return true;
    }

    const partnerKey = request.headers[PARTNER_API_KEY_HEADER];
    if (partnerKey === undefined) {
      if (internalKey !== undefined) {
        throw new UnauthorizedException('Invalid internal API key');
      }
      throw new UnauthorizedException('Missing API key');
    }

    const partner = this.partnerApiKeys.resolvePartner(partnerKey);
    if (!partner) {
      throw new UnauthorizedException('Invalid API key');
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      throw new UnauthorizedException('Partner API keys are read-only');
    }

    request.partner = partner;
    return true;
  }
}
