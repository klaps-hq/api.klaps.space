import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import { PartnerUsageInterceptor } from './partner-usage.interceptor';
import { PartnerUsageService } from './partner-usage.service';

const createContext = (
  request: Record<string, unknown>,
  type = 'http',
): ExecutionContext =>
  ({
    getType: () => type,
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('PartnerUsageInterceptor', () => {
  let usage: { record: jest.Mock };
  let interceptor: PartnerUsageInterceptor;
  const next: CallHandler = { handle: () => of('ok') };

  beforeEach(() => {
    usage = { record: jest.fn() };
    interceptor = new PartnerUsageInterceptor(
      usage as unknown as PartnerUsageService,
    );
  });

  it('records requests accepted with a partner key', () => {
    interceptor.intercept(createContext({ partner: 'zryw' }), next);
    expect(usage.record).toHaveBeenCalledWith('zryw');
  });

  it('ignores internal and anonymous requests', () => {
    interceptor.intercept(createContext({}), next);
    expect(usage.record).not.toHaveBeenCalled();
  });

  it('ignores non-HTTP contexts', () => {
    interceptor.intercept(createContext({ partner: 'zryw' }, 'rpc'), next);
    expect(usage.record).not.toHaveBeenCalled();
  });
});
