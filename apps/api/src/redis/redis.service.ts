import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Provides Redis key-value operations with an automatic in-memory fallback
 * in non-production environments if Redis is unreachable during local setup.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private isConnected = false;
  private readonly memoryStore = new Map<string, { value: string; expiresAt: number }>();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const redisUrl = this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
    try {
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 2,
        lazyConnect: true,
        retryStrategy: (times) => (times > 2 ? null : Math.min(times * 200, 1000)),
      });
      this.client.on('error', (err) => {
        if (this.isConnected) {
          this.logger.warn(`Redis connection error: ${err.message}`);
        }
        this.isConnected = false;
      });
      this.client.on('ready', () => {
        this.isConnected = true;
      });
      await this.client.connect();
      this.isConnected = true;
      this.logger.log('Connected to Redis');
    } catch (error) {
      this.isConnected = false;
      this.logger.warn(
        `Redis unavailable (${(error as Error).message}). Using in-memory fallback for dev OTP/rate-limiting.`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }

  getClient(): Redis | null {
    return this.isConnected ? this.client : null;
  }

  async get(key: string): Promise<string | null> {
    if (this.isConnected && this.client) {
      return this.client.get(key);
    }
    const entry = this.memoryStore.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.memoryStore.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.isConnected && this.client) {
      await this.client.set(key, value, 'EX', ttlSeconds);
      return;
    }
    this.memoryStore.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    if (this.isConnected && this.client) {
      await this.client.del(key);
      return;
    }
    this.memoryStore.delete(key);
  }

  async incrWithTtl(key: string, ttlSeconds: number): Promise<number> {
    if (this.isConnected && this.client) {
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, ttlSeconds);
      }
      return count;
    }
    const current = await this.get(key);
    const next = current ? Number(current) + 1 : 1;
    await this.set(key, String(next), ttlSeconds);
    return next;
  }
}
