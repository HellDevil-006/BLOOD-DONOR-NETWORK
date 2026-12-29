import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  AuthTokens,
  AuthUser,
  CaptchaChallengeResponse,
  CaptchaLoginInput,
  normalizePhone,
  UpdateAccountInput,
  UserRole,
} from '@blood-donor/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashValue(value: string): string {
    const secret =
      this.configService.get<string>('CAPTCHA_SECRET') || 'dev-captcha-hmac-secret';
    return createHmac('sha256', secret).update(value).digest('hex');
  }

  private safeEqualHex(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }

  private buildCaptchaSvg(code: string): string {
    const width = 180;
    const height = 56;
    const colors = ['#b91c1c', '#0f172a', '#0369a1', '#991b1b', '#1e293b'];

    const noiseLines = Array.from({ length: 5 }, () => {
      const x1 = randomInt(0, width);
      const y1 = randomInt(0, height);
      const x2 = randomInt(0, width);
      const y2 = randomInt(0, height);
      const color = colors[randomInt(0, colors.length)];
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-opacity="0.28" stroke-width="1.5" />`;
    }).join('');

    const noiseDots = Array.from({ length: 18 }, () => {
      const cx = randomInt(4, width - 4);
      const cy = randomInt(4, height - 4);
      const r = randomInt(1, 3);
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#64748b" fill-opacity="0.25" />`;
    }).join('');

    const letters = code
      .split('')
      .map((char, idx) => {
        const x = 20 + idx * 25 + randomInt(-2, 3);
        const y = 37 + randomInt(-4, 5);
        const angle = randomInt(-18, 19);
        const size = randomInt(24, 30);
        const color = colors[randomInt(0, colors.length)];
        return `<text x="${x}" y="${y}" fill="${color}" font-family="monospace" font-weight="800" font-size="${size}" transform="rotate(${angle} ${x} ${y})">${char}</text>`;
      })
      .join('');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="100%" height="100%" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
      ${noiseLines}
      ${noiseDots}
      ${letters}
    </svg>`;

    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
  }

  async createCaptcha(): Promise<CaptchaChallengeResponse> {
    const code = Array.from(
      { length: 6 },
      () => CAPTCHA_ALPHABET[randomInt(0, CAPTCHA_ALPHABET.length)],
    ).join('');

    const captchaId = randomUUID();
    const ttl = Number(this.configService.get<string>('CAPTCHA_EXPIRY_SECONDS') || 300);
    await this.redis.set(`captcha:code:${captchaId}`, this.hashValue(code), ttl);

    return {
      captchaId,
      svgDataUrl: this.buildCaptchaSvg(code),
      expiresInSeconds: ttl,
    };
  }

  async loginWithCaptcha(input: CaptchaLoginInput): Promise<AuthTokens> {
    const phone = normalizePhone(input.phone);
    const rateKey = `login:rl:${phone}`;
    const count = await this.redis.incrWithTtl(rateKey, 15 * 60);
    if (count > 10) {
      throw new HttpException(
        'Too many login attempts. Please try again after 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const captchaKey = `captcha:code:${input.captchaId}`;
    const storedHash = await this.redis.get(captchaKey);
    // Delete immediately to enforce strictly one-time CAPTCHA consumption
    await this.redis.del(captchaKey);

    if (!storedHash) {
      throw new BadRequestException('CAPTCHA expired or invalid. Please refresh and try again.');
    }

    const normalizedAnswer = input.captchaAnswer.trim().toUpperCase();
    const providedHash = this.hashValue(normalizedAnswer);
    if (!this.safeEqualHex(storedHash, providedHash)) {
      throw new UnauthorizedException('Incorrect CAPTCHA characters. Please try again.');
    }

    let user = await this.prisma.user.findUnique({ where: { phone } });
    if (user?.deletedAt) {
      throw new ForbiddenException('This account has been deleted');
    }

    const normalizedEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null;

    if (!user) {
      if (!input.consentGiven) {
        throw new BadRequestException('Consent is required to create an account');
      }
      user = await this.prisma.user.create({
        data: {
          phone,
          name: input.name?.trim() || `User ${phone.slice(-4)}`,
          ...(normalizedEmail ? { email: normalizedEmail } : {}),
          role: input.role || 'DONOR',
          consentGivenAt: new Date(),
        },
      });
    } else if ((input.name && input.name.trim().length >= 2) || normalizedEmail) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          ...(input.name && input.name.trim().length >= 2 ? { name: input.name.trim() } : {}),
          ...(normalizedEmail ? { email: normalizedEmail } : {}),
        },
      });
    }

    return this.issueTokens({
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role as UserRole,
      isVerified: user.isVerified,
    });
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      'dev-refresh-secret-change-in-production-min-32-chars';
    let payload: { sub: string; phone: string; role: UserRole };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.deletedAt || !user.refreshTokenHash) {
      throw new UnauthorizedException('Session no longer valid');
    }

    const tokenHash = this.hashValue(refreshToken);
    if (!this.safeEqualHex(user.refreshTokenHash, tokenHash)) {
      throw new UnauthorizedException('Refresh token revoked');
    }

    return this.issueTokens({
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role as UserRole,
      isVerified: user.isVerified,
    });
  }

  async getMe(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User not found');
    }
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role as UserRole,
      isVerified: user.isVerified,
    };
  }

  async updateMe(userId: string, input: UpdateAccountInput): Promise<AuthUser> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing || existing.deletedAt) {
      throw new UnauthorizedException('User not found');
    }

    const emailValue =
      input.email === undefined
        ? undefined
        : input.email === null || input.email === ''
          ? null
          : input.email.trim().toLowerCase();

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name ? { name: input.name.trim() } : {}),
        ...(emailValue !== undefined ? { email: emailValue } : {}),
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      phone: updated.phone,
      email: updated.email,
      role: updated.role as UserRole,
      isVerified: updated.isVerified,
    };
  }

  /**
   * DPDP Act compliance: anonymize personal identifiers and deactivate donor availability.
   */
  async deleteMe(userId: string): Promise<{ message: string }> {
    const anonymizedPhone = `deleted_${userId.slice(0, 12)}`;
    await this.prisma.$transaction(async (tx) => {
      await tx.donorProfile.updateMany({
        where: { userId },
        data: { isAvailable: false },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          name: 'Deleted User',
          phone: anonymizedPhone,
          email: null,
          refreshTokenHash: null,
          deletedAt: new Date(),
        },
      });
    });

    return { message: 'Account and personal data deleted' };
  }

  private async issueTokens(user: AuthUser): Promise<AuthTokens> {
    const accessSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ||
      'dev-access-secret-change-in-production-min-32-chars';
    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      'dev-refresh-secret-change-in-production-min-32-chars';

    const payload = { sub: user.id, phone: user.phone, role: user.role };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: accessSecret,
        expiresIn: (this.configService.get<string>('JWT_ACCESS_TTL') || '15m') as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: refreshSecret,
        expiresIn: (this.configService.get<string>('JWT_REFRESH_TTL') || '7d') as any,
      }),
    ]);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshTokenHash: this.hashValue(refreshToken) },
    });

    return { accessToken, refreshToken, user };
  }
}
