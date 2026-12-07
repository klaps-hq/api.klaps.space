import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { getDatePlusDays, getTodayInPoland } from '../lib/date';
import { PartnerApiKeysService } from './partner-api-keys.service';
import {
  PartnerUsageIncrement,
  PartnerUsageRepository,
} from './partner-usage.repository';

/** How often buffered request counts are written to the database. */
export const PARTNER_USAGE_FLUSH_INTERVAL_MS = 60_000;

export const PARTNER_USAGE_DEFAULT_DAYS = 30;
export const PARTNER_USAGE_MAX_DAYS = 365;

export type PartnerUsageSummary = {
  name: string;
  /** False when the partner has usage history but no key any more. */
  active: boolean;
  lastUsedAt: string | null;
  requestsToday: number;
  requestsLast7Days: number;
  requestsInPeriod: number;
  daily: { day: string; requests: number }[];
};

export type PartnerUsageResponse = {
  /** First day of the period (YYYY-MM-DD, Polish calendar), inclusive. */
  from: string;
  to: string;
  partners: PartnerUsageSummary[];
};

/**
 * Counts partner API requests per partner and day. Requests are buffered in
 * memory and flushed in one upsert per minute, so partner traffic never
 * waits on a database write. A crash loses at most a minute of counts,
 * which is fine for usage statistics.
 */
@Injectable()
export class PartnerUsageService implements OnModuleDestroy {
  private readonly logger = new Logger(PartnerUsageService.name);
  private buffer = new Map<string, PartnerUsageIncrement>();

  constructor(
    private readonly repo: PartnerUsageRepository,
    private readonly partnerApiKeys: PartnerApiKeysService,
  ) {}

  record(partner: string, at: Date = new Date()): void {
    const day = getTodayInPoland();
    const key = `${partner}|${day}`;
    const entry = this.buffer.get(key);

    if (entry) {
      entry.requests += 1;
      if (at > entry.lastUsedAt) entry.lastUsedAt = at;
      return;
    }
    this.buffer.set(key, { partner, day, requests: 1, lastUsedAt: at });
  }

  @Interval(PARTNER_USAGE_FLUSH_INTERVAL_MS)
  async flush(): Promise<void> {
    if (this.buffer.size === 0) return;

    const rows = [...this.buffer.values()];
    this.buffer = new Map();

    try {
      await this.repo.increment(rows);
    } catch (error) {
      // Put the counts back so the next flush retries them.
      for (const row of rows) {
        const key = `${row.partner}|${row.day}`;
        const current = this.buffer.get(key);
        if (current) {
          current.requests += row.requests;
          if (row.lastUsedAt > current.lastUsedAt) {
            current.lastUsedAt = row.lastUsedAt;
          }
        } else {
          this.buffer.set(key, row);
        }
      }
      this.logger.error(
        `Failed to flush partner usage: ${(error as Error).message}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.flush();
  }

  async getUsage(
    days = PARTNER_USAGE_DEFAULT_DAYS,
  ): Promise<PartnerUsageResponse> {
    // Include what is still in the buffer, so the numbers are current.
    await this.flush();

    const to = getTodayInPoland();
    const from = getDatePlusDays(to, -(days - 1));
    const weekFrom = getDatePlusDays(to, -6);
    const rows = await this.repo.findSince(from);

    const configured = new Set(this.partnerApiKeys.listPartners());
    const names = new Set([...configured, ...rows.map((r) => r.partner)]);

    const partners = [...names].sort().map((name): PartnerUsageSummary => {
      const own = rows.filter((r) => r.partner === name);
      const lastUsed = own.reduce<Date | null>(
        (max, r) => (!max || r.lastUsedAt > max ? r.lastUsedAt : max),
        null,
      );
      const sum = (filter: (day: string) => boolean) =>
        own.filter((r) => filter(r.day)).reduce((s, r) => s + r.requests, 0);

      return {
        name,
        active: configured.has(name),
        lastUsedAt: lastUsed ? lastUsed.toISOString() : null,
        requestsToday: sum((day) => day === to),
        requestsLast7Days: sum((day) => day >= weekFrom),
        requestsInPeriod: sum(() => true),
        daily: own.map((r) => ({ day: r.day, requests: r.requests })),
      };
    });

    return { from, to, partners };
  }
}
