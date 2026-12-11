import type { ReferenceObject, SchemaObject } from '@nestjs/swagger';

/**
 * Response schemas of the partner API. The response types are TypeScript
 * type aliases, which @nestjs/swagger cannot introspect, so they are
 * described here. Filmweb-derived fields (ids, links, ratings) are not
 * documented: PartnerResponseInterceptor strips them from partner responses.
 */

type Schema = SchemaObject | ReferenceObject;

const str = (description?: string): SchemaObject => ({
  type: 'string',
  ...(description && { description }),
});
const nstr = (description?: string): SchemaObject => ({
  ...str(description),
  nullable: true,
});
const int = (description?: string): SchemaObject => ({
  type: 'integer',
  ...(description && { description }),
});
const nint = (description?: string): SchemaObject => ({
  ...int(description),
  nullable: true,
});
const bool = (description?: string): SchemaObject => ({
  type: 'boolean',
  ...(description && { description }),
});
const ref = (name: string): ReferenceObject => ({
  $ref: `#/components/schemas/${name}`,
});
const arr = (items: Schema, description?: string): SchemaObject => ({
  type: 'array',
  items,
  ...(description && { description }),
});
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
  ...str(`Ostatnia zmiana ${what} (ISO 8601, UTC).`),
  format: 'date-time',
});

const city = obj(
  {
    id: int(),
    slug: str('Identyfikator w adresach: https://klaps.space/miasta/{slug}'),
    name: str('Nazwa, np. "Kraków".'),
    nameDeclinated: str('Forma po "w", np. "Krakowie".'),
    population: nint(),
    description: nstr(),
    voivodeship: nstr('Województwo, np. "małopolskie".'),
    numberOfCinemas: int('Tylko w GET /cities.'),
    updatedAt: updatedAt('kin w mieście lub ich seansów'),
  },
  'Miasto.',
  ['numberOfCinemas', 'updatedAt'],
);

const cinemaSummary = obj(
  {
    id: int(),
    slug: str('Identyfikator w adresach: https://klaps.space/kina/{slug}'),
    name: str(),
    street: nstr('Ulica i numer.'),
    postalCode: nstr('Kod pocztowy, np. "31-123".'),
    description: nstr(),
    isOpenAir: bool('Kino plenerowe (sezonowe).'),
    latitude: {
      type: 'number',
      nullable: true,
      description: 'Tylko w GET /cinemas.',
    },
    longitude: {
      type: 'number',
      nullable: true,
      description: 'Tylko w GET /cinemas.',
    },
    updatedAt: updatedAt('kina lub jego seansów'),
    city: ref('City'),
  },
  'Kino (skrót).',
  ['latitude', 'longitude', 'updatedAt'],
);

const cinemaDetails = obj(
  {
    phone: nstr(),
    repertoireUrl: nstr('Repertuar na stronie kina.'),
    bookingUrl: nstr('Rezerwacja biletów.'),
    facebookUrl: nstr(),
    instagramUrl: nstr(),
    operator: {
      ...obj({ name: str(), url: nstr() }, 'Operator lub sieć kina.'),
      nullable: true,
    },
    screens: nint('Liczba sal.'),
    rooms: arr({ type: 'object' }, 'Sale (nazwa, liczba miejsc...).'),
    accessibility: {
      type: 'object',
      nullable: true,
      description: 'Informacje o dostępności.',
    },
    logoUrl: nstr(),
    photos: arr({ type: 'object' }, 'Zdjęcia kina z autorem i licencją.'),
  },
  'Dane kina zebrane ręcznie; każde pole może być null lub puste.',
);

const cinema: SchemaObject = {
  allOf: [
    ref('CinemaSummary'),
    obj({
      latitude: { type: 'number', nullable: true },
      longitude: { type: 'number', nullable: true },
      website: nstr('Strona kina.'),
      email: nstr('Kontakt do kina.'),
      duplicateOfSlug: nstr(
        'Jeśli kino jest duplikatem innego, slug kina kanonicznego.',
      ),
      details: ref('CinemaDetails'),
    }),
  ],
  description: 'Kino (szczegóły).',
};

