import { Injectable, Logger, MessageEvent, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { Observable, Subject, filter, map } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { EmailDispatchResult, EmailService } from './email.service';
import { SmsDispatchResult, SmsService } from './sms.service';

export const NOTIFICATION_QUEUE_NAME = 'blood-request-notifications';

export interface NotifyDonorsJobPayload {
  requestId: string;
  donorIds: string[];
  bloodGroup: string;
  hospitalName: string;
  city: string;
  urgency: string;
  radiusKm?: number;
  sendSms?: boolean;
  sendEmail?: boolean;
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
    private readonly smsService: SmsService,
    private readonly emailService: EmailService,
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

    if (payload.sendSms) {
      await this.sendPhoneSmsToDonors(
        payload.donorIds,
        `[BloodNetwork ${payload.urgency}] ${payload.bloodGroup} blood needed at ${payload.hospitalName}, ${payload.city}${areaText}. Open app to accept & help!`,
      );
    }

    if (payload.sendEmail) {
      await this.sendEmailToUsers(
        payload.donorIds,
        `[URGENT ${payload.urgency}] ${payload.bloodGroup} Blood Needed at ${payload.hospitalName}`,
        `${payload.bloodGroup} blood is urgently needed at ${payload.hospitalName}, ${payload.city}${areaText}. Open Blood Donor Network to accept or decline this request.`,
      );
    }

    this.logger.log(
      `Dispatched ${payload.donorIds.length} donor notification(s) for request ${payload.requestId}`,
    );
  }

  async sendEmailToUsers(
    userIds: string[],
    subject: string,
    message: string,
  ): Promise<EmailDispatchResult> {
    if (userIds.length === 0) {
      return {
        provider: this.emailService.getActiveProvider(),
        sentCount: 0,
        failedCount: 0,
        subject,
      };
    }

    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds }, deletedAt: null },
      select: { email: true },
    });
    const emails = users
      .map((u) => u.email)
      .filter((e): e is string => Boolean(e && e.trim().length > 0));
    return this.emailService.sendBulkEmail(emails, subject, message);
  }

  async sendPhoneSmsToDonors(donorIds: string[], message: string): Promise<SmsDispatchResult> {
    if (donorIds.length === 0) {
      return {
        provider: this.smsService.getActiveProvider(),
        sentCount: 0,
        failedCount: 0,
        messagePreview: message,
      };
    }

    const users = await this.prisma.user.findMany({
      where: { id: { in: donorIds }, deletedAt: null },
      select: { phone: true },
    });
    const phones = users.map((u) => u.phone).filter(Boolean);
    return this.smsService.sendBulkSms(phones, message);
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

  getChannelStatus() {
    const emailProvider = this.emailService.getActiveProvider();
    const smsProvider = this.smsService.getActiveProvider();
    return {
      emailProvider,
      emailLive: emailProvider !== 'SIMULATED',
      smsProvider,
      smsLive: smsProvider !== 'SIMULATED',
    };
  }
}
