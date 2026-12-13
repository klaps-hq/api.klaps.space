import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { CitiesController } from '../../cities/cities.controller';
import {
  partnerDocsPaths,
  renderPartnerDocsPage,
  setupPartnerDocs,
} from './partner-docs';

describe('partnerDocsPaths', () => {
  it('builds absolute URLs under the API prefix', () => {
    expect(partnerDocsPaths('api/v2')).toEqual({
      page: '/api/v2/docs',
      spec: '/api/v2/openapi.json',
      redocScript: '/api/v2/docs/redoc.standalone.js',
    });
    expect(partnerDocsPaths('/api/v2/').page).toBe('/api/v2/docs');
  });
});

describe('renderPartnerDocsPage', () => {
  const html = renderPartnerDocsPage(partnerDocsPaths('api/v2'));

  it('points Redoc at the spec and the self-hosted bundle', () => {
    expect(html).toContain('spec-url="/api/v2/openapi.json"');
    expect(html).toContain(
      '<script src="/api/v2/docs/redoc.standalone.js"></script>',
    );
  });

  it('has no inline script and no external resources (CSP)', () => {
    const scripts = html.match(/<script[^>]*>[\s\S]*?<\/script>/g) ?? [];
    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toMatch(/^<script src="[^"]+"><\/script>$/);
    expect(html).not.toMatch(/https?:\/\//);
  });
});

describe('setupPartnerDocs', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CitiesController],
    })
      .useMocker(() => ({}))
      .compile();

    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    app.setGlobalPrefix('api/v2');
    setupPartnerDocs(app, 'api/v2');
    await app.listen(0);
    baseUrl = await app.getUrl();
  });

  afterAll(() => app.close());

  it('serves the Redoc page', async () => {
    const res = await fetch(`${baseUrl}/api/v2/docs`);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    await expect(res.text()).resolves.toContain('<redoc');
  });

  it('lets Redoc start its search worker on the docs page only', async () => {
    const docs = await fetch(`${baseUrl}/api/v2/docs`);
    const spec = await fetch(`${baseUrl}/api/v2/openapi.json`);

    expect(docs.headers.get('content-security-policy')).toContain(
      "worker-src 'self' blob:",
    );
    expect(spec.headers.get('content-security-policy')).toBeNull();
  });

  it('serves the partner spec as JSON', async () => {
    const res = await fetch(`${baseUrl}/api/v2/openapi.json`);
    const spec = (await res.json()) as { paths: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(Object.keys(spec.paths)).toEqual(['/cities']);
  });

  it('serves the Redoc bundle from node_modules', async () => {
    const res = await fetch(`${baseUrl}/api/v2/docs/redoc.standalone.js`);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
    expect((await res.text()).length).toBeGreaterThan(100_000);
  });
});
