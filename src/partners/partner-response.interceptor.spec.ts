import { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import {
  PartnerResponseInterceptor,
  stripFilmwebFields,
} from './partner-response.interceptor';

const movieSummary = {
  id: 1,
  sourceId: 123,
  slug: 'milczenie-owiec-1991',
  url: 'https://www.filmweb.pl/film/Milczenie+owiec-1991-1',
  title: 'Milczenie owiec',
  posterUrl: 'https://image.tmdb.org/t/p/w500/x.jpg',
  genres: [{ id: 1, slug: 'thriller', name: 'Thriller', description: null }],
};

const cinemaSummary = {
  id: 7,
  sourceId: 456,
  slug: 'kino-pod-baranami',
  name: 'Kino Pod Baranami',
  city: { id: 1, slug: 'krakow', name: 'Kraków' },
};

describe('stripFilmwebFields', () => {
  it('removes Filmweb ids and links from screening groups at any depth', () => {
    const response = [
      {
        movie: movieSummary,
        summary: { screeningsCount: 1 },
        screenings: [
          { id: 9, ticketUrl: 'https://kino.pl/bilety', cinema: cinemaSummary },
        ],
      },
    ];

    expect(stripFilmwebFields(response)).toEqual([
      {
        movie: {
          id: 1,
          slug: 'milczenie-owiec-1991',
          title: 'Milczenie owiec',
          posterUrl: 'https://image.tmdb.org/t/p/w500/x.jpg',
          genres: [
            { id: 1, slug: 'thriller', name: 'Thriller', description: null },
          ],
        },
        summary: { screeningsCount: 1 },
        screenings: [
          {
            id: 9,
            ticketUrl: 'https://kino.pl/bilety',
            cinema: {
              id: 7,
              slug: 'kino-pod-baranami',
              name: 'Kino Pod Baranami',
              city: { id: 1, slug: 'krakow', name: 'Kraków' },
            },
          },
        ],
      },
    ]);
  });

  it('removes ratings and filmwebUrl from movie and cinema details', () => {
    expect(
      stripFilmwebFields({
        id: 1,
        title: 'Milczenie owiec',
        ratings: { users: { score: 8.2, votes: 1000 }, critics: null },
        filmwebUrl: 'https://www.filmweb.pl/film/x',
      }),
    ).toEqual({ id: 1, title: 'Milczenie owiec' });
  });

  it('keeps url fields that are not Filmweb links', () => {
    const details = {
      details: {
        operator: { name: 'Sieć', url: 'https://siec.pl' },
        photos: [{ url: 'https://upload.wikimedia.org/x.jpg', author: 'A' }],
      },
    };

    expect(stripFilmwebFields(details)).toEqual(details);
  });

  it('does not modify the original object', () => {
    const original = { ...movieSummary };
    stripFilmwebFields(original);
    expect(original).toEqual(movieSummary);
  });

  it('keeps paginated envelopes and primitives intact', () => {
    expect(
      stripFilmwebFields({ data: [movieSummary], meta: { total: 1 } }),
    ).toEqual({
      data: [
        {
          id: 1,
          slug: 'milczenie-owiec-1991',
          title: 'Milczenie owiec',
          posterUrl: 'https://image.tmdb.org/t/p/w500/x.jpg',
          genres: movieSummary.genres,
        },
      ],
      meta: { total: 1 },
    });
    expect(stripFilmwebFields(null)).toBeNull();
    expect(stripFilmwebFields('x')).toBe('x');
  });
});

describe('PartnerResponseInterceptor', () => {
  const interceptor = new PartnerResponseInterceptor();
  const next: CallHandler = { handle: () => of(movieSummary) };
  const context = (request: Record<string, unknown>) =>
    ({
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  it('strips Filmweb fields for partner requests', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(context({ partner: 'zryw' }), next),
    );
    expect(result).not.toHaveProperty('sourceId');
    expect(result).not.toHaveProperty('url');
  });

  it('leaves internal responses untouched', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(context({}), next),
    );
    expect(result).toBe(movieSummary);
  });
});
