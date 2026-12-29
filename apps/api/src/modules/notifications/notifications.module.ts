import { Module } from '@nestjs/common';
import { NotificationProcessor } from '../../jobs/notification.processor';
import { EmailService } from './email.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { SmsService } from './sms.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, SmsService, EmailService, NotificationProcessor],
  exports: [NotificationsService, SmsService, EmailService],
})
export class NotificationsModule {}
