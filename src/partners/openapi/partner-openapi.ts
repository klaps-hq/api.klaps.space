import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { PARTNER_API_KEY_HEADER } from '../partner-api-keys.service';
import { PARTNER_OPENAPI_SCHEMAS } from './partner-openapi.schemas';

export const PARTNER_SECURITY_SCHEME = 'partnerApiKey';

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
Dostęp tylko do odczytu do repertuaru [klaps.space](https://klaps.space): seansów, filmów, kin i miast z całej Polski. Dane są odświeżane kilka razy dziennie, więc pobieranie co kilka godzin (np. co 6 h) w zupełności wystarcza.

## Uwierzytelnianie

Każde zapytanie wymaga nagłówka \`${PARTNER_API_KEY_HEADER}\` z kluczem partnera wydanym przez klaps.space:

\`\`\`
curl -H "${PARTNER_API_KEY_HEADER}: $KLAPS_API_KEY" "https://api.klaps.space/api/v2/screenings"
\`\`\`

Klucz jest tylko do odczytu i działa wyłącznie na endpointach z tej specyfikacji. Przy błędnym lub brakującym kluczu, a także na każdym innym adresie, API zwraca \`401\`. Klucz należy przechowywać po stronie serwera, nigdy w kodzie przeglądarki ani aplikacji mobilnej. Wyciek klucza należy zgłosić na kontakt@klaps.space: klucz zostanie unieważniony i zastąpiony nowym.

## Limity zapytań

Limity są liczone na klucz, łącznie dla wszystkich endpointów: **30 / 10 s**, **100 / min**, **1000 / h**. Każda odpowiedź zawiera nagłówki \`X-RateLimit-Limit-<okno>\`, \`X-RateLimit-Remaining-<okno>\` i \`X-RateLimit-Reset-<okno>\` (okno: \`short\`, \`long\`, \`partner\`). Po przekroczeniu limitu API zwraca \`429\` z nagłówkiem \`Retry-After-<okno>\` (w sekundach). Szczegóły filmów zaleca się pobierać sekwencyjnie, nie częściej niż ok. 1 zapytanie na sekundę.

## Okno dat i paginacja

- \`GET /screenings\` bez parametrów zwraca seanse od dziś (czas polski) przez 30 kolejnych dni. \`dateFrom\` przesuwa początek (koniec to wtedy \`dateFrom\` + 30 dni), a \`dateFrom\` razem z \`dateTo\` (obie daty włącznie) ustawiają dowolny zakres, zalecany do ok. 60 dni. Ten endpoint nie ma paginacji: jedno zapytanie zwraca cały repertuar z okna dla całej Polski.
- \`GET /movies\` jest paginowane (\`page\`, \`limit\`). Bez \`limit\` zwraca cały katalog, także filmy bez seansów. Zwykle nie jest potrzebne, bo \`GET /screenings\` zawiera skrót każdego filmu z seansami.

## Czas seansów

\`date\` i \`time\` to czas lokalny w Polsce. \`dateTime\` ma końcówkę \`Z\`, ale również zawiera **polski czas lokalny**, więc nie należy przeliczać strefy.

## Zalecana synchronizacja

1. \`GET /cities\` i \`GET /cinemas\`: słowniki.
2. \`GET /screenings?dateFrom=<dziś>&dateTo=<dziś + 30 dni>\`: cały repertuar.
3. Opcjonalnie \`GET /movies/{slug}\` dla nowych filmów.

Seanse identyfikuje \`id\`, filmy i kina \`slug\`. Seans, który zniknął z odpowiedzi, został odwołany lub zdjęty z repertuaru. Pola nieopisane w tej specyfikacji są wewnętrzne: mogą zniknąć bez uprzedzenia i nie wolno ich publikować.

## Warunki korzystania

Dostęp jest bezpłatny pod następującymi warunkami:

1. **Oznaczenie źródła.** Przy danych z API musi być widoczna informacja o źródle, np. „Źródło: klaps.space”.
2. **Linki do klaps.space** przy każdym seansie lub filmie:
   - film: \`https://klaps.space/filmy/{movie.slug}\`
   - seans: \`https://klaps.space/filmy/{movie.slug}#seans-{cinema.slug}-{RRRR-MM-DD}-{GG}-{MM}\` (data i godzina z \`date\` i \`time\`), np. \`https://klaps.space/filmy/milczenie-owiec-1991#seans-kino-pod-baranami-2026-12-12-18-30\`
   - kino: \`https://klaps.space/kina/{cinema.slug}\`, miasto: \`https://klaps.space/miasta/{city.slug}\`
3. **Opisy filmów** (\`description\`) można publikować.
4. **Plakaty i kadry** (\`posterUrl\`, \`backdropUrl\`) pochodzą z TMDB, nie z klaps.space. Należy pobierać je z TMDB po adresie z \`posterUrl\` i stosować się do [warunków TMDB](https://www.themoviedb.org/api-terms-of-use), w tym do wymogu atrybucji.
5. **Zakaz odsprzedaży.** Danych nie wolno odsprzedawać, a klucza udostępniać innym podmiotom.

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
    .setVersion('2.0')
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
