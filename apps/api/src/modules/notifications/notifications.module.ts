import { Module } from '@nestjs/common';
import { NotificationProcessor } from '../../jobs/notification.processor';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { SmsService } from './sms.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, SmsService, NotificationProcessor],
  exports: [NotificationsService, SmsService],
})
export class NotificationsModule {}
