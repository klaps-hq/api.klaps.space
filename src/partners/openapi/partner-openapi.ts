import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { PARTNER_API_KEY_HEADER } from '../partner-api-keys.service';
import { PARTNER_OPENAPI_SCHEMAS } from './partner-openapi.schemas';

export const PARTNER_SECURITY_SCHEME = 'partnerApiKey';
export const PARTNER_DOCS_PATH = 'docs';
export const PARTNER_OPENAPI_JSON_PATH = 'openapi.json';

/**
 * The only operations published in the partner spec, and the only ones a
 * partner key can call (ReadAccessGuard). Everything else the controllers
 * expose (writes, admin, internal reads) is stripped from the document.
 */
export const PARTNER_OPERATIONS: Record<string, string[]> = {
  '/screenings': ['get'],
  '/movies': ['get'],
  '/movies/{slug}': ['get'],
  '/cinemas': ['get'],
  '/cinemas/{slug}': ['get'],
  '/cities': ['get'],
};

const DESCRIPTION = `
Dostęp tylko do odczytu do repertuaru [klaps.space](https://klaps.space): seansów, filmów, kin i miast z całej Polski. Dane odświeżamy kilka razy dziennie, więc pobieranie co kilka godzin (np. co 6 h) w zupełności wystarcza.

## Uwierzytelnianie

Każde zapytanie musi mieć nagłówek \`${PARTNER_API_KEY_HEADER}\` z kluczem, który dostaliście od nas:

\`\`\`
curl -H "${PARTNER_API_KEY_HEADER}: $KLAPS_API_KEY" "https://api.klaps.space/api/v2/screenings"
\`\`\`

Klucz jest tylko do odczytu i działa wyłącznie na endpointach z tej specyfikacji. Przy złym lub brakującym kluczu, a także na każdym innym adresie, API zwraca \`401\`. Trzymajcie klucz po stronie serwera (nie w kodzie przeglądarki ani aplikacji mobilnej). Jeśli wycieknie, napiszcie do nas: unieważnimy go i wydamy nowy.

## Limity zapytań

Liczone na klucz, łącznie dla wszystkich endpointów: **30 / 10 s**, **100 / min**, **1000 / h**. Każda odpowiedź ma nagłówki \`X-RateLimit-Limit-<okno>\`, \`X-RateLimit-Remaining-<okno>\` i \`X-RateLimit-Reset-<okno>\` (okno: \`short\`, \`long\`, \`partner\`). Po przekroczeniu limitu API zwraca \`429\` z nagłówkiem \`Retry-After-<okno>\` (sekundy). Szczegóły filmów dociągajcie sekwencyjnie, najwyżej ok. 1 zapytanie na sekundę.

## Okno dat i paginacja

- \`GET /screenings\` bez parametrów zwraca seanse od dziś (czas polski) przez 30 kolejnych dni. \`dateFrom\` przesuwa początek (koniec to wtedy \`dateFrom\` + 30 dni), \`dateFrom\` z \`dateTo\` (obie włącznie) ustawiają dowolny zakres; prosimy o nie więcej niż ok. 60 dni naraz. Ten endpoint nie ma paginacji: jedno zapytanie zwraca cały repertuar z okna dla całej Polski.
- \`GET /movies\` jest paginowane (\`page\`, \`limit\`); bez \`limit\` zwraca cały katalog, także filmy bez seansów. Zwykle nie jest potrzebne, bo \`GET /screenings\` zawiera skrót każdego filmu z seansami.

## Czas seansów

\`date\` i \`time\` to czas lokalny w Polsce. \`dateTime\` ma końcówkę \`Z\`, ale też zawiera **polski czas lokalny**: nie przeliczajcie strefy.

## Zalecana synchronizacja

1. \`GET /cities\` i \`GET /cinemas\`: słowniki.
2. \`GET /screenings?dateFrom=<dziś>&dateTo=<dziś + 30 dni>\`: cały repertuar.
3. Opcjonalnie \`GET /movies/{slug}\` dla nowych filmów.

Seanse identyfikujcie po \`id\`, filmy i kina po \`slug\`. Seans, który zniknął z odpowiedzi, został odwołany lub zdjęty z repertuaru. Pola, których nie ma w tej specyfikacji, są wewnętrzne: mogą zniknąć bez uprzedzenia i nie wolno ich publikować.

## Warunki korzystania

Dostęp jest bezpłatny pod warunkiem, że:

1. **Oznaczacie klaps.space jako źródło** danych (np. „Źródło: klaps.space”), w miejscu widocznym dla użytkownika.
2. **Linkujecie do klaps.space** przy każdym seansie lub filmie:
   - film: \`https://klaps.space/filmy/{movie.slug}\`
   - seans: \`https://klaps.space/filmy/{movie.slug}#seans-{cinema.slug}-{RRRR-MM-DD}-{GG}-{MM}\` (data i godzina z \`date\` i \`time\`), np. \`https://klaps.space/filmy/milczenie-owiec-1991#seans-kino-pod-baranami-2026-12-12-18-30\`
   - kino: \`https://klaps.space/kina/{cinema.slug}\`, miasto: \`https://klaps.space/miasta/{city.slug}\`
3. **Opisy filmów** (\`description\`) możecie publikować.
4. **Plakaty i kadry** (\`posterUrl\`, \`backdropUrl\`) pochodzą z TMDB, nie od nas. Pobierajcie je z TMDB po adresie z \`posterUrl\` i stosujcie się do [warunków TMDB](https://www.themoviedb.org/api-terms-of-use), w tym do wymogu atrybucji.
5. Nie odsprzedajecie danych ani nie udostępniacie klucza innym.

Kontakt: kontakt@klaps.space
`.trim();

