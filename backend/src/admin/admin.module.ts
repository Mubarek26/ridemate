import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminApiKeyGuard } from './admin.guard';

@Module({
  controllers: [AdminController],
  providers: [AdminApiKeyGuard],
})
export class AdminModule {}
