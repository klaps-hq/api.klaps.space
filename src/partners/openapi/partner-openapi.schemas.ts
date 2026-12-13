import type { ReferenceObject, SchemaObject } from '@nestjs/swagger';

/**
 * Response schemas of the partner API. The response types are TypeScript
 * type aliases, which @nestjs/swagger cannot introspect, so they are
 * described here. Filmweb-derived fields (ids, links, ratings) are not
 * documented: PartnerResponseInterceptor strips them from partner responses.
 *
 * Examples are illustrative: the docs build response samples from them.
 */

type Schema = SchemaObject | ReferenceObject;

const withMeta = (
  schema: SchemaObject,
  description?: string,
  example?: unknown,
): SchemaObject => ({
  ...schema,
  ...(description && { description }),
  ...(example !== undefined && { example }),
});

const str = (description?: string, example?: string): SchemaObject =>
  withMeta({ type: 'string' }, description, example);
const nstr = (description?: string, example?: string | null): SchemaObject =>
  withMeta({ type: 'string', nullable: true }, description, example);
const int = (description?: string, example?: number): SchemaObject =>
  withMeta({ type: 'integer' }, description, example);
const nint = (description?: string, example?: number | null): SchemaObject =>
  withMeta({ type: 'integer', nullable: true }, description, example);
const nnum = (description?: string, example?: number | null): SchemaObject =>
  withMeta({ type: 'number', nullable: true }, description, example);
const bool = (description?: string, example?: boolean): SchemaObject =>
  withMeta({ type: 'boolean' }, description, example);
const date = (description: string, example: string | null): SchemaObject =>
  withMeta(
    { type: 'string', format: 'date', nullable: true },
    description,
    example,
  );
const ref = (name: string): ReferenceObject => ({
  $ref: `#/components/schemas/${name}`,
});
const arr = (items: Schema, description?: string): SchemaObject =>
  withMeta({ type: 'array', items }, description);
const obj = (
  properties: Record<string, Schema>,
  description?: string,
  optional: string[] = [],
): SchemaObject => ({
  type: 'object',
  ...(description && { description }),
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
});

const updatedAt = (what: string) => ({
  ...str(
    `Ostatnia zmiana ${what} (ISO 8601, UTC).`,
    '2026-12-13T08:15:00.000Z',
  ),
  format: 'date-time',
});

const city = obj(
  {
    id: int(undefined, 3),
    slug: str(
      'Identyfikator w adresach: https://klaps.space/miasta/{slug}',
      'krakow',
    ),
    name: str('Nazwa miasta.', 'Kraków'),
    nameDeclinated: str('Forma po "w".', 'Krakowie'),
    population: nint(undefined, 804237),
    description: nstr(undefined, null),
    voivodeship: nstr('Województwo.', 'małopolskie'),
    numberOfCinemas: int('Tylko w GET /cities.', 14),
    updatedAt: updatedAt('kin w mieście lub ich seansów'),
  },
  'Miasto.',
  ['numberOfCinemas', 'updatedAt'],
);

const cinemaSummary = obj(
  {
    id: int(undefined, 42),
    slug: str(
      'Identyfikator w adresach: https://klaps.space/kina/{slug}',
      'kino-pod-baranami',
    ),
    name: str(undefined, 'Kino Pod Baranami'),
    street: nstr('Ulica i numer.', 'Rynek Główny 27'),
    postalCode: nstr('Kod pocztowy.', '31-010'),
    description: nstr(undefined, 'Kino studyjne w Pałacu Pod Baranami.'),
    isOpenAir: bool('Kino plenerowe (sezonowe).', false),
    latitude: nnum('Tylko w GET /cinemas.', 50.0614),
    longitude: nnum('Tylko w GET /cinemas.', 19.9366),
    updatedAt: updatedAt('kina lub jego seansów'),
    city: ref('City'),
  },
  'Kino (skrót).',
  ['latitude', 'longitude', 'updatedAt'],
);

