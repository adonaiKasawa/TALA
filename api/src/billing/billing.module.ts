import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { BillingAccess } from './billing-access.service.js';
import { BillingConfig } from './billing-config.service.js';
import { FlexPayClient } from './flexpay.client.js';
import { BillingService } from './billing.service.js';
import { BillingController } from './billing.controller.js';
@Module({
  imports: [DatabaseModule, AuthModule, NotificationsModule],
  providers: [BillingAccess, BillingConfig, FlexPayClient, BillingService],
  controllers: [BillingController],
  exports: [BillingAccess, BillingService],
})
export class BillingModule {}
