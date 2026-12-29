import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { RecordDonationInput, recordDonationSchema } from '@blood-donor/shared';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { DonationsService } from './donations.service';

@UseGuards(JwtAuthGuard)
@Controller('donations')
export class DonationsController {
  constructor(private readonly donationsService: DonationsService) {}

  @Get('me')
  getMyHistory(@CurrentUser() user: JwtUserPayload) {
    return this.donationsService.getMyHistory(user.sub);
  }

  @Post()
  record(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(recordDonationSchema)) body: RecordDonationInput,
  ) {
    return this.donationsService.recordDonation(user.sub, body);
  }
}