const cinemaDetails = obj(
  {
    phone: nstr(undefined, '+48 12 000 00 00'),
    repertoireUrl: nstr(
      'Repertuar na stronie kina.',
      'https://kino.example/repertuar',
    ),
    bookingUrl: nstr('Rezerwacja biletów.', 'https://kino.example/bilety'),
    facebookUrl: nstr(undefined, null),
    instagramUrl: nstr(undefined, null),
    operator: {
      ...obj(
        { name: str(undefined, 'Fundacja Kino'), url: nstr(undefined, null) },
        'Operator lub sieć kina.',
      ),
      nullable: true,
    },
    screens: nint('Liczba sal.', 3),
    rooms: arr({ type: 'object' }, 'Sale (nazwa, liczba miejsc...).'),
    accessibility: {
      type: 'object',
      nullable: true,
      description: 'Informacje o dostępności.',
    },
    logoUrl: nstr(undefined, null),
    photos: arr({ type: 'object' }, 'Zdjęcia kina z autorem i licencją.'),
  },
  'Dane kina zebrane ręcznie; każde pole może być null lub puste.',
);

const cinema: SchemaObject = {
  allOf: [
    ref('CinemaSummary'),
    obj({
      latitude: nnum('Szerokość geograficzna.', 50.0614),
      longitude: nnum('Długość geograficzna.', 19.9366),
      website: nstr('Strona kina.', 'https://kino.example'),
      email: nstr('Kontakt do kina.', 'kontakt@kino.example'),
      duplicateOfSlug: nstr(
        'Jeśli kino jest duplikatem innego, slug kina kanonicznego.',
        null,
      ),
      details: ref('CinemaDetails'),
    }),
  ],
  description: 'Kino (szczegóły).',
};

const genre = obj(
  {
    id: int(undefined, 5),
    slug: str(undefined, 'thriller'),
    name: str(undefined, 'Thriller'),
    description: nstr(undefined, null),
  },
  'Gatunek.',
);

const person = (name: string) =>
  obj({ id: int(undefined, 1), name: str(undefined, name) });

const MOVIE_SLUG = 'milczenie-owiec-1991';
const MOVIE_DESCRIPTION =
  'Agentka FBI Clarice Starling prosi o pomoc uwięzionego psychiatrę Hannibala Lectera.';
const POSTER_URL = 'https://image.tmdb.org/t/p/w500/poster.jpg';

const movieSummary = obj(
  {
    id: int(undefined, 1287),
    slug: str(
      'Identyfikator w adresach: https://klaps.space/filmy/{slug}',
      MOVIE_SLUG,
    ),
    title: str('Tytuł polski.', 'Milczenie owiec'),
    titleOriginal: nstr(undefined, 'The Silence of the Lambs'),
    description: nstr('Opis filmu. Można go publikować.', MOVIE_DESCRIPTION),
    productionYear: int(undefined, 1991),
    duration: nint('Czas trwania w minutach.', 118),
    posterUrl: nstr(
      'Plakat z TMDB. Należy pobierać go z TMDB po tym adresie, zgodnie z warunkami TMDB.',
      POSTER_URL,
    ),
    videoUrl: nstr('Zwiastun.', null),
    genres: arr(ref('Genre')),
    updatedAt: updatedAt('filmu lub jego seansów'),
  },
  'Film (skrót).',
  ['updatedAt'],
);

const movie = obj(
  {
    id: int(undefined, 1287),
    slug: str(
      'Identyfikator w adresach: https://klaps.space/filmy/{slug}',
      MOVIE_SLUG,
    ),
    title: str(undefined, 'Milczenie owiec'),
    titleOriginal: nstr(undefined, 'The Silence of the Lambs'),
    description: nstr('Opis filmu. Można go publikować.', MOVIE_DESCRIPTION),
    productionYear: int(undefined, 1991),
    duration: nint('Czas trwania w minutach.', 118),
    language: nstr(undefined, 'angielski'),
    posterUrl: nstr('Plakat z TMDB (jak w MovieSummary).', POSTER_URL),
    backdropUrl: nstr(
      'Kadr z TMDB, zasady jak dla plakatu.',
      'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
    ),
    videoUrl: nstr('Zwiastun.', null),
    worldPremiereDate: date('Premiera światowa.', '1991-01-30'),
    polishPremiereDate: date('Premiera w Polsce.', null),
    genres: arr(ref('Genre')),
    directors: arr(
      obj({
        id: int(undefined, 311),
        slug: nstr(undefined, 'jonathan-demme'),
        name: str(undefined, 'Jonathan Demme'),
      }),
    ),
    actors: arr(person('Jodie Foster')),
    scriptwriters: arr(person('Ted Tally')),
    countries: arr(person('USA'), 'Kraje produkcji.'),
  },
  'Film (szczegóły).',
);

