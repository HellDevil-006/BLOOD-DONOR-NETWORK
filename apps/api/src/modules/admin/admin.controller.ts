import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { VerifyEntityInput, verifyEntitySchema } from '@blood-donor/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AdminService } from './admin.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  @Get('users')
  listUsers() {
    return this.adminService.listUsers();
  }

  @Patch('users/:id/verify')
  verifyUser(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(verifyEntitySchema)) body: VerifyEntityInput,
  ) {
    return this.adminService.verifyUser(id, body.isVerified);
  }

  @Patch('hospitals/:id/verify')
  verifyHospital(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(verifyEntitySchema)) body: VerifyEntityInput,
  ) {
    return this.adminService.verifyHospital(id, body.isVerified);
  }
}
