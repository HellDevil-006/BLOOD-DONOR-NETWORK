import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  CreateBloodRequestInput,
  createBloodRequestSchema,
  ExpandRadiusInput,
  expandRadiusSchema,
  ListRequestsQuery,
  listRequestsQuerySchema,
  NotifyEmailInput,
  notifyEmailSchema,
  NotifySmsInput,
  notifySmsSchema,
  RespondToRequestInput,
  respondToRequestSchema,
  UpdateRequestStatusInput,
  updateRequestStatusSchema,
} from '@blood-donor/shared';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { RequestsService } from './requests.service';

@Controller('requests')
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(createBloodRequestSchema)) body: CreateBloodRequestInput,
  ) {
    return this.requestsService.createRequest(user.sub, body);
  }

  @Get()
  list(@Query(new ZodValidationPipe(listRequestsQuerySchema)) query: ListRequestsQuery) {
    return this.requestsService.listRequests(query);
  }

  @UseGuards(JwtAuthGuard)
  @Get('mine')
  listMine(
    @CurrentUser() user: JwtUserPayload,
    @Query(new ZodValidationPipe(listRequestsQuerySchema)) query: ListRequestsQuery,
  ) {
    return this.requestsService.listRequests({ ...query, mine: true }, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('incoming/me')
  listIncoming(@CurrentUser() user: JwtUserPayload) {
    return this.requestsService.getIncomingForDonor(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getById(@Param('id') id: string, @CurrentUser() user: JwtUserPayload) {
    return this.requestsService.getRequestById(id, user.sub, user.role);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(updateRequestStatusSchema)) body: UpdateRequestStatusInput,
  ) {
    return this.requestsService.updateStatus(id, user.sub, user.role, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/expand')
  expandRadius(
    @Param('id') id: string,
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(expandRadiusSchema)) body: ExpandRadiusInput,
  ) {
    return this.requestsService.expandAndNotify(id, user.sub, user.role, body.radiusKm);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/notify-sms')
  notifySms(
    @Param('id') id: string,
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(notifySmsSchema)) body: NotifySmsInput,
  ) {
    return this.requestsService.sendPhoneSmsAlert(id, user.sub, user.role, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/notify-email')
  notifyEmail(
    @Param('id') id: string,
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(notifyEmailSchema)) body: NotifyEmailInput,
  ) {
    return this.requestsService.sendEmailAlert(id, user.sub, user.role, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/respond')
  respond(
    @Param('id') id: string,
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(respondToRequestSchema)) body: RespondToRequestInput,
  ) {
    return this.requestsService.respondToRequest(id, user.sub, body);
  }
}
