import { Test } from '@nestjs/testing';
import {
  inIndependentCinema,
  ScreeningsRepository,
} from './screenings.repository';
import { DRIZZLE } from '../database/constants';
import { isChainCinema } from '../cinemas/cinema-chains';

jest.mock('../lib/chunked-upsert', () => ({
  sortAndChunk: jest.fn((items) => [items]),
}));
jest.mock('../lib/with-deadlock-retry', () => ({
  withDeadlockRetry: jest.fn((fn) => fn()),
}));

const createChain = (resolvedValue: any[] = []) => {
  const chain: any = {};
  [
    'from',
    'where',
    'innerJoin',
    'leftJoin',
    'groupBy',
    'having',
    'limit',
    'orderBy',
  ].forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  chain.then = (resolve: any) => resolve(resolvedValue);
  return chain;
};

let selectDistinctChain = createChain();
let selectChain = createChain();
const mockSelectDistinct = jest.fn().mockReturnValue(selectDistinctChain);

const mockOnDuplicateKeyUpdate = jest.fn().mockReturnValue({
  returning: jest.fn().mockResolvedValue([{ id: 1 }]),
});
const mockValues = jest
  .fn()
  .mockReturnValue({ onConflictDoUpdate: mockOnDuplicateKeyUpdate });
const mockInsert = jest.fn().mockReturnValue({ values: mockValues });

const mockSelect = jest.fn().mockReturnValue(selectChain);

/** Whether `target` appears anywhere inside a drizzle SQL condition tree. */
const containsChunk = (node: unknown, target: unknown): boolean => {
  if (node === target) return true;
  if (Array.isArray(node)) return node.some((n) => containsChunk(n, target));
  if (node && typeof node === 'object' && 'queryChunks' in node) {
    return containsChunk(
      (node as { queryChunks: unknown[] }).queryChunks,
      target,
    );
  }
  return false;
};

const mockDb = {
  query: {
    movies: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    screenings: {
      findFirst: jest.fn(),
    },
    cinemas: {
      findFirst: jest.fn(),
    },
    cities: {
      findFirst: jest.fn(),
    },
    genres: {
      findFirst: jest.fn(),
    },
    directors: {
      findFirst: jest.fn(),
    },
    series: {
      findFirst: jest.fn(),
    },
    series_aliases: {
      findFirst: jest.fn(),
    },
    movie_releases: {
      findFirst: jest.fn(),
    },
  },
  selectDistinct: mockSelectDistinct,
  select: mockSelect,
  insert: mockInsert,
  update: jest.fn().mockReturnValue({
    set: jest.fn().mockReturnValue({ where: jest.fn().mockResolvedValue([]) }),
  }),
};

