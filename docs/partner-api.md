# API klaps.space dla partnerów

Dostęp tylko do odczytu do repertuaru klaps.space: seansów, filmów, kin i miast
z całej Polski. Dane odświeżamy kilka razy dziennie, więc pobieranie co kilka
godzin (np. co 6 h) w zupełności wystarcza.

## Uwierzytelnianie

Każde zapytanie musi mieć nagłówek z kluczem, który dostaliście od nas mailem:

```
x-api-key: kps_...
```

Adres bazowy: `https://api.klaps.space/api/v2`

```bash
curl -H "x-api-key: $KLAPS_API_KEY" \
  "https://api.klaps.space/api/v2/screenings?dateFrom=2026-12-08&dateTo=2027-01-07"
```

Klucz jest tylko do odczytu i działa wyłącznie na endpointach opisanych niżej.
Na każdym innym adresie, a także przy złym lub brakującym kluczu, API zwraca
`401 Unauthorized`. Klucz trzymajcie po stronie serwera (nie w kodzie
przeglądarki ani aplikacji mobilnej). Jeśli wycieknie, napiszcie do nas:
unieważnimy go i wydamy nowy.

## Limity zapytań

Limity liczymy na klucz, łącznie dla wszystkich endpointów:

| Okno     | Limit |
| -------- | ----- |
| 10 sekund | 30   |
| 1 minuta | 100   |
| 1 godzina | 1000 |

Każda odpowiedź ma nagłówki `X-RateLimit-Limit-<okno>`,
`X-RateLimit-Remaining-<okno>` i `X-RateLimit-Reset-<okno>` (okno: `short`,
`long`, `partner`). Po przekroczeniu limitu API zwraca `429 Too Many Requests`
z nagłówkiem `Retry-After-<okno>` (sekundy do odblokowania). Pełna
synchronizacja (seanse + kina + miasta) to 3 zapytania; jeśli dociągacie
szczegóły filmów, róbcie to sekwencyjnie, najwyżej ok. 1 zapytanie na sekundę.

## Endpointy

### `GET /screenings`: seanse

Zwraca seanse pogrupowane po filmach: tablicę obiektów
`{ movie, summary, screenings }`.

Okno dat:

- bez parametrów: od dziś (czas polski) przez 30 kolejnych dni,
- `dateFrom=RRRR-MM-DD`: od tej daty przez 30 dni,
- `dateFrom` i `dateTo` (`RRRR-MM-DD`, obie włącznie): dowolny zakres. Nie
  prosimy o więcej niż ok. 60 dni naraz; repertuar dalej w przód i tak jest
  zwykle pusty.

Parametry (wszystkie opcjonalne):

| Parametr      | Opis |
| ------------- | ---- |
| `dateFrom`, `dateTo` | okno dat, jak wyżej |
| `citySlug` / `cityId` | tylko jedno miasto (slug z `GET /cities`) |
| `voivodeship` | tylko jedno województwo, np. `mazowieckie` |
| `cinemaSlug` / `cinemaId` | tylko jedno kino |
| `movieId`     | tylko jeden film; wtedy odpowiedź to płaska lista seansów, bez grupowania |
| `genreSlug` / `genreId`, `directorId` | filtr po gatunku lub reżyserze |
| `classic=true` | tylko klasyka (film co najmniej 25 lat starszy od seansu) |
| `special=true` | tylko seanse specjalne (cykle, rocznice, festiwale...) |
| `specialType` | jeden rodzaj seansu specjalnego: `cycle`, `anniversary`, `rerelease`, `festival`, `meeting`, `live_music`, `club`, `marathon` |
| `openAir=true` | tylko kina plenerowe |
| `limit`       | maksymalna liczba **filmów** w odpowiedzi |

Tu nie ma paginacji: jedno zapytanie bez filtrów zwraca cały repertuar z
podanego okna dla całej Polski.

Pola:

- `movie`: skrót filmu, pola jak w `GET /movies` (niżej).
- `summary`: `screeningsCount`, `cinemasCount`, `citiesCount`, `cities`
  (nazwy miast).
- `screenings[]`:
  - `id`: stały identyfikator seansu,
  - `date` (`RRRR-MM-DD`), `time` (`GG:MM`): **czas lokalny w Polsce**,
  - `dateTime`: ta sama chwila jako `RRRR-MM-DDTGG:MM:SSZ`. Uwaga: to
    **polski czas lokalny opisany jako UTC**; nie przeliczajcie strefy, tylko
    potraktujcie wartość jako czas w `Europe/Warsaw`,
  - `type`: wersja seansu (np. `2D`, `3D`),
  - `isDubbing`, `isSubtitled`,
  - `ticketUrl`: link do zakupu biletu w kinie lub `null`,
  - `specialType`, `specialLabel` (etykieta kina, np. „Helios RePlay”),
    `editionNote` (krótka notka, np. „30. rocznica”), `seriesSlug`: tylko dla
    seansów specjalnych, inaczej `null`,
  - `cinema`: skrót kina z miastem, pola jak w `GET /cinemas`.

