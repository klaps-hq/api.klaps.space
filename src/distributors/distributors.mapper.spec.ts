import { mapScreeningDistributor } from './distributors.mapper';

const reset = {
  slug: 'reset',
  name: 'RESET',
  websiteUrl: 'https://resetfilm.pl',
  logoUrl: 'https://media.klaps.space/distributors/reset.png',
  isPartner: true,
};

describe('mapScreeningDistributor', () => {
  it('is null for a screening outside any release', () => {
    expect(mapScreeningDistributor(null)).toBeNull();
    expect(mapScreeningDistributor(undefined)).toBeNull();
  });

  it("links to the film's page at the distributor", () => {
    expect(
      mapScreeningDistributor({
        url: 'https://resetfilm.pl/filmy/billy-elliot',
        distributor: reset,
      }),
    ).toEqual({
      slug: 'reset',
      name: 'RESET',
      logoUrl: 'https://media.klaps.space/distributors/reset.png',
      url: 'https://resetfilm.pl/filmy/billy-elliot',
      isPartner: true,
    });
  });

  it("falls back to the distributor's site without a film page", () => {
    expect(
      mapScreeningDistributor({ url: null, distributor: reset })?.url,
    ).toBe('https://resetfilm.pl');
  });
});
