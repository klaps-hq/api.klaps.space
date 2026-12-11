import { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { INTERNAL_API_KEY_HEADER } from './internal-api-key.guard';
import { Request } from 'express';
import { ThrottlerGuard, ThrottlerRequest } from '@nestjs/throttler';
import {
  InternalBypassThrottlerGuard,
  PARTNER_THROTTLER_NAME,
} from './internal-bypass-throttler.guard';
import {
  generatePartnerApiKey,
  PARTNER_API_KEY_HEADER,
  PARTNER_API_KEYS_ENV,
  PartnerApiKeysService,
} from '../partners/partner-api-keys.service';

const createMockContext = (
  headers: Record<string, string | undefined> = {},
): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  }) as unknown as ExecutionContext;

describe('InternalBypassThrottlerGuard', () => {
  let guard: InternalBypassThrottlerGuard;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(() => {
    guard = Object.create(InternalBypassThrottlerGuard.prototype);
    configService = { get: jest.fn() } as unknown as jest.Mocked<ConfigService>;
    (guard as any).configService = configService;
  });

  it('should skip throttling when valid internal key is provided', async () => {
    configService.get.mockReturnValue('secret-key');
    const ctx = createMockContext({
      [INTERNAL_API_KEY_HEADER]: 'secret-key',
    });

    await expect(guard['shouldSkip'](ctx)).resolves.toBe(true);
  });

  it('should not skip throttling when key is missing', async () => {
    configService.get.mockReturnValue('secret-key');
    const ctx = createMockContext({});

    await expect(guard['shouldSkip'](ctx)).resolves.toBe(false);
  });

  it('should not skip throttling when key is wrong', async () => {
    configService.get.mockReturnValue('secret-key');
    const ctx = createMockContext({
      [INTERNAL_API_KEY_HEADER]: 'wrong-key',
    });

    await expect(guard['shouldSkip'](ctx)).resolves.toBe(false);
  });

  it('should not skip throttling when env var is not configured', async () => {
    configService.get.mockReturnValue(undefined);
    const ctx = createMockContext({
      [INTERNAL_API_KEY_HEADER]: 'any-key',
    });

    await expect(guard['shouldSkip'](ctx)).resolves.toBe(false);
  });
});

describe('InternalBypassThrottlerGuard with partner keys', () => {
  const zryw = generatePartnerApiKey();
  let guard: InternalBypassThrottlerGuard;
  let superHandleRequest: jest.SpyInstance;

  const partnerRequest = (key?: string): Request =>
    ({
      headers: key ? { [PARTNER_API_KEY_HEADER]: key } : {},
      ip: '203.0.113.7',
    }) as unknown as Request;

  const throttlerRequest = (name: string, req: Request): ThrottlerRequest =>
    ({
      context: {
        switchToHttp: () => ({ getRequest: () => req }),
      },
      throttler: { name },
    }) as unknown as ThrottlerRequest;

  beforeEach(() => {
    guard = Object.create(InternalBypassThrottlerGuard.prototype);
    const config = {
      get: (name: string) =>
        name === PARTNER_API_KEYS_ENV ? `zryw:${zryw.hash}` : undefined,
    } as unknown as ConfigService;
    (guard as any).configService = config;
    (guard as any).partnerApiKeys = new PartnerApiKeysService(config);
    superHandleRequest = jest
      .spyOn(ThrottlerGuard.prototype as any, 'handleRequest')
      .mockResolvedValue(true);
  });

  afterEach(() => superHandleRequest.mockRestore());

  it('tracks partner requests by partner name instead of IP', async () => {
    await expect(guard['getTracker'](partnerRequest(zryw.key))).resolves.toBe(
      'partner:zryw',
    );
  });

  it('tracks other requests by IP', async () => {
    await expect(guard['getTracker'](partnerRequest())).resolves.toBe(
      '203.0.113.7',
    );
    await expect(
      guard['getTracker'](partnerRequest(generatePartnerApiKey().key)),
    ).resolves.toBe('203.0.113.7');
  });

  it('shares a partner budget across endpoints', () => {
    const ctxA = {
      getClass: () => ({ name: 'MoviesController' }),
      getHandler: () => ({ name: 'getMovies' }),
    } as unknown as ExecutionContext;
    const ctxB = {
      getClass: () => ({ name: 'ScreeningsController' }),
      getHandler: () => ({ name: 'getScreenings' }),
    } as unknown as ExecutionContext;

    expect(guard['generateKey'](ctxA, 'partner:zryw', 'long')).toBe(
      guard['generateKey'](ctxB, 'partner:zryw', 'long'),
    );
    expect(guard['generateKey'](ctxA, 'partner:zryw', 'long')).not.toBe(
      guard['generateKey'](ctxA, 'partner:zryw', 'short'),
    );
    expect(guard['generateKey'](ctxA, '203.0.113.7', 'long')).not.toBe(
      guard['generateKey'](ctxB, '203.0.113.7', 'long'),
    );
  });

  it('applies the partner throttler to partner keys', async () => {
    await guard['handleRequest'](
      throttlerRequest(PARTNER_THROTTLER_NAME, partnerRequest(zryw.key)),
    );

    expect(superHandleRequest).toHaveBeenCalledTimes(1);
  });

  it('skips the partner throttler for other traffic', async () => {
    await expect(
      guard['handleRequest'](
        throttlerRequest(PARTNER_THROTTLER_NAME, partnerRequest()),
      ),
    ).resolves.toBe(true);

    expect(superHandleRequest).not.toHaveBeenCalled();
  });

  it('applies the regular throttlers to all traffic', async () => {
    await guard['handleRequest'](throttlerRequest('long', partnerRequest()));
    await guard['handleRequest'](
      throttlerRequest('long', partnerRequest(zryw.key)),
    );

    expect(superHandleRequest).toHaveBeenCalledTimes(2);
  });
});
