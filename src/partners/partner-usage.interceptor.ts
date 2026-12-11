import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import type { PartnerRequest } from '../guards/read-access.guard';
import { PartnerUsageService } from './partner-usage.service';

/**
 * Counts every request that ReadAccessGuard accepted with a partner key
 * (guards run before interceptors, so `request.partner` is already set).
 */
@Injectable()
export class PartnerUsageInterceptor implements NestInterceptor {
  constructor(private readonly usage: PartnerUsageService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() === 'http') {
      const request = context.switchToHttp().getRequest<PartnerRequest>();
      if (request.partner) this.usage.record(request.partner);
    }
    return next.handle();
  }
}
