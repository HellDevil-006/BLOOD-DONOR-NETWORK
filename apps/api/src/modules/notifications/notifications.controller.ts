import {
  Controller,
  Get,
  MessageEvent,
  Param,
  Patch,
  Query,
  Sse,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Observable } from 'rxjs';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  @Get('channels')
  channels() {
    return this.notificationsService.getChannelStatus();
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  list(@CurrentUser() user: JwtUserPayload) {
    return this.notificationsService.listForUser(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('read-all')
  markAllRead(@CurrentUser() user: JwtUserPayload) {
    return this.notificationsService.markAllAsRead(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/read')
  markRead(@CurrentUser() user: JwtUserPayload, @Param('id') id: string) {
    return this.notificationsService.markAsRead(user.sub, id);
  }

  @Sse('stream')
  async stream(@Query('token') token?: string): Promise<Observable<MessageEvent>> {
    if (!token) {
      throw new UnauthorizedException('Missing stream token');
    }
    try {
      const secret =
        this.configService.get<string>('JWT_ACCESS_SECRET') ||
        'dev-access-secret-change-in-production-min-32-chars';
      const payload = await this.jwtService.verifyAsync<JwtUserPayload>(token, { secret });
      return this.notificationsService.streamForUser(payload.sub);
    } catch {
      throw new UnauthorizedException('Invalid stream token');
    }
  }
}
