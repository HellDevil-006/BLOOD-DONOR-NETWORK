import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { InMemoryStore } from './in-memory-store';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private inMemoryStore: InMemoryStore | null = null;

  constructor() {
    super();
    if (process.env.SKIP_DB_CONNECT === 'true') {
      this.enableInMemoryFallback('SKIP_DB_CONNECT=true');
    }
  }

  private enableInMemoryFallback(reason: string): void {
    if (this.inMemoryStore) return;
    this.inMemoryStore = new InMemoryStore();
    this.logger.warn(
      `Running with in-memory dev database (${reason}). Connect PostgreSQL + PostGIS for persistent storage.`,
    );

    // Override model delegates on this instance when using dev in-memory mode
    Object.defineProperties(this, {
      user: { get: () => this.inMemoryStore!.user },
      donorProfile: { get: () => this.inMemoryStore!.donorProfile },
      hospital: { get: () => this.inMemoryStore!.hospital },
      bloodInventory: { get: () => this.inMemoryStore!.bloodInventory },
      bloodRequest: { get: () => this.inMemoryStore!.bloodRequest },
      requestResponse: { get: () => this.inMemoryStore!.requestResponse },
      donation: { get: () => this.inMemoryStore!.donation },
      camp: { get: () => this.inMemoryStore!.camp },
      campRegistration: { get: () => this.inMemoryStore!.campRegistration },
      notification: { get: () => this.inMemoryStore!.notification },
    });
  }

  isInMemoryMode(): boolean {
    return this.inMemoryStore !== null;
  }

  getInMemoryStore(): InMemoryStore | null {
    return this.inMemoryStore;
  }

  async onModuleInit(): Promise<void> {
    if (this.inMemoryStore) {
      return;
    }

    try {
      await this.$connect();
    } catch (error) {
      if (process.env.NODE_ENV === 'production') {
        throw error;
      }
      this.enableInMemoryFallback((error as Error).message);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.inMemoryStore) {
      await this.$disconnect();
    }
  }

  override $executeRaw: PrismaClient['$executeRaw'] = ((...args: any[]) => {
    if (this.inMemoryStore) {
      return Promise.resolve(0) as any;
    }
    return PrismaClient.prototype.$executeRaw.apply(this, args as any);
  }) as PrismaClient['$executeRaw'];

  override $transaction: PrismaClient['$transaction'] = ((fnOrArray: any, options?: any) => {
    if (this.inMemoryStore && typeof fnOrArray === 'function') {
      return fnOrArray(this);
    }
    return PrismaClient.prototype.$transaction.apply(this, [fnOrArray, options] as any);
  }) as PrismaClient['$transaction'];
}