const genre = obj(
  {
    id: int(),
    slug: str(),
    name: str('Np. "Dramat".'),
    description: nstr(),
  },
  'Gatunek.',
);

const person = obj({ id: int(), name: str() });

const movieSummary = obj(
  {
    id: int(),
    slug: str('Identyfikator w adresach: https://klaps.space/filmy/{slug}'),
    title: str('Tytuł polski.'),
    titleOriginal: nstr(),
    description: nstr('Opis filmu. Można go publikować.'),
    productionYear: int(),
    duration: nint('Czas trwania w minutach.'),
    posterUrl: nstr(
      'Plakat z TMDB. Pobierajcie go z TMDB po tym adresie, zgodnie z warunkami TMDB.',
    ),
    videoUrl: nstr('Zwiastun.'),
    genres: arr(ref('Genre')),
    updatedAt: updatedAt('filmu lub jego seansów'),
  },
  'Film (skrót).',
  ['updatedAt'],
);

const movie = obj(
  {
    id: int(),
    slug: str('Identyfikator w adresach: https://klaps.space/filmy/{slug}'),
    title: str(),
    titleOriginal: nstr(),
    description: nstr('Opis filmu. Można go publikować.'),
    productionYear: int(),
    duration: nint('Czas trwania w minutach.'),
    language: nstr(),
    posterUrl: nstr('Plakat z TMDB (jak w MovieSummary).'),
    backdropUrl: nstr('Kadr z TMDB, zasady jak dla plakatu.'),
    videoUrl: nstr('Zwiastun.'),
    worldPremiereDate: { ...nstr(), format: 'date' },
    polishPremiereDate: { ...nstr(), format: 'date' },
    genres: arr(ref('Genre')),
    directors: arr(obj({ id: int(), slug: nstr(), name: str() })),
    actors: arr(person),
    scriptwriters: arr(person),
    countries: arr(person, 'Kraje produkcji.'),
  },
  'Film (szczegóły).',
);

const paginationMeta = obj(
  {
    total: int('Liczba wszystkich wyników.'),
    page: int(),
    limit: int(),
    totalPages: int(),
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
    id: int('Stały identyfikator seansu.'),
    date: { ...str('Data, czas lokalny w Polsce.'), format: 'date' },
    time: str('Godzina "GG:MM", czas lokalny w Polsce.'),
    dateTime: str(
      'Data i godzina jako "RRRR-MM-DDTGG:MM:SSZ". Uwaga: to polski czas lokalny opisany jako UTC. Nie przeliczajcie strefy, traktujcie wartość jako czas Europe/Warsaw.',
    ),
    type: str('Wersja seansu, np. "2D", "3D".'),
    ticketUrl: nstr('Zakup biletu w kinie.'),
    isDubbing: bool(),
    isSubtitled: bool(),
    specialType: {
      type: 'string',
      enum: SPECIAL_TYPES,
      nullable: true,
      description: 'Rodzaj seansu specjalnego; null dla zwykłego.',
    },
    specialLabel: nstr('Etykieta kina, np. "Helios RePlay".'),
    editionNote: nstr('Krótka notka, np. "30. rocznica", "4K".'),
    seriesId: nint(),
    seriesSlug: nstr('Cykl, do którego należy seans.'),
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
    slug: str(),
    name: str('Nazwa, np. "RESET".'),
    logoUrl: nstr('Białe logo na ciemne tło.'),
    url: nstr(
      'Strona filmu u dystrybutora, a gdy jej brak, strona dystrybutora.',
    ),
    isPartner: bool(
      'Partner klaps.space; linki do niego oznaczamy rel="sponsored".',
    ),
  },
  'Dystrybutor wydania.',
);

const screeningGroup = obj(
  {
    movie: ref('MovieSummary'),
    summary: obj({
      screeningsCount: int(),
      cinemasCount: int(),
      citiesCount: int(),
      cities: arr(str(), 'Nazwy miast.'),
    }),
    screenings: arr(ref('Screening')),
  },
  'Film z jego seansami w wybranym oknie dat.',
);

const error = obj(
  {
    statusCode: int(),
    message: {
      oneOf: [str(), arr(str())],
      description: 'Opis błędu (lista przy błędach walidacji).',
    },
    error: str(),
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
