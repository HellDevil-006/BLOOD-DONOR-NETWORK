import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import { RedisService } from '../redis/redis.service';
import {
  NOTIFICATION_QUEUE_NAME,
  NotificationsService,
  NotifyDonorsJobPayload,
} from '../modules/notifications/notifications.service';

@Injectable()
export class NotificationProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationProcessor.name);
  private worker: Worker<NotifyDonorsJobPayload> | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
    private readonly notificationsService: NotificationsService,
  ) {}

  onModuleInit(): void {
    if (!this.redis.getClient()) {
      return;
    }

    const redisUrl = this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
    this.worker = new Worker<NotifyDonorsJobPayload>(
      NOTIFICATION_QUEUE_NAME,
      async (job) => {
        if (job.name === 'notify-donors') {
          await this.notificationsService.persistInAppNotifications(job.data);
          // Future hooks: FCM push + MSG91 SMS for CRITICAL/HIGH urgency
        }
      },
      { connection: { url: redisUrl } },
    );

    this.worker.on('failed', (job, err) => {
      this.logger.error(`Notification job ${job?.id} failed: ${err.message}`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close().catch(() => undefined);
    }
  }
}
