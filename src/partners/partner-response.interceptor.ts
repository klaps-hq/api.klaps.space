import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import type { PartnerRequest } from '../guards/read-access.guard';

/**
 * Fields derived from Filmweb (ids, page links, ratings). We use them
 * internally but must not hand them to partners for republication.
 */
const FILMWEB_FIELDS = new Set(['sourceId', 'filmwebUrl', 'ratings']);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  Object.getPrototypeOf(value) === Object.prototype;

/**
 * Returns a copy of a response without Filmweb-derived fields, at any depth.
 * `url` is dropped only next to `sourceId`: there it is the Filmweb page of
 * the movie, while elsewhere (cinema operator, photos) it is our own data.
 */
export const stripFilmwebFields = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stripFilmwebFields);
  if (!isPlainObject(value)) return value;

  const hasSourceId = 'sourceId' in value;
  const result: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(value)) {
    if (FILMWEB_FIELDS.has(key)) continue;
    if (key === 'url' && hasSourceId) continue;
    result[key] = stripFilmwebFields(field);
  }
  return result;
};

/** Removes Filmweb-derived fields from responses to partner keys. */
@Injectable()
export class PartnerResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const request = context.switchToHttp().getRequest<PartnerRequest>();
    if (!request.partner) return next.handle();

    return next.handle().pipe(map(stripFilmwebFields));
  }
}