### `GET /movies`: filmy

Katalog filmów. Bez `limit` zwraca **cały** katalog (także filmy, które nie
mają teraz seansów), więc używajcie paginacji:

| Parametr | Opis |
| -------- | ---- |
| `page`   | numer strony, od 1 |
| `limit`  | liczba filmów na stronę (zalecane 100) |
| `search` | wyszukiwanie po tytule |
| `genreSlug` / `genreId`, `directorId` | filtry |

Odpowiedź: `{ data: [...], meta: { total, page, limit, totalPages } }`.

Pola filmu: `id`, `slug`, `title`, `titleOriginal`, `description`,
`productionYear`, `duration` (minuty), `posterUrl`, `videoUrl` (zwiastun),
`genres[]` (`id`, `slug`, `name`), `updatedAt` (ostatnia zmiana filmu lub jego
seansów, ISO 8601 UTC).

Najczęściej `GET /movies` nie jest potrzebne: `GET /screenings` zawiera już
skrót każdego filmu, który ma seanse.

### `GET /movies/:slug`: szczegóły filmu

Pełne dane jednego filmu: pola jak wyżej oraz `language`,
`worldPremiereDate`, `polishPremiereDate`, `backdropUrl`, `directors[]`,
`actors[]`, `scriptwriters[]`, `countries[]`. `404`, gdy filmu nie ma.

### `GET /cinemas`: kina

Lista kin. Parametry: `citySlug` / `cityId`, `openAir=true`, `limit`.

Pola: `id`, `slug`, `name`, `street`, `postalCode`, `description`,
`isOpenAir`, `latitude`, `longitude`, `updatedAt`, `city` (pola jak w
`GET /cities`).

### `GET /cinemas/:slug`: szczegóły kina

Pola jak wyżej oraz `website`, `email` i `details` (telefon, link do
repertuaru i rezerwacji, profile społecznościowe, operator, sale,
dostępność, logo, zdjęcia). `404`, gdy kina nie ma.

### `GET /cities`: miasta

Lista miast: `id`, `slug`, `name`, `nameDeclinated` (forma „w Krakowie”),
`voivodeship`, `population`, `description`, `numberOfCinemas`, `updatedAt`.

## Zalecana synchronizacja (co 6 h)

1. `GET /cities` i `GET /cinemas`: słowniki miast i kin.
2. `GET /screenings?dateFrom=<dziś>&dateTo=<dziś + 30 dni>`: cały repertuar.
3. Opcjonalnie `GET /movies/:slug` dla nowych filmów, których szczegóły są
   wam potrzebne, sekwencyjnie.

Seanse identyfikujcie po `screenings[].id`, filmy i kina po `slug` (lub
`id`). Seans, który zniknął z odpowiedzi, został odwołany lub usunięty z
repertuaru kina.

## Warunki korzystania

Dostęp jest bezpłatny pod warunkiem, że:

1. **Oznaczacie klaps.space jako źródło** przy danych z API (np. „Źródło:
   klaps.space”), w miejscu widocznym dla użytkownika.
2. **Linkujecie do klaps.space** przy każdym seansie lub filmie:
   - strona filmu: `https://klaps.space/filmy/<movie.slug>`
   - konkretny seans (kotwica na stronie filmu):
     `https://klaps.space/filmy/<movie.slug>#seans-<cinema.slug>-<RRRR-MM-DD>-<GG>-<MM>`,
     gdzie data i godzina to `date` i `time` seansu, np.
     `https://klaps.space/filmy/milczenie-owiec-1991#seans-kino-pod-baranami-2026-12-12-18-30`
   - kino: `https://klaps.space/kina/<cinema.slug>`, miasto:
     `https://klaps.space/miasta/<city.slug>`
3. **Opisy filmów** (`description`) możecie publikować.
4. **Plakaty i tła** (`posterUrl`, `backdropUrl`) pochodzą z TMDB, nie od
   nas. Pobierajcie je z TMDB po adresie z `posterUrl` i stosujcie się do
   warunków TMDB
   (https://www.themoviedb.org/api-terms-of-use), w tym do wymogu atrybucji.
5. Nie odsprzedajecie danych ani nie udostępniacie klucza innym podmiotom.

Pytania i zgłoszenia: kontakt@klaps.space.