describe('ScreeningsRepository', () => {
  let repo: ScreeningsRepository;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [ScreeningsRepository, { provide: DRIZZLE, useValue: mockDb }],
    }).compile();

    repo = module.get(ScreeningsRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
    selectDistinctChain = createChain();
    selectChain = createChain();
    mockSelectDistinct.mockReturnValue(selectDistinctChain);
    mockSelect.mockReturnValue(selectChain);
  });

  describe('findFilteredMovieIds', () => {
    const baseParams = {
      startDay: new Date('2025-01-01'),
      endDay: new Date('2025-01-31'),
    };

    it('should return movie ids from selectDistinct', async () => {
      selectDistinctChain = createChain([{ movieId: 10 }, { movieId: 20 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds(baseParams);

      expect(result).toEqual([10, 20]);
      expect(mockSelectDistinct).toHaveBeenCalled();
      expect(selectDistinctChain.from).toHaveBeenCalled();
      expect(selectDistinctChain.innerJoin).toHaveBeenCalled();
      expect(selectDistinctChain.leftJoin).toHaveBeenCalled();
    });

    it('should return empty array when no screenings match', async () => {
      const result = await repo.findFilteredMovieIds(baseParams);

      expect(result).toEqual([]);
    });

    it('should resolve cinema location when cinemaSlug provided', async () => {
      mockDb.query.cinemas.findFirst.mockResolvedValueOnce({
        sourceId: 'cinema-1',
      });
      selectDistinctChain = createChain([{ movieId: 5 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        cinemaSlug: 'kino-atlantic',
      });

      expect(result).toEqual([5]);
      expect(mockDb.query.cinemas.findFirst).toHaveBeenCalledWith({
        where: expect.anything(),
        columns: { sourceId: true },
      });
    });

    it('should resolve city location when citySlug provided', async () => {
      mockDb.query.cities.findFirst.mockResolvedValueOnce({
        sourceId: 'city-1',
      });
      selectDistinctChain = createChain([{ movieId: 7 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        citySlug: 'warszawa',
      });

      expect(result).toEqual([7]);
      expect(mockDb.query.cities.findFirst).toHaveBeenCalledWith({
        where: expect.anything(),
        columns: { sourceId: true },
      });
    });

    it('should resolve city location when cityId provided', async () => {
      mockDb.query.cities.findFirst.mockResolvedValueOnce({
        sourceId: 'city-2',
      });
      selectDistinctChain = createChain([{ movieId: 8 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        cityId: 3,
      });

      expect(result).toEqual([8]);
      expect(mockDb.query.cities.findFirst).toHaveBeenCalled();
    });

    it('should resolve voivodeship location when voivodeship provided', async () => {
      selectDistinctChain = createChain([{ movieId: 9 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        voivodeship: 'mazowieckie',
      });

      expect(result).toEqual([9]);
      // Cinema subquery by voivodeship: select → innerJoin(cities) → where
      expect(mockSelect).toHaveBeenCalled();
      expect(selectChain.innerJoin).toHaveBeenCalled();
      expect(selectChain.where).toHaveBeenCalled();
    });

    it('should prefer city over voivodeship when both provided', async () => {
      mockDb.query.cities.findFirst.mockResolvedValueOnce({
        sourceId: 'city-3',
      });
      selectDistinctChain = createChain([{ movieId: 11 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        cityId: 3,
        voivodeship: 'mazowieckie',
      });

      expect(result).toEqual([11]);
      expect(mockDb.query.cities.findFirst).toHaveBeenCalled();
      // City condition wins - the voivodeship subquery (with innerJoin) is never built
      expect(selectChain.innerJoin).not.toHaveBeenCalled();
    });

    it('should return undefined location when cinema not found', async () => {
      mockDb.query.cinemas.findFirst.mockResolvedValueOnce(undefined);
      selectDistinctChain = createChain([{ movieId: 1 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        cinemaSlug: 'nonexistent',
      });

      expect(result).toEqual([1]);
    });

    it('should return undefined location when city not found', async () => {
      mockDb.query.cities.findFirst.mockResolvedValueOnce(undefined);
      selectDistinctChain = createChain([{ movieId: 2 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        citySlug: 'nonexistent',
      });

      expect(result).toEqual([2]);
    });

    it('should resolve genre condition when genreId provided', async () => {
      selectDistinctChain = createChain([{ movieId: 15 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        genreId: 4,
      });

      expect(result).toEqual([15]);
    });

    it('should resolve genre condition when genreSlug provided', async () => {
      mockDb.query.genres.findFirst.mockResolvedValueOnce({ id: 7 });
      selectDistinctChain = createChain([{ movieId: 22 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        genreSlug: 'dramat',
      });

      expect(result).toEqual([22]);
      expect(mockDb.query.genres.findFirst).toHaveBeenCalledWith({
        where: expect.anything(),
        columns: { id: true },
      });
    });

    it('should return undefined genre condition when genre not found', async () => {
      mockDb.query.genres.findFirst.mockResolvedValueOnce(undefined);
      selectDistinctChain = createChain([{ movieId: 3 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        genreSlug: 'nonexistent',
      });

      expect(result).toEqual([3]);
    });

    it('should resolve director condition when directorId provided', async () => {
      selectDistinctChain = createChain([{ movieId: 30 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        directorId: 12,
      });

      expect(result).toEqual([30]);
      // Director subquery is built via the plain select() builder.
      expect(mockSelect).toHaveBeenCalled();
    });

    it('should build a movies subquery when search provided', async () => {
      selectDistinctChain = createChain([{ movieId: 42 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findFilteredMovieIds({
        ...baseParams,
        search: 'fight',
      });

      expect(result).toEqual([42]);
      // Search filter matches title OR titleOriginal via a movies subquery:
      // select → from → where.
      expect(mockSelect).toHaveBeenCalled();
      expect(selectChain.from).toHaveBeenCalled();
      expect(selectChain.where).toHaveBeenCalled();
    });
  });

  describe('findMoviesWithScreenings', () => {
    it('should call query.movies.findMany with movieIds and date range', async () => {
      const movies = [
        { id: 10, title: 'Film A', screenings: [] },
        { id: 20, title: 'Film B', screenings: [] },
      ];
      mockDb.query.movies.findMany.mockResolvedValue(movies);

      const result = await repo.findMoviesWithScreenings(
        [10, 20],
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );

      expect(result).toEqual(movies);
      expect(mockDb.query.movies.findMany).toHaveBeenCalledWith({
        where: expect.anything(),
        columns: expect.objectContaining({ id: true, title: true }),
        with: expect.objectContaining({
          movies_genres: expect.objectContaining({
            with: { genre: expect.anything() },
          }),
          screenings: expect.objectContaining({
            with: {
              cinema: expect.objectContaining({
                with: { city: expect.anything() },
              }),
              series: { columns: { slug: true } },
              release: {
                columns: { url: true },
                with: {
                  distributor: {
                    columns: expect.objectContaining({ slug: true }),
                  },
                },
              },
            },
            where: expect.anything(),
          }),
        }),
      });
    });

    it('should select only the columns the mappers read', async () => {
      mockDb.query.movies.findMany.mockResolvedValue([]);

      await repo.findMoviesWithScreenings(
        [10],
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );

      const [{ columns, with: rel }] = mockDb.query.movies.findMany.mock
        .calls[0] as [
        {
          columns: Record<string, boolean>;
          with: {
            screenings: {
              with: {
                cinema: {
                  columns: Record<string, boolean>;
                  with: { city: { columns: Record<string, boolean> } };
                };
              };
            };
          };
        },
      ];
      const cinema = rel.screenings.with.cinema;
      // Long texts nested per screening made the listing take seconds.
      expect(cinema.with.city.columns).not.toHaveProperty('guide');
      expect(cinema.with.city.columns).not.toHaveProperty('description');
      expect(cinema.columns).not.toHaveProperty('description');
      expect(cinema.columns).not.toHaveProperty('photos');
      expect(cinema.columns).not.toHaveProperty('rooms');
      expect(columns).not.toHaveProperty('posterBlurDataUrl');
    });

    it('should resolve location filter when provided with cinemaSlug', async () => {
      mockDb.query.cinemas.findFirst.mockResolvedValueOnce({
        sourceId: 'c-1',
      });
      mockDb.query.movies.findMany.mockResolvedValue([]);

      await repo.findMoviesWithScreenings(
        [10],
        new Date('2025-01-01'),
        new Date('2025-01-31'),
        { cinemaSlug: 'kino-test' },
      );

      expect(mockDb.query.cinemas.findFirst).toHaveBeenCalled();
      expect(mockDb.query.movies.findMany).toHaveBeenCalled();
    });

    it('should not resolve location when no filter provided', async () => {
      mockDb.query.movies.findMany.mockResolvedValue([]);

      await repo.findMoviesWithScreenings(
        [10],
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );

      expect(mockDb.query.cinemas.findFirst).not.toHaveBeenCalled();
      expect(mockDb.query.cities.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('findRetroMovieIds', () => {
    it('should return movie ids from query with year threshold', async () => {
      mockDb.query.movies.findMany.mockResolvedValue([
        { id: 100 },
        { id: 200 },
      ]);

      const result = await repo.findRetroMovieIds(2000);

      expect(result).toEqual([100, 200]);
      expect(mockDb.query.movies.findMany).toHaveBeenCalledWith({
        where: expect.anything(),
        columns: { id: true },
      });
    });

    it('should return empty array when no retro movies found', async () => {
      mockDb.query.movies.findMany.mockResolvedValue([]);

      const result = await repo.findRetroMovieIds(1950);

      expect(result).toEqual([]);
    });
  });

  describe('findCandidateRetroMovieIds', () => {
    it('should return distinct movieIds with date range and retroMovieIds filter', async () => {
      selectDistinctChain = createChain([{ movieId: 100 }, { movieId: 300 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findCandidateRetroMovieIds(
        new Date('2025-01-01'),
        new Date('2025-01-31'),
        [100, 200, 300],
      );

      expect(result).toEqual([100, 300]);
      expect(mockSelectDistinct).toHaveBeenCalled();
    });

    it('should return empty array when no candidates found', async () => {
      const result = await repo.findCandidateRetroMovieIds(
        new Date('2025-01-01'),
        new Date('2025-01-31'),
        [100],
      );

      expect(result).toEqual([]);
    });
  });

  describe('findMovieWithScreeningsById', () => {
    it('should call query.movies.findFirst with movieId and date range', async () => {
      const movie = {
        id: 42,
        title: 'Blade Runner',
        screenings: [{ id: 1 }],
      };
      mockDb.query.movies.findFirst.mockResolvedValue(movie);

      const result = await repo.findMovieWithScreeningsById(
        42,
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );

      expect(result).toEqual(movie);
      expect(mockDb.query.movies.findFirst).toHaveBeenCalledWith({
        where: expect.anything(),
        with: {
          movies_genres: { with: { genre: true } },
          movies_directors: { with: { director: true } },
          screenings: {
            where: expect.anything(),
            with: {
              cinema: { with: { city: true } },
              release: expect.objectContaining({ columns: { url: true } }),
            },
          },
        },
      });
    });

    it('should return undefined when movie not found', async () => {
      mockDb.query.movies.findFirst.mockResolvedValue(undefined);

      const result = await repo.findMovieWithScreeningsById(
        999,
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );

      expect(result).toBeUndefined();
    });
  });

  describe('findLastUpdatedAt', () => {
    it('should return newest updatedAt without a location filter', async () => {
      const updatedAt = new Date('2026-06-07T10:00:00.000Z');
      selectChain = createChain([{ updatedAt }]);
      mockSelect.mockReturnValue(selectChain);

      const result = await repo.findLastUpdatedAt();

      expect(result).toEqual(updatedAt);
      expect(mockSelect).toHaveBeenCalled();
    });

    it('should return null when no screening matches', async () => {
      selectChain = createChain([{ updatedAt: null }]);
      mockSelect.mockReturnValue(selectChain);

      const result = await repo.findLastUpdatedAt({ citySlug: 'nowhere' });

      expect(result).toBeNull();
    });

    it('should filter by directorId when provided', async () => {
      const updatedAt = new Date('2026-06-07T10:00:00.000Z');
      selectChain = createChain([{ updatedAt }]);
      mockSelect.mockReturnValue(selectChain);

      const result = await repo.findLastUpdatedAt({ directorId: 12 });

      expect(result).toEqual(updatedAt);
      expect(mockSelect).toHaveBeenCalled();
    });
  });

  describe('findRecentMovieStats', () => {
    const window = {
      since: new Date('2026-06-25T00:00:00.000Z'),
      until: new Date('2026-09-23T00:00:00.000Z'),
      limit: 12,
    };

    it('should return grouped rows, newest first, capped at the limit', async () => {
      const rows = [
        {
          movieId: 7,
          lastScreeningDate: new Date('2026-09-20T19:00:00.000Z'),
          screeningsCount: 3,
        },
      ];
      mockDb.query.cinemas.findFirst.mockResolvedValue({ sourceId: 55 });
      selectChain = createChain(rows);
      mockSelect.mockReturnValue(selectChain);

      const result = await repo.findRecentMovieStats({
        ...window,
        cinemaSlug: 'kino-muzeum',
      });

      expect(result).toEqual(rows);
      expect(selectChain.groupBy).toHaveBeenCalled();
      expect(selectChain.orderBy).toHaveBeenCalled();
      expect(selectChain.limit).toHaveBeenCalledWith(12);
    });

    it('should return nothing when the requested scope does not exist', async () => {
      // An unresolved scope must not widen to nationwide results.
      mockDb.query.cinemas.findFirst.mockResolvedValue(undefined);

      const result = await repo.findRecentMovieStats({
        ...window,
        cinemaSlug: 'no-such-cinema',
      });

      expect(result).toEqual([]);
      expect(mockSelect).not.toHaveBeenCalled();
    });

    it('should query nationwide when no scope is given', async () => {
      selectChain = createChain([]);
      mockSelect.mockReturnValue(selectChain);

      await repo.findRecentMovieStats(window);

      expect(mockSelect).toHaveBeenCalled();
      expect(mockDb.query.cinemas.findFirst).not.toHaveBeenCalled();
      expect(mockDb.query.cities.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('findRecentVenueStats', () => {
    it('should group per cinema, independents first, capped at the limit', async () => {
      const rows = [
        {
          cinemaSlug: 'kino-muzeum',
          cinemaName: 'Kino Muzeum',
          cityName: 'Toruń',
          citySlug: 'torun',
          lastScreeningDate: new Date('2026-09-20T19:00:00.000Z'),
          screeningsCount: 3,
        },
      ];
      selectChain = createChain(rows);
      mockSelect.mockReturnValue(selectChain);

      const result = await repo.findRecentVenueStats({
        movieId: 7,
        since: new Date('2026-06-25T00:00:00.000Z'),
        until: new Date('2026-09-23T00:00:00.000Z'),
        limit: 12,
      });

      expect(result).toEqual(rows);
      // showtimes, cinemas and cities.
      expect(selectChain.innerJoin).toHaveBeenCalledTimes(3);
      expect(selectChain.groupBy).toHaveBeenCalled();
      expect(selectChain.limit).toHaveBeenCalledWith(12);
    });

    it('should sort chain venues after independents so the limit cannot drop every independent', async () => {
      selectChain = createChain([]);
      mockSelect.mockReturnValue(selectChain);

      await repo.findRecentVenueStats({
        movieId: 7,
        since: new Date('2026-09-14T00:00:00.000Z'),
        until: new Date('2026-12-13T00:00:00.000Z'),
        limit: 12,
      });

      const [chainFirst, ...rest] = selectChain.orderBy.mock.calls[0];
      expect(chainFirst).toBe(isChainCinema);
      // Then newest last screening, then the cinema id as a tie-break.
      expect(rest).toHaveLength(2);
    });
  });

  describe('findMovieSummariesByIds', () => {
    it('should skip the query for an empty id list', async () => {
      const result = await repo.findMovieSummariesByIds([]);

      expect(result).toEqual([]);
      expect(mockDb.query.movies.findMany).not.toHaveBeenCalled();
    });

    it('should load movies with their genres', async () => {
      const movies = [{ id: 7, movies_genres: [] }];
      mockDb.query.movies.findMany.mockResolvedValue(movies);

      const result = await repo.findMovieSummariesByIds([7]);

      expect(result).toEqual(movies);
      expect(mockDb.query.movies.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          with: { movies_genres: { with: { genre: true } } },
        }),
      );
    });
  });

  describe('findMovieIdsWithScreeningsBetween', () => {
    it('should skip the query for an empty id list', async () => {
      const result = await repo.findMovieIdsWithScreeningsBetween(
        [],
        new Date(),
        new Date(),
      );

      expect(result).toEqual(new Set());
      expect(mockSelectDistinct).not.toHaveBeenCalled();
    });

    it('should return the ids that have a screening in the window', async () => {
      selectDistinctChain = createChain([{ movieId: 7 }, { movieId: 9 }]);
      mockSelectDistinct.mockReturnValue(selectDistinctChain);

      const result = await repo.findMovieIdsWithScreeningsBetween(
        [7, 8, 9],
        new Date('2026-09-23'),
        new Date('2026-10-23'),
      );

      expect(result).toEqual(new Set([7, 9]));
    });
  });

  describe('insert', () => {
    const dto = {
      url: 'https://kino.pl/tickets/99',
      movieId: 42,
      showtimeId: 99,
      cinemaId: 5,
      type: '2D',
      date: '2025-01-20',
      isDubbing: false,
      isSubtitled: true,
    };

    it('should insert screening and return fetched result', async () => {
      const screening = {
        id: 1,
        ...dto,
        date: new Date(dto.date),
        createdAt: new Date(),
      };
      mockDb.query.screenings.findFirst.mockResolvedValue(screening);

      const result = await repo.insert(dto);

      expect(result).toEqual(screening);
      expect(mockInsert).toHaveBeenCalled();
      expect(mockValues).toHaveBeenCalledWith({
        ...dto,
        date: new Date(dto.date),
      });
      expect(mockOnDuplicateKeyUpdate).toHaveBeenCalledWith({
        target: expect.anything(),
        set: {
          url: dto.url,
          movieId: dto.movieId,
          showtimeId: dto.showtimeId,
          cinemaId: dto.cinemaId,
          type: dto.type,
          date: new Date(dto.date),
          isDubbing: dto.isDubbing,
          isSubtitled: dto.isSubtitled,
        },
      });
      expect(mockDb.query.screenings.findFirst).toHaveBeenCalledWith({
        where: expect.anything(),
      });
    });

    it('stores the special fields and the series found by alias', async () => {
      mockDb.query.series_aliases.findFirst.mockResolvedValue({
        alias: 'helios-replay',
        seriesId: 7,
      });
      mockDb.query.screenings.findFirst.mockResolvedValue({ id: 1 });

      await repo.insert({
        ...dto,
        specialType: 'cycle',
        specialLabel: 'Helios RePlay',
        editionNote: '30. rocznica',
        series: { name: 'Helios RePlay', type: 'cycle', organizer: 'Helios' },
      });

      const special = {
        specialType: 'cycle',
        specialLabel: 'Helios RePlay',
        editionNote: '30. rocznica',
        seriesId: 7,
      };
      expect(mockValues).toHaveBeenCalledWith(expect.objectContaining(special));
      expect(mockOnDuplicateKeyUpdate).toHaveBeenCalledWith({
        target: expect.anything(),
        set: expect.objectContaining(special),
      });
      // The alias already exists: no new series.
      expect(mockInsert).toHaveBeenCalledTimes(1);
    });

    it('never writes the hand-set release, so a scraper run keeps it', async () => {
      mockDb.query.screenings.findFirst.mockResolvedValue({ id: 1 });

      await repo.insert(dto);

      const [{ set }] = mockOnDuplicateKeyUpdate.mock.calls[0] as [
        { set: Record<string, unknown> },
      ];
      expect(set).not.toHaveProperty('releaseId');
    });
  });

  describe('update releaseId', () => {
    const setMock = () =>
      (mockDb.update.mock.results[0].value as { set: jest.Mock }).set;

    it('attaches a release of the same film', async () => {
      mockDb.query.movie_releases.findFirst.mockResolvedValue({ movieId: 42 });
      mockDb.query.screenings.findFirst.mockResolvedValue({
        id: 1,
        movieId: 42,
      });

      await repo.update(1, { releaseId: 3 });

      expect(setMock()).toHaveBeenCalledWith(
        expect.objectContaining({ releaseId: 3 }),
      );
    });

    it('rejects a release of another film', async () => {
      mockDb.query.movie_releases.findFirst.mockResolvedValue({ movieId: 7 });
      mockDb.query.screenings.findFirst.mockResolvedValue({ movieId: 42 });

      await expect(repo.update(1, { releaseId: 3 })).rejects.toThrow(
        'releaseId 3 belongs to movie 7, not 42',
      );
      expect(mockDb.update).not.toHaveBeenCalled();
    });

    it('rejects an unknown release', async () => {
      mockDb.query.movie_releases.findFirst.mockResolvedValue(undefined);

      await expect(repo.update(1, { releaseId: 3 })).rejects.toThrow(
        'releaseId 3 does not exist',
      );
    });

    it('detaches the release without a lookup', async () => {
      mockDb.query.screenings.findFirst.mockResolvedValue({ id: 1 });

      await repo.update(1, { releaseId: null });

      expect(mockDb.query.movie_releases.findFirst).not.toHaveBeenCalled();
      expect(setMock()).toHaveBeenCalledWith(
        expect.objectContaining({ releaseId: null }),
      );
    });
  });

  describe('findProfileData', () => {
    const until = new Date('2026-10-30T12:00:00.000Z');
    // Scope subqueries call where() first; the screenings query is the last call.
    const rowsWhere = () => selectChain.where.mock.calls.at(-1)[0] as unknown;

    it('should leave chain multiplexes out of a genre profile by default', async () => {
      mockDb.query.genres.findFirst.mockResolvedValue({ id: 3 });

      await repo.findProfileData({ until, genreSlug: 'dramat' });

      expect(containsChunk(rowsWhere(), inIndependentCinema)).toBe(true);
    });

    it('should leave chain multiplexes out of a director profile by default', async () => {
      mockDb.query.directors.findFirst.mockResolvedValue({ id: 7 });

      await repo.findProfileData({ until, directorSlug: 'joe-russo' });

      expect(containsChunk(rowsWhere(), inIndependentCinema)).toBe(true);
    });

    it('should count chain multiplexes with includeChains', async () => {
      mockDb.query.directors.findFirst.mockResolvedValue({ id: 7 });

      await repo.findProfileData({
        until,
        directorSlug: 'joe-russo',
        includeChains: true,
      });

      expect(containsChunk(rowsWhere(), inIndependentCinema)).toBe(false);
    });

    it('should add a lower date bound only when since is given', async () => {
      mockDb.query.directors.findFirst.mockResolvedValue({ id: 7 });
      const since = new Date('2026-03-01T00:00:00.000Z');
      // Bound values are wrapped in drizzle Param chunks.
      const bindsSince = (node: unknown): boolean => {
        if (node && typeof node === 'object' && 'value' in node) {
          return node.value === since;
        }
        if (Array.isArray(node)) return node.some(bindsSince);
        if (node && typeof node === 'object' && 'queryChunks' in node) {
          return bindsSince((node as { queryChunks: unknown[] }).queryChunks);
        }
        return false;
      };

      await repo.findProfileData({ until, directorSlug: 'joe-russo' });
      const withoutSince = rowsWhere();
      await repo.findProfileData({ since, until, directorSlug: 'joe-russo' });

      expect(bindsSince(withoutSince)).toBe(false);
      expect(bindsSince(rowsWhere())).toBe(true);
    });

    it('should keep chain multiplexes in a city profile', async () => {
      mockDb.query.cities.findFirst.mockResolvedValue({ sourceId: 1 });

      await repo.findProfileData({ until, citySlug: 'warszawa' });

      expect(containsChunk(rowsWhere(), inIndependentCinema)).toBe(false);
    });

    it('should leave chain multiplexes out of a city profile with independentOnly', async () => {
      mockDb.query.cities.findFirst.mockResolvedValue({ sourceId: 1 });

      await repo.findProfileData({
        until,
        citySlug: 'torun',
        independentOnly: true,
      });

      expect(containsChunk(rowsWhere(), inIndependentCinema)).toBe(true);
    });
  });
});
