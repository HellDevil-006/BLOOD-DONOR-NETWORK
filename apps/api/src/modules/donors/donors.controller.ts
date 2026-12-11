import { Body, Controller, Get, Patch, Query, UseGuards } from '@nestjs/common';
import {
  NearbyDonorsQuery,
  nearbyDonorsQuerySchema,
  UpsertDonorProfileInput,
  upsertDonorProfileSchema,
} from '@blood-donor/shared';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { DonorsService } from './donors.service';

@Controller('donors')
export class DonorsController {
  constructor(private readonly donorsService: DonorsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMyProfile(@CurrentUser() user: JwtUserPayload) {
    return this.donorsService.getMyProfile(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  upsertMyProfile(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(upsertDonorProfileSchema)) body: UpsertDonorProfileInput,
  ) {
    return this.donorsService.upsertMyProfile(user.sub, body);
  }

  @Get('nearby')
  findNearby(@Query(new ZodValidationPipe(nearbyDonorsQuerySchema)) query: NearbyDonorsQuery) {
    return this.donorsService.findNearbyCompatibleDonors(query);
  }
}
