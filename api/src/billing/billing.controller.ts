import { Body, Controller, Get, Post, Put, Param } from '@nestjs/common';
import { z } from 'zod';
import {
  CurrentPrincipal,
  OptionalAuth,
  Public,
  type Principal,
} from '../auth/auth.metadata.js';
import {
  BillingService,
  purchaseBody,
  withdrawalQuote,
} from './billing.service.js';
const id = (value: string) => z.uuid().parse(value);
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}
  @Get('me') summary(@CurrentPrincipal() actor: Principal) {
    return this.billing.summary(actor);
  }
  @OptionalAuth() @Get('videos/:id') offer(
    @Param('id') value: string,
    @CurrentPrincipal() actor?: Principal,
  ) {
    return this.billing.offer(id(value), actor);
  }
  @Put('videos/:id') setOffer(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    const b = z
      .object({ amount: z.string(), active: z.boolean() })
      .strict()
      .parse(raw);
    return this.billing.setOffer(actor, id(value), b.amount, b.active);
  }
  @Post('payments') purchase(
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.purchase(actor, purchaseBody.parse(raw));
  }
  @Post('payments/:id/check') check(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.billing.refresh(actor, id(value));
  }
  @Public() @Post('flexpay/callback') callback(@Body() raw: unknown) {
    return this.billing.callback(raw);
  }
  @Post('destinations') destination(
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.destination(
      actor,
      z.object({ phone: z.string() }).strict().parse(raw).phone,
    );
  }
  @Post('withdrawals/quote') quote(
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.quote(actor, withdrawalQuote.parse(raw));
  }
  @Post('withdrawals/:id/request') request(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.requestWithdrawal(
      actor,
      id(value),
      z
        .object({ proof: z.string().min(16).max(500) })
        .strict()
        .parse(raw).proof,
    );
  }
  @Post('withdrawals/:id/cancel') cancel(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.billing.cancel(actor, id(value));
  }
  @Post('payments/:id/dispute') dispute(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.dispute(
      actor,
      id(value),
      z
        .object({ reason: z.string().trim().min(10).max(2000) })
        .strict()
        .parse(raw).reason,
    );
  }
  @Get('finance') queue(@CurrentPrincipal() actor: Principal) {
    return this.billing.financeQueue(actor);
  }
  @Post('finance/operations/:id/reconcile') reconcile(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.financeReconcile(
      actor,
      id(value),
      z
        .object({ orderNumber: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/) })
        .strict()
        .parse(raw).orderNumber,
    );
  }
  @Post('finance/destinations/:id/verify') verify(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.verifyDestination(
      actor,
      id(value),
      z
        .object({ evidenceRef: z.string().trim().min(10).max(200) })
        .strict()
        .parse(raw).evidenceRef,
    );
  }
  @Post('finance/withdrawals/:id/approve') approve(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.billing.approvePayout(actor, id(value));
  }
  @Post('finance/cases/:id/resolve') resolve(
    @Param('id') value: string,
    @CurrentPrincipal() actor: Principal,
    @Body() raw: unknown,
  ) {
    return this.billing.resolveCase(
      actor,
      id(value),
      z
        .object({ resolution: z.string().trim().min(10).max(2000) })
        .strict()
        .parse(raw).resolution,
    );
  }
}
