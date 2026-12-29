import { Injectable, Logger, MessageEvent, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { Observable, Subject, filter, map } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

export const NOTIFICATION_QUEUE_NAME = 'blood-request-notifications';

export interface NotifyDonorsJobPayload {
  requestId: string;
  donorIds: string[];
  bloodGroup: string;
  hospitalName: string;
  city: string;
  urgency: string;
  radiusKm?: number;
}

interface RealtimeEvent {
  userId: string;
  type: string;
  title: string;
  message: string;
  metadata?: Record<string, string>;
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private queue: Queue<NotifyDonorsJobPayload> | null = null;
  private readonly events$ = new Subject<RealtimeEvent>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    const client = this.redis.getClient();
    if (!client) {
      this.logger.warn('Redis unavailable; notifications will be dispatched synchronously in-process.');
      return;
    }

    const redisUrl = this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
    this.queue = new Queue<NotifyDonorsJobPayload>(NOTIFICATION_QUEUE_NAME, {
      connection: { url: redisUrl },
    });
  }

  async onModuleDestroy(): Promise<void> {
    this.events$.complete();
    if (this.queue) {
      await this.queue.close().catch(() => undefined);
    }
  }

  streamForUser(userId: string): Observable<MessageEvent> {
    return this.events$.asObservable().pipe(
      filter((ev) => ev.userId === userId),
      map((ev) => ({
        data: {
          type: ev.type,
          title: ev.title,
          message: ev.message,
          metadata: ev.metadata ?? null,
          timestamp: new Date().toISOString(),
        },
      })),
    );
  }

  async dispatchDonorAlerts(payload: NotifyDonorsJobPayload): Promise<void> {
    if (payload.donorIds.length === 0) return;

    if (this.queue) {
      await this.queue.add('notify-donors', payload, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
      });
      return;
    }

    await this.persistInAppNotifications(payload);
  }

  async persistInAppNotifications(payload: NotifyDonorsJobPayload): Promise<void> {
    if (payload.donorIds.length === 0) return;

    const areaText = payload.radiusKm ? ` (within ${payload.radiusKm} km area)` : '';
    const title = `${payload.urgency} Blood Request: ${payload.bloodGroup}`;
    const message = `${payload.bloodGroup} blood needed at ${payload.hospitalName}, ${payload.city}${areaText}. Open your dashboard to respond.`;
    const metadata = { requestId: payload.requestId };

    await this.prisma.notification.createMany({
      data: payload.donorIds.map((donorId) => ({
        userId: donorId,
        type: 'BLOOD_REQUEST_MATCH',
        title,
        message,
        metadata,
      })),
    });

    for (const donorId of payload.donorIds) {
      this.events$.next({
        userId: donorId,
        type: 'BLOOD_REQUEST_MATCH',
        title,
        message,
        metadata,
      });
    }

    this.logger.log(
      `Dispatched ${payload.donorIds.length} donor notification(s) for request ${payload.requestId}`,
    );
  }

  async createUserNotification(
    userId: string,
    type: string,
    title: string,
    message: string,
    metadata?: Record<string, string>,
  ): Promise<void> {
    await this.prisma.notification.create({
      data: { userId, type, title, message, metadata },
    });
    this.events$.next({ userId, type, title, message, metadata });
  }

  async listForUser(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async markAsRead(userId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}
