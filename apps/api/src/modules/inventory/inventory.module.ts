import { Module } from '@nestjs/common';
import { HospitalsController, InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';

@Module({
  controllers: [HospitalsController, InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
