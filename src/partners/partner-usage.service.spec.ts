import { PartnerApiKeysService } from './partner-api-keys.service';
import { PartnerUsageRepository } from './partner-usage.repository';
import { PartnerUsageService } from './partner-usage.service';
import * as dateLib from '../lib/date';

describe('PartnerUsageService', () => {
  let repo: jest.Mocked<
    Pick<PartnerUsageRepository, 'increment' | 'findSince'>
  >;
  let keys: jest.Mocked<Pick<PartnerApiKeysService, 'listPartners'>>;
  let service: PartnerUsageService;

  beforeEach(() => {
    jest.spyOn(dateLib, 'getTodayInPoland').mockReturnValue('2026-12-07');
    repo = {
      increment: jest.fn().mockResolvedValue(undefined),
      findSince: jest.fn().mockResolvedValue([]),
    };
    keys = { listPartners: jest.fn().mockReturnValue(['zryw']) };
    service = new PartnerUsageService(
      repo as unknown as PartnerUsageRepository,
      keys as unknown as PartnerApiKeysService,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('buffers requests and flushes one row per partner and day', async () => {
    const t1 = new Date('2026-12-07T10:00:00Z');
    const t2 = new Date('2026-12-07T10:05:00Z');
    service.record('zryw', t2);
    service.record('zryw', t1);
    service.record('other', t1);

    await service.flush();

    expect(repo.increment).toHaveBeenCalledTimes(1);
    expect(repo.increment).toHaveBeenCalledWith([
      { partner: 'zryw', day: '2026-12-07', requests: 2, lastUsedAt: t2 },
      { partner: 'other', day: '2026-12-07', requests: 1, lastUsedAt: t1 },
    ]);
  });

  it('does not write when nothing was recorded', async () => {
    await service.flush();
    expect(repo.increment).not.toHaveBeenCalled();
  });

  it('clears the buffer after a successful flush', async () => {
    service.record('zryw');
    await service.flush();
    await service.flush();

    expect(repo.increment).toHaveBeenCalledTimes(1);
  });

  it('keeps the counts for the next flush when the write fails', async () => {
    const t1 = new Date('2026-12-07T10:00:00Z');
    const t2 = new Date('2026-12-07T11:00:00Z');
    repo.increment.mockRejectedValueOnce(new Error('db down'));
    service.record('zryw', t1);
    await service.flush();

    service.record('zryw', t2);
    await service.flush();

    expect(repo.increment).toHaveBeenLastCalledWith([
      { partner: 'zryw', day: '2026-12-07', requests: 2, lastUsedAt: t2 },
    ]);
  });

  it('flushes on shutdown', async () => {
    service.record('zryw');
    await service.onModuleDestroy();
    expect(repo.increment).toHaveBeenCalledTimes(1);
  });

  it('summarises usage per partner, including idle and revoked ones', async () => {
    keys.listPartners.mockReturnValue(['idle', 'zryw']);
    repo.findSince.mockResolvedValue([
      {
        partner: 'zryw',
        day: '2026-12-07',
        requests: 5,
        lastUsedAt: new Date('2026-12-07T12:00:00Z'),
      },
      {
        partner: 'zryw',
        day: '2026-12-03',
        requests: 10,
        lastUsedAt: new Date('2026-12-03T12:00:00Z'),
      },
      {
        partner: 'zryw',
        day: '2026-11-20',
        requests: 100,
        lastUsedAt: new Date('2026-11-20T12:00:00Z'),
      },
      {
        partner: 'revoked',
        day: '2026-11-25',
        requests: 3,
        lastUsedAt: new Date('2026-11-25T08:00:00Z'),
      },
    ]);

    const usage = await service.getUsage(30);

    expect(repo.findSince).toHaveBeenCalledWith('2026-11-08');
    expect(usage.from).toBe('2026-11-08');
    expect(usage.to).toBe('2026-12-07');
    expect(usage.partners.map((p) => p.name)).toEqual([
      'idle',
      'revoked',
      'zryw',
    ]);
    expect(usage.partners[0]).toMatchObject({
      active: true,
      lastUsedAt: null,
      requestsInPeriod: 0,
      daily: [],
    });
    expect(usage.partners[1]).toMatchObject({
      active: false,
      requestsInPeriod: 3,
    });
    expect(usage.partners[2]).toMatchObject({
      active: true,
      lastUsedAt: '2026-12-07T12:00:00.000Z',
      requestsToday: 5,
      requestsLast7Days: 15,
      requestsInPeriod: 115,
    });
  });
});
