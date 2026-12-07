import { ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerRequest } from '@nestjs/throttler';
import { createHash } from 'crypto';
import { Request } from 'express';
import { INTERNAL_API_KEY_HEADER } from './internal-api-key.guard';
import {
  PARTNER_API_KEY_HEADER,
  PartnerApiKeysService,
} from '../partners/partner-api-keys.service';

/** Throttler applied only to partner keys (see app.module.ts). */
export const PARTNER_THROTTLER_NAME = 'partner';

const PARTNER_TRACKER_PREFIX = 'partner:';

/**
 * Skips rate limiting for requests carrying a valid internal API key
 * (trusted scraper / internal services).
 *
 * Requests with a valid partner key are counted per key instead of per IP,
 * across all endpoints together, and additionally hit the hourly
 * "partner" throttler. Anonymous traffic is throttled per IP and endpoint
 * as before, and the "partner" throttler does not apply to it.
 */
@Injectable()
export class InternalBypassThrottlerGuard extends ThrottlerGuard {
  @Inject()
  private readonly configService!: ConfigService;

  @Inject()
  private readonly partnerApiKeys!: PartnerApiKeysService;

  protected override shouldSkip(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const providedKey = request.headers[INTERNAL_API_KEY_HEADER];
    const expectedKey = this.configService.get<string>('INTERNAL_API_KEY');

    return Promise.resolve(!!expectedKey && providedKey === expectedKey);
  }

  protected override async handleRequest(
    requestProps: ThrottlerRequest,
  ): Promise<boolean> {
    const isPartnerThrottler =
      requestProps.throttler.name === PARTNER_THROTTLER_NAME;
    if (isPartnerThrottler) {
      const request = requestProps.context.switchToHttp().getRequest<Request>();
      if (!this.resolvePartner(request)) return true;
    }
    return super.handleRequest(requestProps);
  }

  protected override getTracker(req: Request): Promise<string> {
    const partner = this.resolvePartner(req);
    if (partner) return Promise.resolve(PARTNER_TRACKER_PREFIX + partner);
    return super.getTracker(req);
  }

  protected override generateKey(
    context: ExecutionContext,
    suffix: string,
    name: string,
  ): string {
    // Partner budgets are shared across all endpoints, not per handler.
    if (suffix.startsWith(PARTNER_TRACKER_PREFIX)) {
      return createHash('sha256').update(`${suffix}-${name}`).digest('hex');
    }
    return super.generateKey(context, suffix, name);
  }

  private resolvePartner(req: Request): string | null {
    return this.partnerApiKeys.resolvePartner(
      req.headers[PARTNER_API_KEY_HEADER],
    );
  }
}
