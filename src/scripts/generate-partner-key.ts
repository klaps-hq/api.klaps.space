/**
 * Generates a read-only partner API key.
 *
 * Usage: bun run partner:generate-key <partner-name>
 *
 * Prints the key (hand it to the partner, it is never stored) and the
 * `name:sha256` entry to append to PARTNER_API_KEYS on the server.
 */
import {
  generatePartnerApiKey,
  PARTNER_API_KEYS_ENV,
} from '../partners/partner-api-keys.service';

const PARTNER_NAME = /^[a-z0-9][a-z0-9-]*$/;

const name = process.argv[2]?.trim().toLowerCase();

if (!name || !PARTNER_NAME.test(name)) {
  console.error(
    'Usage: bun run partner:generate-key <partner-name> (lowercase letters, digits, dashes)',
  );
  process.exit(1);
}

const { key, hash } = generatePartnerApiKey();

console.log(`Partner:           ${name}`);
console.log(`API key (secret):  ${key}`);
console.log(`${PARTNER_API_KEYS_ENV} entry: ${name}:${hash}`);
console.log(
  `\nAppend the entry to ${PARTNER_API_KEYS_ENV} (comma separated) and restart the API.`,
);
