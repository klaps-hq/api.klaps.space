import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';

/** Header carrying a partner's read-only API key. */
export const PARTNER_API_KEY_HEADER = 'x-api-key';

/** Environment variable listing partner keys as `name:sha256hex` pairs. */
export const PARTNER_API_KEYS_ENV = 'PARTNER_API_KEYS';

/** Prefix of generated partner keys, so a leaked key is easy to recognise. */
export const PARTNER_API_KEY_PREFIX = 'kps_';

const SHA256_HEX = /^[a-f0-9]{64}$/;
const PARTNER_NAME = /^[a-z0-9][a-z0-9-]*$/;

export const hashPartnerApiKey = (key: string): string =>
  createHash('sha256').update(key, 'utf8').digest('hex');

export const generatePartnerApiKey = (): { key: string; hash: string } => {
  const key = PARTNER_API_KEY_PREFIX + randomBytes(32).toString('base64url');
  return { key, hash: hashPartnerApiKey(key) };
};

/**
 * Parses `PARTNER_API_KEYS` ("zryw:<sha256>,other:<sha256>"). Malformed
 * entries are skipped and reported, so one typo cannot lock out the rest.
 */
export const parsePartnerApiKeys = (
  raw: string | undefined,
): { keys: Map<string, string>; invalid: string[] } => {
  const keys = new Map<string, string>();
  const invalid: string[] = [];

  for (const entry of (raw ?? '').split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;

    const [name, hash, ...rest] = trimmed.split(':').map((s) => s.trim());
    const normalizedHash = hash?.toLowerCase();
    if (
      rest.length > 0 ||
      !name ||
      !PARTNER_NAME.test(name) ||
      !normalizedHash ||
      !SHA256_HEX.test(normalizedHash)
    ) {
      invalid.push(name || trimmed.slice(0, 12));
      continue;
    }

    keys.set(normalizedHash, name);
  }

  return { keys, invalid };
};

/**
 * Resolves read-only partner API keys configured in `PARTNER_API_KEYS`.
 *
 * Only SHA-256 hashes of the keys are stored, never the keys themselves.
 * Revoking a partner means removing its entry and restarting the API.
 */
@Injectable()
export class PartnerApiKeysService {
  private readonly logger = new Logger(PartnerApiKeysService.name);
  private readonly keys: Map<string, string>;

  constructor(configService: ConfigService) {
    const { keys, invalid } = parsePartnerApiKeys(
      configService.get<string>(PARTNER_API_KEYS_ENV),
    );
    this.keys = keys;

    if (invalid.length > 0) {
      this.logger.warn(
        `Ignoring malformed ${PARTNER_API_KEYS_ENV} entries: ${invalid.join(', ')}`,
      );
    }
  }

  /** Names of partners with at least one active key. */
  listPartners(): string[] {
    return [...new Set(this.keys.values())].sort();
  }

  /** Returns the partner name for a valid key, or null. */
  resolvePartner(key: unknown): string | null {
    if (typeof key !== 'string' || !key.startsWith(PARTNER_API_KEY_PREFIX)) {
      return null;
    }
    return this.keys.get(hashPartnerApiKey(key)) ?? null;
  }
}
