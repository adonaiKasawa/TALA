import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentPrincipal, type Principal } from '../auth/auth.metadata.js';
import { FeedService } from './feed.service.js';
import { NotificationsStore } from '../notifications/notifications.store.js';
import { PushDevices } from '../notifications/push-devices.service.js';
import {
  notificationSettings,
  registerDevice,
  notificationKind,
} from '../notifications/notification.schema.js';
@Controller('me')
export class NotificationsController {
  constructor(
    private readonly feed: FeedService,
    private readonly store: NotificationsStore,
    private readonly devices: PushDevices,
  ) {}
  private async me(actor: Principal) {
    return (await this.feed.viewer(actor, true))!.id;
  }
  @Get('notifications') async list(
    @CurrentPrincipal() actor: Principal,
    @Query('cursor') cursor?: unknown,
    @Query('q') q?: unknown,
    @Query('kind') kind?: unknown,
    @Query('unreadOnly') unreadOnly?: unknown,
  ) {
    return this.store.list(
      await this.me(actor),
      z.string().max(800).optional().parse(cursor),
      {
        q: z.string().trim().max(100).default('').parse(q),
        kind: notificationKind.optional().parse(kind),
        unreadOnly:
          z.enum(['true', 'false']).optional().parse(unreadOnly) === 'true',
      },
    );
  }
  @Get('notification-settings') async preferences(
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.store.preferences(await this.me(actor));
  }
  @Put('notification-settings') async configure(
    @CurrentPrincipal() actor: Principal,
    @Body() body: unknown,
  ) {
    return this.store.configure(
      await this.me(actor),
      notificationSettings.parse(body),
    );
  }
  @Put('notifications/read') async readAll(
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.store.read(await this.me(actor));
  }
  @Get('notifications/:id') async one(
    @CurrentPrincipal() actor: Principal,
    @Param('id') id: string,
  ) {
    return this.store.one(await this.me(actor), z.uuid().parse(id));
  }
  @Put('notifications/:id/read') async read(
    @CurrentPrincipal() actor: Principal,
    @Param('id') id: string,
  ) {
    return this.store.read(await this.me(actor), z.uuid().parse(id));
  }
  @Delete('notifications/:id') async remove(
    @CurrentPrincipal() actor: Principal,
    @Param('id') id: string,
  ) {
    return this.store.remove(await this.me(actor), z.uuid().parse(id));
  }
  @Get('push-devices') async listDevices(@CurrentPrincipal() actor: Principal) {
    return this.devices.list(await this.me(actor));
  }
  @Put('push-devices') async register(
    @CurrentPrincipal() actor: Principal,
    @Body() body: unknown,
  ) {
    return this.devices.register(
      await this.me(actor),
      registerDevice.parse(body),
    );
  }
  @Delete('push-devices/:id') async removeDevice(
    @CurrentPrincipal() actor: Principal,
    @Param('id') id: string,
  ) {
    return this.devices.remove(await this.me(actor), z.uuid().parse(id));
  }
  @Delete('push-devices') async removeDevices(
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.devices.remove(await this.me(actor));
  }
}