/** Keeps only the partner operations and installs the response schemas. */
export const toPartnerDocument = (document: OpenAPIObject): OpenAPIObject => {
  const paths: OpenAPIObject['paths'] = {};

  for (const [path, methods] of Object.entries(PARTNER_OPERATIONS)) {
    const item = document.paths[path];
    if (!item) continue;

    const kept: Record<string, unknown> = {};
    for (const method of methods) {
      const operation = item[method as keyof typeof item];
      if (operation) kept[method] = operation;
    }
    if (Object.keys(kept).length > 0) paths[path] = kept;
  }

  return {
    ...document,
    paths,
    components: {
      ...document.components,
      schemas: PARTNER_OPENAPI_SCHEMAS,
    },
  };
};

export const buildPartnerOpenApiDocument = (
  app: INestApplication,
): OpenAPIObject => {
  const config = new DocumentBuilder()
    .setTitle('klaps.space: API dla partnerów')
    .setDescription(DESCRIPTION)
    .setVersion('2')
    .addServer('https://api.klaps.space/api/v2')
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: PARTNER_API_KEY_HEADER,
        description: 'Klucz partnera (kps_...).',
      },
      PARTNER_SECURITY_SCHEME,
    )
    .addSecurityRequirements(PARTNER_SECURITY_SCHEME)
    .build();

  return toPartnerDocument(
    SwaggerModule.createDocument(app, config, {
      ignoreGlobalPrefix: true,
      // One tag per endpoint, set by @PartnerEndpoint (Polish names).
      autoTagControllers: false,
      operationIdFactory: (controllerKey, methodKey) =>
        `${controllerKey.replace(/Controller$/, '')}_${methodKey}`,
    }),
  );
};

/**
 * Serves the partner docs publicly: Swagger UI at /api/v2/docs and the raw
 * spec at /api/v2/openapi.json. The spec lists only read endpoints that
 * need a key anyway, so publishing it exposes nothing sensitive.
 */
export const setupPartnerDocs = (app: INestApplication): void => {
  SwaggerModule.setup(
    PARTNER_DOCS_PATH,
    app,
    buildPartnerOpenApiDocument(app),
    {
      useGlobalPrefix: true,
      jsonDocumentUrl: PARTNER_OPENAPI_JSON_PATH,
      raw: ['json'],
      customSiteTitle: 'klaps.space: API dla partnerów',
      swaggerOptions: { persistAuthorization: true },
    },
  );
};
