import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Response } from 'express';
import helmet from 'helmet';
import { buildPartnerOpenApiDocument } from './partner-openapi';

const DOCS_TITLE = 'klaps.space: API dla partnerów';
const REDOC_BUNDLE = require.resolve('redoc/bundles/redoc.standalone.js');
// Page and spec change with every deploy, so they are cached briefly; the
// Redoc bundle only changes with the package version.
const DOCS_MAX_AGE_SECONDS = 300;
const BUNDLE_MAX_AGE_SECONDS = 86_400;

/**
 * The global helmet CSP plus what Redoc needs on the docs page only: its
 * search runs in a worker created from a blob URL, and the "API docs by
 * Redocly" footer loads the Redocly logo from their CDN.
 */
export const partnerDocsCsp = helmet.contentSecurityPolicy({
  directives: {
    workerSrc: ["'self'", 'blob:'],
    imgSrc: ["'self'", 'data:', 'https://cdn.redoc.ly'],
  },
});

export type PartnerDocsPaths = {
  page: string;
  spec: string;
  redocScript: string;
};

/** Public URLs of the partner docs under the API prefix (e.g. "api/v2"). */
export const partnerDocsPaths = (prefix: string): PartnerDocsPaths => {
  const base = `/${prefix.replace(/^\/+|\/+$/g, '')}`;
  return {
    page: `${base}/docs`,
    spec: `${base}/openapi.json`,
    redocScript: `${base}/docs/redoc.standalone.js`,
  };
};

/**
 * Redoc page. Configuration lives in attributes and the bundle is served by
 * us, so the page needs no inline script and no CDN, and it works under the
 * default helmet Content-Security-Policy.
 */
export const renderPartnerDocsPage = (paths: PartnerDocsPaths): string =>
  `<!DOCTYPE html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${DOCS_TITLE}</title>
  </head>
  <body>
    <redoc
      spec-url="${paths.spec}"
      expand-responses="200"
      required-props-first
      sort-props-alphabetically="false"
      json-sample-expand-level="2"
      hide-hostname
    ></redoc>
    <script src="${paths.redocScript}"></script>
  </body>
</html>
`;

const cacheFor = (res: Response, seconds: number): void => {
  res.setHeader('Cache-Control', `public, max-age=${seconds}`);
};

/**
 * Serves the partner docs publicly: Redoc at /<prefix>/docs and the raw spec
 * at /<prefix>/openapi.json. The spec lists only read endpoints that need a
 * key anyway, so publishing it exposes nothing sensitive. The routes are
 * plain Express handlers, outside Nest guards and throttling: static content.
 */
export const setupPartnerDocs = (
  app: NestExpressApplication,
  prefix: string,
): void => {
  const paths = partnerDocsPaths(prefix);
  const spec = buildPartnerOpenApiDocument(app);
  const page = renderPartnerDocsPage(paths);
  const server = app.getHttpAdapter().getInstance();

  server.get(paths.page, partnerDocsCsp, (_req, res) => {
    cacheFor(res, DOCS_MAX_AGE_SECONDS);
    res.type('html').send(page);
  });
  server.get(paths.spec, (_req, res) => {
    cacheFor(res, DOCS_MAX_AGE_SECONDS);
    res.json(spec);
  });
  server.get(paths.redocScript, (_req, res) => {
    cacheFor(res, BUNDLE_MAX_AGE_SECONDS);
    res.sendFile(REDOC_BUNDLE);
  });
};
