import { Body, Controller, Get, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  RegisterHospitalInput,
  registerHospitalSchema,
  SearchInventoryQuery,
  searchInventoryQuerySchema,
  UpdateInventoryInput,
  updateInventorySchema,
} from '@blood-donor/shared';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { InventoryService } from './inventory.service';

@Controller('hospitals')
export class HospitalsController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  list(@Query('city') city?: string) {
    return this.inventoryService.listHospitals(city);
  }

  @UseGuards(JwtAuthGuard)
  @Get('mine')
  listMine(@CurrentUser() user: JwtUserPayload) {
    return this.inventoryService.listHospitals(undefined, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  register(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(registerHospitalSchema)) body: RegisterHospitalInput,
  ) {
    return this.inventoryService.registerHospital(user.sub, user.role, body);
  }
}

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  search(@Query(new ZodValidationPipe(searchInventoryQuerySchema)) query: SearchInventoryQuery) {
    return this.inventoryService.searchInventory(query);
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  update(
    @CurrentUser() user: JwtUserPayload,
    @Body(new ZodValidationPipe(updateInventorySchema)) body: UpdateInventoryInput,
  ) {
    return this.inventoryService.updateInventory(user.sub, user.role, body);
  }
}
