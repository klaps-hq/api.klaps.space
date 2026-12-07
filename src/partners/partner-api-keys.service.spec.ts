import { ConfigService } from '@nestjs/config';
import {
  generatePartnerApiKey,
  hashPartnerApiKey,
  PARTNER_API_KEY_PREFIX,
  PartnerApiKeysService,
  parsePartnerApiKeys,
} from './partner-api-keys.service';

const serviceWith = (raw: string | undefined) =>
  new PartnerApiKeysService({
    get: () => raw,
  } as unknown as ConfigService);

describe('partner API keys', () => {
  describe('generatePartnerApiKey', () => {
    it('returns a prefixed random key and its SHA-256 hash', () => {
      const a = generatePartnerApiKey();
      const b = generatePartnerApiKey();

      expect(a.key.startsWith(PARTNER_API_KEY_PREFIX)).toBe(true);
      expect(a.key.length).toBeGreaterThanOrEqual(40);
      expect(a.hash).toBe(hashPartnerApiKey(a.key));
      expect(a.key).not.toBe(b.key);
    });
  });

  describe('parsePartnerApiKeys', () => {
    it('parses name:hash pairs and skips malformed entries', () => {
      const ok = generatePartnerApiKey();
      const other = generatePartnerApiKey();
      const { keys, invalid } = parsePartnerApiKeys(
        ` zryw:${ok.hash.toUpperCase()} , other-partner:${other.hash},bad:123,:${ok.hash},a:b:c,,`,
      );

      expect([...keys.entries()]).toEqual([
        [ok.hash, 'zryw'],
        [other.hash, 'other-partner'],
      ]);
      expect(invalid).toEqual(['bad', ':' + ok.hash.slice(0, 11), 'a']);
    });

    it('returns no keys for an empty or missing value', () => {
      expect(parsePartnerApiKeys(undefined).keys.size).toBe(0);
      expect(parsePartnerApiKeys('').keys.size).toBe(0);
    });
  });

  describe('PartnerApiKeysService.resolvePartner', () => {
    const zryw = generatePartnerApiKey();
    const service = serviceWith(`zryw:${zryw.hash}`);

    it('resolves a configured key to the partner name', () => {
      expect(service.resolvePartner(zryw.key)).toBe('zryw');
    });

    it('returns null for unknown, malformed or missing keys', () => {
      expect(service.resolvePartner(generatePartnerApiKey().key)).toBeNull();
      expect(service.resolvePartner(zryw.hash)).toBeNull();
      expect(service.resolvePartner(undefined)).toBeNull();
      expect(service.resolvePartner([zryw.key])).toBeNull();
    });

    it('does not resolve keys when nothing is configured', () => {
      expect(serviceWith(undefined).resolvePartner(zryw.key)).toBeNull();
    });
  });
});
