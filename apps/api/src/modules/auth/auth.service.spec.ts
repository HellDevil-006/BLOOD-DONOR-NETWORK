import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';

describe('AuthService (CAPTCHA auth)', () => {
  const store = new Map<string, string>();
  const mockRedis = {
    get: jest.fn(async (k: string) => store.get(k) ?? null),
    set: jest.fn(async (k: string, v: string) => {
      store.set(k, v);
    }),
    del: jest.fn(async (k: string) => {
      store.delete(k);
    }),
    incrWithTtl: jest.fn(async () => 1),
  } as any;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  } as any;

  const mockConfig = new ConfigService({
    CAPTCHA_SECRET: 'test-secret',
    CAPTCHA_EXPIRY_SECONDS: '300',
    JWT_ACCESS_SECRET: 'access-secret',
    JWT_REFRESH_SECRET: 'refresh-secret',
  });

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    store.clear();
    service = new AuthService(mockPrisma, mockRedis, new JwtService({}), mockConfig);
  });

  it('generates an SVG CAPTCHA challenge and rejects invalid answers while consuming one-time challenge', async () => {
    const challenge = await service.createCaptcha();
    expect(challenge.captchaId).toBeTruthy();
    expect(challenge.svgDataUrl.startsWith('data:image/svg+xml;base64,')).toBe(true);

    await expect(
      service.loginWithCaptcha({
        phone: '9876543210',
        captchaId: challenge.captchaId,
        captchaAnswer: 'WRONGC',
        consentGiven: true,
      }),
    ).rejects.toThrow(UnauthorizedException);

    // Reusing the same captchaId must fail because it was consumed
    await expect(
      service.loginWithCaptcha({
        phone: '9876543210',
        captchaId: challenge.captchaId,
        captchaAnswer: 'WRONGC',
        consentGiven: true,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
