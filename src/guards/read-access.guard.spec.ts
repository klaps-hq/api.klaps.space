import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { INTERNAL_API_KEY_HEADER } from './internal-api-key.guard';
import { PartnerRequest, ReadAccessGuard } from './read-access.guard';
import {
  generatePartnerApiKey,
  PARTNER_API_KEY_HEADER,
  PARTNER_API_KEYS_ENV,
  PartnerApiKeysService,
} from '../partners/partner-api-keys.service';

const INTERNAL_KEY = 'internal-secret';
const zryw = generatePartnerApiKey();
const revoked = generatePartnerApiKey();

const createRequest = (
  headers: Record<string, string | undefined> = {},
  method = 'GET',
): PartnerRequest => ({ headers, method }) as unknown as PartnerRequest;

const createContext = (request: PartnerRequest): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const createGuard = (env: Record<string, string | undefined>) => {
  const config = {
    get: (name: string) => env[name],
  } as unknown as ConfigService;
  return new ReadAccessGuard(config, new PartnerApiKeysService(config));
};

describe('ReadAccessGuard', () => {
  let guard: ReadAccessGuard;

  beforeEach(() => {
    guard = createGuard({
      INTERNAL_API_KEY: INTERNAL_KEY,
      [PARTNER_API_KEYS_ENV]: `zryw:${zryw.hash}`,
    });
  });

  it('allows the internal API key', () => {
    const request = createRequest({ [INTERNAL_API_KEY_HEADER]: INTERNAL_KEY });

    expect(guard.canActivate(createContext(request))).toBe(true);
    expect(request.partner).toBeUndefined();
  });

  it('allows a valid partner key on GET and tags the request', () => {
    const request = createRequest({ [PARTNER_API_KEY_HEADER]: zryw.key });

    expect(guard.canActivate(createContext(request))).toBe(true);
    expect(request.partner).toBe('zryw');
  });

  it('allows a valid partner key on HEAD', () => {
    const request = createRequest(
      { [PARTNER_API_KEY_HEADER]: zryw.key },
      'HEAD',
    );

    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it.each(['POST', 'PATCH', 'PUT', 'DELETE'])(
    'rejects a valid partner key on %s',
    (method) => {
      const request = createRequest(
        { [PARTNER_API_KEY_HEADER]: zryw.key },
        method,
      );

      expect(() => guard.canActivate(createContext(request))).toThrow(
        'Partner API keys are read-only',
      );
    },
  );

  it('rejects a key that is not (or no longer) configured', () => {
    const request = createRequest({ [PARTNER_API_KEY_HEADER]: revoked.key });

    expect(() => guard.canActivate(createContext(request))).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Invalid API key',
    );
  });

  it('rejects the internal key sent in the partner header', () => {
    const request = createRequest({ [PARTNER_API_KEY_HEADER]: INTERNAL_KEY });

    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Invalid API key',
    );
  });

  it('rejects a partner key sent in the internal header', () => {
    const request = createRequest({ [INTERNAL_API_KEY_HEADER]: zryw.key });

    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Invalid internal API key',
    );
  });

  it('rejects a request without any key', () => {
    expect(() => guard.canActivate(createContext(createRequest()))).toThrow(
      'Missing API key',
    );
  });

  it('still accepts partner keys when INTERNAL_API_KEY is not set', () => {
    guard = createGuard({ [PARTNER_API_KEYS_ENV]: `zryw:${zryw.hash}` });
    const request = createRequest({ [PARTNER_API_KEY_HEADER]: zryw.key });

    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it('rejects partner keys when PARTNER_API_KEYS is empty', () => {
    guard = createGuard({ INTERNAL_API_KEY: INTERNAL_KEY });
    const request = createRequest({ [PARTNER_API_KEY_HEADER]: zryw.key });

    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Invalid API key',
    );
  });
});
