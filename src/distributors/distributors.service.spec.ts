import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DistributorsService } from './distributors.service';
import { DistributorsRepository } from './distributors.repository';
import type {
  Distributor,
  MovieRelease,
} from '../database/schemas/distributors.schema';

const makeDistributor = (over: Partial<Distributor> = {}): Distributor => ({
  id: 1,
  slug: 'reset',
  name: 'RESET',
  websiteUrl: 'https://resetfilm.pl',
  logoUrl: null,
  isPartner: false,
  createdAt: new Date('2026-12-11'),
  updatedAt: new Date('2026-12-11'),
  ...over,
});

const release: MovieRelease = {
  id: 3,
  movieId: 2208,
  distributorId: 1,
  url: 'https://resetfilm.pl/filmy/billy-elliot',
  createdAt: new Date('2026-12-11'),
};

describe('DistributorsService', () => {
  let service: DistributorsService;
  let repo: jest.Mocked<DistributorsRepository>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        DistributorsService,
        {
          provide: DistributorsRepository,
          useValue: {
            findAll: jest.fn(),
            findBySlug: jest.fn(),
            insert: jest.fn(),
            update: jest.fn(),
            insertRelease: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get(DistributorsService);
    repo = module.get(DistributorsRepository);
  });

  it('lists distributors with their releases', async () => {
    repo.findAll.mockResolvedValue([
      { ...makeDistributor(), releases: [release] },
    ]);

    const [reset] = await service.getDistributors();

    expect(reset.releases).toEqual([
      { id: 3, movieId: 2208, url: 'https://resetfilm.pl/filmy/billy-elliot' },
    ]);
    expect(reset).not.toHaveProperty('createdAt');
  });

  it('derives the slug from the name when none is given', async () => {
    repo.insert.mockResolvedValue(
      makeDistributor({ slug: 'gutek-film', name: 'Gutek Film' }),
    );

    await service.createDistributor({ name: 'Gutek Film' });

    expect(repo.insert).toHaveBeenCalledWith({
      name: 'Gutek Film',
      slug: 'gutek-film',
    });
  });

  it('keeps an explicit slug', async () => {
    repo.insert.mockResolvedValue(makeDistributor());

    await service.createDistributor({
      name: 'RESET Patryk Tomiczek',
      slug: 'reset',
    });

    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'reset' }),
    );
  });

  it('updates the fields sent and skips the write when nothing is sent', async () => {
    repo.findBySlug.mockResolvedValue(makeDistributor());
    repo.update.mockResolvedValue(makeDistributor({ isPartner: true }));

    const updated = await service.updateDistributor('reset', {
      isPartner: true,
    });
    expect(updated.isPartner).toBe(true);
    expect(repo.update).toHaveBeenCalledWith(1, { isPartner: true });

    repo.update.mockClear();
    await service.updateDistributor('reset', {});
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('adds a release to the distributor', async () => {
    repo.findBySlug.mockResolvedValue(makeDistributor());
    repo.insertRelease.mockResolvedValue(release);

    const created = await service.createRelease('reset', {
      movieId: 2208,
      url: release.url,
    });

    expect(repo.insertRelease).toHaveBeenCalledWith(1, 2208, release.url);
    expect(created.id).toBe(3);
  });

  it('answers 404 for an unknown distributor', async () => {
    repo.findBySlug.mockResolvedValue(undefined);

    await expect(
      service.createRelease('nope', { movieId: 2208 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.insertRelease).not.toHaveBeenCalled();
  });
});
