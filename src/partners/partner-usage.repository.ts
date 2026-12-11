import { Inject, Injectable } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { desc, gte, sql } from 'drizzle-orm';
import { DRIZZLE } from '../database/constants';
import * as schema from '../database/schemas';

export type PartnerUsageIncrement = {
  partner: string;
  day: string;
  requests: number;
  lastUsedAt: Date;
};

export type PartnerUsageRow = {
  partner: string;
  day: string;
  requests: number;
  lastUsedAt: Date;
};

@Injectable()
export class PartnerUsageRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  /** Adds the buffered counts to the daily rows (one upsert per call). */
  async increment(rows: PartnerUsageIncrement[]): Promise<void> {
    if (rows.length === 0) return;
    const table = schema.partner_api_usage;

    await this.db
      .insert(table)
      .values(rows)
      .onConflictDoUpdate({
        target: [table.partner, table.day],
        set: {
          requests: sql`${table.requests} + excluded."requests"`,
          lastUsedAt: sql`GREATEST(${table.lastUsedAt}, excluded."lastUsedAt")`,
        },
      });
  }

  /** Daily rows since `fromDay` (inclusive, YYYY-MM-DD), newest first. */
  findSince(fromDay: string): Promise<PartnerUsageRow[]> {
    const table = schema.partner_api_usage;
    return this.db
      .select()
      .from(table)
      .where(gte(table.day, fromDay))
      .orderBy(desc(table.day), table.partner);
  }
}
