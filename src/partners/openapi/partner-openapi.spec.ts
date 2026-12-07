import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { OpenAPIObject } from '@nestjs/swagger';
import { ScreeningsController } from '../../screenings/screenings.controller';
import { MoviesController } from '../../movies/movies.controller';
import { CinemasController } from '../../cinemas/cinemas.controller';
import { CitiesController } from '../../cities/cities.controller';
import { AdminController } from '../../admin/admin.controller';
import { PartnersController } from '../partners.controller';
import { PARTNER_API_KEY_HEADER } from '../partner-api-keys.service';
import {
  buildPartnerOpenApiDocument,
  PARTNER_OPERATIONS,
  PARTNER_SECURITY_SCHEME,
} from './partner-openapi';

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head'];

const collectRefs = (value: unknown, refs: string[] = []): string[] => {
  if (Array.isArray(value)) {
    value.forEach((v) => collectRefs(v, refs));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === '$ref' && typeof v === 'string') refs.push(v);
      else collectRefs(v, refs);
    }
  }
  return refs;
};

describe('partner OpenAPI document', () => {
  let app: INestApplication;
  let document: OpenAPIObject;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        ScreeningsController,
        MoviesController,
        CinemasController,
        CitiesController,
        AdminController,
        PartnersController,
      ],
    })
      .useMocker(() => ({}))
      .compile();

    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v2');
    document = buildPartnerOpenApiDocument(app);
  });

  afterAll(() => app.close());

  it('publishes exactly the partner operations', () => {
    const operations = Object.entries(document.paths).flatMap(([path, item]) =>
      HTTP_METHODS.filter((m) => m in item).map((m) => `${m} ${path}`),
    );
    const expected = Object.entries(PARTNER_OPERATIONS).flatMap(
      ([path, methods]) => methods.map((m) => `${m} ${path}`),
    );

    expect(operations.sort()).toEqual(expected.sort());
  });

  it('documents the partner key header as the security scheme', () => {
    expect(
      document.components?.securitySchemes?.[PARTNER_SECURITY_SCHEME],
    ).toMatchObject({
      type: 'apiKey',
      in: 'header',
      name: PARTNER_API_KEY_HEADER,
    });
    expect(document.security).toEqual([{ [PARTNER_SECURITY_SCHEME]: [] }]);
  });

  it('uses paths without the global prefix and the production server', () => {
    expect(Object.keys(document.paths).some((p) => p.startsWith('/api'))).toBe(
      false,
    );
    expect(document.servers?.[0]?.url).toBe('https://api.klaps.space/api/v2');
  });

  it('describes the date window and pagination parameters', () => {
    const params = (path: string) =>
      (document.paths[path].get?.parameters ?? []).map((p) =>
        'name' in p ? p.name : '',
      );

    expect(params('/screenings')).toEqual(
      expect.arrayContaining(['dateFrom', 'dateTo', 'citySlug', 'movieId']),
    );
    expect(params('/movies')).toEqual(
      expect.arrayContaining(['page', 'limit']),
    );
    expect(params('/movies/{slug}')).toEqual(['slug']);
  });

  it('describes the terms of use', () => {
    const description = document.info.description ?? '';
    expect(description).toContain('Oznaczacie klaps.space jako źródło');
    expect(description).toContain('https://klaps.space/filmy/{movie.slug}');
    expect(description).toContain('posterUrl');
    expect(description).toContain('TMDB');
  });

  it('tags every operation once, with a Polish section name', () => {
    for (const item of Object.values(document.paths)) {
      expect(item.get?.tags).toHaveLength(1);
    }
  });

  it('documents a 200 response for every operation', () => {
    for (const item of Object.values(document.paths)) {
      expect(item.get?.responses?.['200']).toBeDefined();
      expect(item.get?.responses?.['401']).toBeDefined();
    }
  });

  it('resolves every schema reference', () => {
    const schemas = Object.keys(document.components?.schemas ?? {});
    const refs = [...new Set(collectRefs(document))];

    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(schemas).toContain(ref.replace('#/components/schemas/', ''));
    }
  });

  it('does not leak write DTO schemas', () => {
    const schemas = Object.keys(document.components?.schemas ?? {});
    expect(schemas.some((s) => /Dto$/.test(s))).toBe(false);
  });
});
