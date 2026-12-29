import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import {
  CreateCampInput,
  createCampSchema,
  ListCampsQuery,
  listCampsQuerySchema,
} from '@blood-donor/shared';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CampsService } from './camps.service';

@Controller('camps')
export class CampsController {
  constructor(
    private readonly campsService: CampsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listCampsQuerySchema)) query: ListCampsQuery,
    @Req() req: Request,
  ) {
    let userId: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const secret =
          this.configService.get<string>('JWT_ACCESS_SECRET') ||
          'dev-access-secret-change-in-production-min-32-chars';
        const payload = await this.jwtService.verifyAsync<JwtUserPayload>(authHeader.slice(7), {
          secret,
        });
        userId = payload.sub;
      } catch {
        // Public list fallback if token expired
      }
    }
    return this.campsService.listCamps(query, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(createCampSchema)) body: CreateCampInput,
  ) {
    return this.campsService.createCamp(user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/register')
  toggleRegister(@Param('id') id: string, @CurrentUser() user: JwtUserPayload) {
    return this.campsService.toggleRegistration(id, user.sub);
  }
}
