import {
  date,
  integer,
  pgTable,
  primaryKey,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

/**
 * Daily request counters per partner API key (see PARTNER_API_KEYS).
 * One row per partner and Polish calendar day; written in batches by
 * PartnerUsageService, read by GET /admin/partners.
 */
export const partnerApiUsageTable = pgTable(
  'partner_api_usage',
  {
    partner: varchar({ length: 64 }).notNull(),
    day: date({ mode: 'string' }).notNull(),
    requests: integer().notNull().default(0),
    lastUsedAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.partner, table.day] })],
);

export type PartnerApiUsage = typeof partnerApiUsageTable.$inferSelect;
