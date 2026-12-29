import { Body, Controller, Delete, Get, Patch, Post, UseGuards } from '@nestjs/common';
import {
  CaptchaLoginInput,
  captchaLoginSchema,
  RefreshTokenInput,
  refreshTokenSchema,
  UpdateAccountInput,
  updateAccountSchema,
} from '@blood-donor/shared';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('captcha')
  createCaptcha() {
    return this.authService.createCaptcha();
  }

  @Post('login')
  login(@Body(new ZodValidationPipe(captchaLoginSchema)) body: CaptchaLoginInput) {
    return this.authService.loginWithCaptcha(body);
  }

  @Post('refresh')
  refresh(@Body(new ZodValidationPipe(refreshTokenSchema)) body: RefreshTokenInput) {
    return this.authService.refresh(body.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(@CurrentUser() user: JwtUserPayload) {
    return this.authService.getMe(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateMe(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(updateAccountSchema)) body: UpdateAccountInput,
  ) {
    return this.authService.updateMe(user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('me')
  deleteMe(@CurrentUser() user: JwtUserPayload) {
    return this.authService.deleteMe(user.sub);
  }
}