const paginationMeta = obj(
  {
    total: int('Liczba wszystkich wyników.', 2140),
    page: int(undefined, 1),
    limit: int(undefined, 100),
    totalPages: int(undefined, 22),
  },
  'Paginacja.',
);

const moviesPage = obj(
  { data: arr(ref('MovieSummary')), meta: ref('PaginationMeta') },
  'Strona katalogu filmów.',
);

const SPECIAL_TYPES = [
  'cycle',
  'anniversary',
  'rerelease',
  'festival',
  'meeting',
  'live_music',
  'club',
  'marathon',
];

const screening = obj(
  {
    id: int('Stały identyfikator seansu.', 908113),
    date: {
      ...str('Data, czas lokalny w Polsce.', '2026-12-18'),
      format: 'date',
    },
    time: str('Godzina "GG:MM", czas lokalny w Polsce.', '20:00'),
    dateTime: str(
      'Data i godzina jako "RRRR-MM-DDTGG:MM:SSZ". Uwaga: to polski czas lokalny opisany jako UTC. Nie należy przeliczać strefy: wartość to czas Europe/Warsaw.',
      '2026-12-18T20:00:00Z',
    ),
    type: str('Wersja seansu, np. "2D", "3D".', '2D'),
    ticketUrl: nstr(
      'Zakup biletu w kinie.',
      'https://kino.example/bilety/908113',
    ),
    isDubbing: bool(undefined, false),
    isSubtitled: bool(undefined, true),
    specialType: {
      type: 'string',
      enum: SPECIAL_TYPES,
      nullable: true,
      description: 'Rodzaj seansu specjalnego; null dla zwykłego.',
      example: 'anniversary',
    },
    specialLabel: nstr(
      'Etykieta kina, np. "Helios RePlay".',
      'Klasyka na rocznicę',
    ),
    editionNote: nstr(
      'Krótka notka, np. "30. rocznica", "4K".',
      '35. rocznica',
    ),
    seriesId: nint(undefined, null),
    seriesSlug: nstr('Cykl, do którego należy seans.', null),
    distributor: {
      // OpenAPI 3.0 ignores siblings of $ref, so the nullable ref is wrapped.
      allOf: [ref('ScreeningDistributor')],
      nullable: true,
      description:
        'Dystrybutor wydania (repremiery, cyklu); null, gdy nieznany.',
    },
    cinema: ref('CinemaSummary'),
  },
  'Seans.',
);

const screeningDistributor = obj(
  {
    slug: str(undefined, 'reset'),
    name: str('Nazwa dystrybutora.', 'RESET'),
    logoUrl: nstr('Białe logo na ciemne tło.', null),
    url: nstr(
      'Strona filmu u dystrybutora, a gdy jej brak, strona dystrybutora.',
      null,
    ),
    isPartner: bool(
      'Partner klaps.space; linki do niego należy oznaczać rel="sponsored".',
      false,
    ),
  },
  'Dystrybutor wydania.',
);

const screeningGroup = obj(
  {
    movie: ref('MovieSummary'),
    summary: obj({
      screeningsCount: int(undefined, 12),
      cinemasCount: int(undefined, 4),
      citiesCount: int(undefined, 3),
      cities: withMeta(arr(str()), 'Nazwy miast.', [
        'Kraków',
        'Warszawa',
        'Wrocław',
      ]),
    }),
    screenings: arr(ref('Screening')),
  },
  'Film z jego seansami w wybranym oknie dat.',
);

const error = obj(
  {
    statusCode: int(undefined, 401),
    message: {
      oneOf: [str(), arr(str())],
      description: 'Opis błędu (lista przy błędach walidacji).',
      example: 'Invalid API key',
    },
    error: str(undefined, 'Unauthorized'),
  },
  'Błąd.',
  ['error'],
);

export const PARTNER_OPENAPI_SCHEMAS: Record<string, SchemaObject> = {
  City: city,
  CinemaSummary: cinemaSummary,
  CinemaDetails: cinemaDetails,
  Cinema: cinema,
  Genre: genre,
  MovieSummary: movieSummary,
  Movie: movie,
  PaginationMeta: paginationMeta,
  MoviesPage: moviesPage,
  Screening: screening,
  ScreeningDistributor: screeningDistributor,
  ScreeningGroup: screeningGroup,
  Error: error,
};

export const partnerSchemaRef = ref;
