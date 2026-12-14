import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Database } from '../database/database.service.js';
import type { Principal } from '../auth/auth.metadata.js';
import { IdentitySyncService } from '../auth/identity-sync.service.js';
import { NotificationsStore } from '../notifications/notifications.store.js';
import type { BillingOperation, Prisma } from '../generated/prisma/client.js';
import { BillingConfig } from './billing-config.service.js';
import { BillingAccess } from './billing-access.service.js';
import { FlexPayClient, type VerifiedPayment } from './flexpay.client.js';
import {
  POLICY,
  DELAY,
  hash,
  ownerKey,
  minor,
  split,
  nextMonth,
} from './policy.js';
import {
  balance,
  journal,
  moneyLock,
  payable,
  type BillingTx,
} from './ledger.js';

const phone = z
  .string()
  .regex(
    /^243\d{9}$/,
    'Numéro Mobile Money au format 243 suivi de 9 chiffres.',
  );
export const purchaseBody = z
  .object({
    idempotencyKey: z.uuid(),
    kind: z.enum(['tip', 'video', 'subscription']),
    phone,
    amount: z.string().optional(),
    videoId: z.uuid().optional(),
    creatorId: z.uuid().optional(),
  })
  .strict();
export const withdrawalQuote = z
  .object({
    idempotencyKey: z.uuid(),
    amount: z.string(),
    destinationId: z.uuid(),
  })
  .strict();
const mask = (value: string) => value.slice(0, 3) + '••••••' + value.slice(-3);
const view = (r: BillingOperation) => ({
  id: r.id,
  reference: r.reference,
  kind: r.kind,
  status: r.status,
  videoId: r.videoId,
  amountMinor: r.amountMinor.toString(),
  netMinor: r.netMinor.toString(),
  commissionMinor: r.commissionMinor.toString(),
  customerAmountMinor: r.customerAmountMinor?.toString() || null,
  currency: r.currency,
  maskedPhone: r.maskedPhone,
  createdAt: r.createdAt,
  settledAt: r.settledAt,
  availableAt: r.availableAt,
  executeAfter: r.executeAfter,
  contextHash: r.contextHash,
  issue: r.issue,
  policyVersion: r.policyVersion,
});

@Injectable()
export class BillingService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  constructor(
    readonly db: Database,
    readonly config: BillingConfig,
    private readonly access: BillingAccess,
    private readonly provider: FlexPayClient,
    private readonly identity: IdentitySyncService,
    private readonly notifications: NotificationsStore,
  ) {}
  onModuleInit() {
    if (this.config.enabled) {
      this.timer = setInterval(() => void this.poll().catch(() => {}), 15000);
      this.timer.unref();
    }
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  private async profile(actor: Principal) {
    const p = await this.db.profile.findUnique({
      where: {
        issuer_subject: { issuer: actor.issuer, subject: actor.subject },
      },
    });
    if (!p || p.suspended) throw new ForbiddenException('Profil actif requis.');
    return p;
  }
  private async audit(
    tx: BillingTx,
    actorKey: string,
    action: string,
    target: string,
    detail: Prisma.InputJsonValue = {},
  ) {
    await tx.billingAudit.create({
      data: { actorKey, action, target, detail },
    });
  }
  async summary(actor: Principal) {
    await this.profile(actor);
    const key = ownerKey(actor),
      now = new Date();
    const [wallet, operations, grants, destinations] = await Promise.all([
      this.db.$transaction((tx) => balance(tx, key)),
      this.db.billingOperation.findMany({
        where: { OR: [{ ownerKey: key }, { beneficiaryKey: key }] },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
      }),
      this.db.billingGrant.findMany({
        where: {
          ownerKey: key,
          kind: 'subscription',
          revokedAt: null,
          endsAt: { gt: now },
        },
        orderBy: { startsAt: 'asc' },
        select: { startsAt: true, endsAt: true },
      }),
      this.db.billingDestination.findMany({
        where: { ownerKey: key },
        select: { id: true, maskedPhone: true, state: true, createdAt: true },
      }),
    ]);
    let adFreeUntil: Date | null = null;
    for (const grant of grants) {
      if (
        grant.startsAt <= (adFreeUntil || now) &&
        grant.endsAt &&
        grant.endsAt > (adFreeUntil || now)
      )
        adFreeUntil = grant.endsAt;
    }
    return {
      enabled: this.config.enabled,
      finance:
        this.config.enabled &&
        actor.role === 'admin' &&
        this.config.financeSubjects.includes(actor.subject),
      checkout:
        this.config.enabled && this.config.clients.includes(actor.clientId),
      payouts:
        this.config.enabled &&
        this.config.payouts &&
        ['creator', 'professional'].includes(actor.role || ''),
      policy: POLICY,
      wallet,
      adFree: adFreeUntil !== null,
      adFreeUntil,
      operations: operations.map((r) => ({
        ...view(r),
        direction: r.ownerKey === key ? 'outgoing' : 'incoming',
      })),
      destinations,
    };
  }
  async offer(id: string, actor?: Principal) {
    await this.access.readable(id, actor);
    const offer = await this.db.billingVideoOffer.findUnique({
      where: { videoId: id },
    });
    let acquired = true;
    try {
      await this.access.assertVideoAccess(
        await this.access.readable(id, actor),
        actor,
      );
    } catch {
      acquired = false;
    }
    return {
      videoId: id,
      exclusive: offer?.exclusive || false,
      active: !!offer?.active && this.config.enabled,
      amountMinor: offer?.amountMinor.toString() || null,
      currency: 'USD',
      acquired,
    };
  }
  async setOffer(
    actor: Principal,
    videoId: string,
    amount: string,
    active: boolean,
  ) {
    this.config.requireEnabled();
    if (!['creator', 'professional'].includes(actor.role || ''))
      throw new ForbiddenException();
    await this.profile(actor);
    const v = await this.access.readable(videoId, actor);
    if (v.issuer !== actor.issuer || v.subject !== actor.subject)
      throw new NotFoundException();
    const value = minor(amount),
      key = ownerKey(actor);
    await this.db.$transaction(async (tx) => {
      await moneyLock(tx, 'offer:' + videoId);
      await tx.billingVideoOffer.upsert({
        where: { videoId },
        create: { videoId, creatorKey: key, amountMinor: value, active },
        update: { amountMinor: value, active },
      });
      await this.audit(tx, key, 'offer.updated', videoId, {
        amountMinor: value.toString(),
        active,
      });
    });
    return this.offer(videoId, actor);
  }
  async purchase(actor: Principal, input: z.infer<typeof purchaseBody>) {
    this.config.checkout(actor);
    const p = await this.profile(actor),
      key = ownerKey(actor);
    const requestHash = hash(JSON.stringify(input));
    const existing = await this.db.billingOperation.findUnique({
      where: {
        ownerKey_idempotencyKey: {
          ownerKey: key,
          idempotencyKey: input.idempotencyKey,
        },
      },
    });
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new ConflictException('Clé réutilisée avec d’autres paramètres.');
      if (
        existing.status === 'created' &&
        existing.createdAt.getTime() > Date.now() - 600000
      ) {
        await this.dispatch(existing.id, false);
        return view(
          await this.db.billingOperation.findUniqueOrThrow({
            where: { id: existing.id },
          }),
        );
      }
      return view(existing);
    }
    let amount = 500n,
      beneficiaryKey: string | undefined,
      beneficiaryProfileId: string | undefined;
    if (input.kind === 'subscription') {
      if (input.amount || input.videoId || input.creatorId)
        throw new BadRequestException(
          'Abonnement plateforme : prix fixe de 5 USD.',
        );
    }
    if (input.kind === 'video') {
      if (!input.videoId || !input.amount || input.creatorId)
        throw new BadRequestException('Vidéo et prix confirmé requis.');
      const v = await this.access.readable(input.videoId, actor);
      const offer = await this.db.billingVideoOffer.findUnique({
        where: { videoId: v.id },
      });
      if (!offer?.active || !offer.exclusive)
        throw new ConflictException('Vente indisponible.');
      amount = offer.amountMinor;
      if (minor(input.amount) !== amount)
        throw new ConflictException('Le prix a changé.');
      beneficiaryKey = ownerKey(v);
      beneficiaryProfileId = v.profileId || undefined;
      const creatorState = await this.db.accountState.findUnique({
        where: { issuer_subject: { issuer: v.issuer, subject: v.subject } },
      });
      if (
        !creatorState?.active ||
        !['creator', 'professional'].includes(creatorState.role)
      )
        throw new ConflictException('Créateur indisponible.');
      if (
        await this.db.billingGrant.count({
          where: {
            ownerKey: key,
            kind: 'video',
            videoId: v.id,
            revokedAt: null,
          },
        })
      )
        throw new ConflictException('Vidéo déjà acquise.');
    }
    if (input.kind === 'tip') {
      if (!input.creatorId || !input.amount || input.videoId)
        throw new BadRequestException('Créateur et montant requis.');
      const creator = await this.db.profile.findUnique({
        where: { id: input.creatorId },
      });
      const state = creator
        ? await this.db.accountState.findUnique({
            where: {
              issuer_subject: {
                issuer: creator.issuer,
                subject: creator.subject,
              },
            },
          })
        : null;
      if (
        !creator ||
        creator.suspended ||
        !state?.active ||
        !['creator', 'professional'].includes(state.role)
      )
        throw new NotFoundException('Créateur indisponible.');
      if (
        await this.db.creatorRelation.count({
          where: {
            kind: 'block',
            OR: [
              { fromId: p.id, toId: creator.id },
              { fromId: creator.id, toId: p.id },
            ],
          },
        })
      )
        throw new NotFoundException();
      beneficiaryKey = ownerKey(creator);
      beneficiaryProfileId = creator.id;
      amount = minor(input.amount);
    }
    if (beneficiaryKey === key)
      throw new ForbiddenException('Paiement à soi-même interdit.');
    const id = randomUUID(),
      activeKey =
        key +
        ':' +
        input.kind +
        ':' +
        (input.videoId || input.creatorId || 'platform');
    const row = await this.db.$transaction(async (tx) => {
      await moneyLock(tx, key);
      const previous = await tx.billingOperation.findUnique({
        where: {
          ownerKey_idempotencyKey: {
            ownerKey: key,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (previous) {
        if (previous.requestHash !== requestHash) throw new ConflictException();
        return previous;
      }
      if (input.kind === 'video') {
        await moneyLock(tx, 'offer:' + input.videoId!);
        const currentOffer = await tx.billingVideoOffer.findUnique({
          where: { videoId: input.videoId! },
        });
        if (
          !currentOffer?.active ||
          !currentOffer.exclusive ||
          currentOffer.amountMinor !== amount ||
          currentOffer.creatorKey !== beneficiaryKey
        )
          throw new ConflictException(
            'L’offre a changé. Confirmez son prix actuel.',
          );
        if (
          await tx.billingGrant.count({
            where: {
              ownerKey: key,
              kind: 'video',
              videoId: input.videoId!,
              revokedAt: null,
            },
          })
        )
          throw new ConflictException('Vidéo déjà acquise.');
      }
      if (await tx.billingOperation.findUnique({ where: { activeKey } }))
        throw new ConflictException('Une opération est déjà en cours.');
      const created = await tx.billingOperation.create({
        data: {
          id,
          reference: 'TALA' + id.replaceAll('-', ''),
          kind: input.kind,
          ownerKey: key,
          ownerProfileId: p.id,
          beneficiaryKey,
          beneficiaryProfileId,
          videoId: input.videoId,
          idempotencyKey: input.idempotencyKey,
          requestHash,
          activeKey,
          ...(input.kind === 'subscription'
            ? { amountMinor: amount, netMinor: 0n, commissionMinor: amount }
            : split(amount)),
          phoneCipher: this.config.encrypt(input.phone, id),
          maskedPhone: mask(input.phone),
        },
      });
      await this.audit(tx, key, 'payment.created', id);
      return created;
    });
    await this.dispatch(row.id, false);
    return view(
      await this.db.billingOperation.findUniqueOrThrow({
        where: { id: row.id },
      }),
    );
  }
  private async dispatch(id: string, payout: boolean) {
    const claim = await this.db.billingOperation.updateMany({
      where: {
        id,
        status: payout ? 'requested' : 'created',
        attemptedAt: null,
      },
      data: {
        status: 'dispatching',
        attemptedAt: new Date(),
        nextCheckAt: new Date(Date.now() + 30000),
      },
    });
    if (!claim.count) return;
    const row = await this.db.billingOperation.findUniqueOrThrow({
      where: { id },
    });
    try {
      const remoteId = await this.provider.send({
        reference: row.reference,
        amountMinor: row.amountMinor,
        phone: this.config.decrypt(row.phoneCipher!, row.id),
        payout,
      });
      await this.db.billingOperation.updateMany({
        where: {
          id,
          remoteId: null,
          status: { in: ['dispatching', 'unknown'] },
        },
        data: {
          remoteId,
          status: 'pending',
          nextCheckAt: new Date(),
          issue: null,
        },
      });
    } catch {
      await this.db.billingOperation.updateMany({
        where: { id, status: 'dispatching' },
        data: {
          status: 'unknown',
          issue: 'provider_outcome_unknown',
          nextCheckAt: new Date(Date.now() + 60000),
        },
      });
    }
  }
  async callback(body: unknown) {
    const hint = z
      .object({
        reference: z.string().regex(/^TALA[a-f0-9]{32}$/),
        orderNumber: z
          .string()
          .regex(/^[a-zA-Z0-9_-]{1,120}$/)
          .optional(),
        orderNumer: z
          .string()
          .regex(/^[a-zA-Z0-9_-]{1,120}$/)
          .optional(),
      })
      .safeParse(body);
    if (!this.config.enabled || !hint.success) return { accepted: true };
    const candidateId = hint.data.orderNumber || hint.data.orderNumer;
    // This only wakes an authenticated check; it never settles or replaces a bound order.
    await this.db.billingOperation.updateMany({
      where: {
        reference: hint.data.reference,
        attemptedAt: { not: null },
        status: {
          in: [
            'dispatching',
            'pending',
            'unknown',
            'paid',
            'refund_pending',
            'review',
          ],
        },
        OR: [
          { lastHintAt: null },
          { lastHintAt: { lt: new Date(Date.now() - 60000) } },
        ],
      },
      data: {
        ...(candidateId ? { candidateId } : {}),
        lastHintAt: new Date(),
        nextCheckAt: new Date(Date.now() + 1000),
      },
    });
    return { accepted: true };
  }
  async refresh(actor: Principal, id: string) {
    await this.profile(actor);
    const row = await this.db.billingOperation.findFirst({
      where: {
        id,
        OR: [
          { ownerKey: ownerKey(actor) },
          { beneficiaryKey: ownerKey(actor) },
        ],
      },
    });
    if (!row) throw new NotFoundException();
    if (this.config.enabled) await this.reconcile(id);
    return view(
      await this.db.billingOperation.findUniqueOrThrow({ where: { id } }),
    );
  }
  async reconcile(id: string) {
    const row = await this.db.billingOperation.findUnique({ where: { id } });
    if (
      !row ||
      !row.attemptedAt ||
      ![
        'dispatching',
        'pending',
        'unknown',
        'paid',
        'refund_pending',
        'review',
      ].includes(row.status)
    )
      return;
    const remote = row.remoteId || row.candidateId;
    if (!remote) return;
    const claim = await this.db.billingOperation.updateMany({
      where: { id, nextCheckAt: { lte: new Date() } },
      data: { nextCheckAt: new Date(Date.now() + 60000) },
    });
    if (!claim.count) return;
    let verified: VerifiedPayment;
    try {
      verified = await this.provider.check(remote, row);
    } catch {
      await this.db.billingOperation.updateMany({
        where: { id },
        data: { issue: 'verification_unavailable' },
      });
      return;
    }
    await this.db.$transaction(async (tx) => {
      // Wallet before operation: every money mutation uses the same lock order.
      for (const key of [
        ...new Set(
          [row.ownerKey, row.beneficiaryKey].filter(
            (key): key is string => !!key,
          ),
        ),
      ].sort())
        await moneyLock(tx, key);
      await moneyLock(tx, 'operation:' + id);
      const current = await tx.billingOperation.findUniqueOrThrow({
        where: { id },
      });
      if (current.remoteId && current.remoteId !== remote) return;
      if (['failed', 'cancelled', 'refunded'].includes(current.status)) return;
      await tx.billingOperation.update({
        where: { id },
        data: {
          remoteId: remote,
          candidateId: null,
          customerAmountMinor: verified.customerMinor,
          issue: null,
          nextCheckAt: new Date(Date.now() + 24 * 3600000),
        },
      });
      if (verified.status === '0' && !current.settledAt)
        await this.settle(tx, current);
      else if (['1', '5'].includes(verified.status) && !current.settledAt) {
        await tx.billingOperation.update({
          where: { id },
          data: {
            status: verified.status === '1' ? 'failed' : 'cancelled',
            activeKey: null,
            phoneCipher: null,
          },
        });
      } else if (verified.status === '3' && current.settledAt) {
        await tx.billingOperation.update({
          where: { id },
          data: {
            status: 'refund_pending',
            nextCheckAt: new Date(Date.now() + 60000),
          },
        });
      } else if (verified.status === '4') {
        if (current.kind === 'withdrawal') {
          await tx.billingOperation.update({
            where: { id },
            data: { status: 'review', issue: 'payout_reversal_review' },
          });
        } else {
          if (current.settledAt && current.status !== 'refunded') {
            await journal(tx, id, 'refund:' + id, [
              {
                account: 'provider:clearing',
                amountMinor: -current.amountMinor,
              },
              {
                account: 'platform:revenue',
                amountMinor: current.commissionMinor,
              },
              ...(current.beneficiaryKey
                ? [
                    {
                      account: payable(current.beneficiaryKey),
                      amountMinor: current.netMinor,
                    },
                  ]
                : []),
            ]);
            await tx.billingGrant.updateMany({
              where: { operationId: id },
              data: { revokedAt: new Date() },
            });
          }
          await tx.billingOperation.update({
            where: { id },
            data: { status: 'refunded', activeKey: null, phoneCipher: null },
          });
          await this.audit(tx, 'provider', 'payment.refunded', id);
        }
      } else if (!current.settledAt && verified.status === '2')
        await tx.billingOperation.update({
          where: { id },
          data: {
            status: 'pending',
            nextCheckAt: new Date(Date.now() + 60000),
          },
        });
    });
  }
  private async settle(tx: BillingTx, row: BillingOperation) {
    const now = new Date();
    if (row.kind === 'withdrawal') {
      await journal(tx, row.id, 'payout:' + row.id, [
        { account: payable(row.ownerKey), amountMinor: row.amountMinor },
        { account: 'provider:clearing', amountMinor: -row.amountMinor },
      ]);
    } else {
      await journal(tx, row.id, 'collect:' + row.id, [
        { account: 'provider:clearing', amountMinor: row.amountMinor },
        { account: 'platform:revenue', amountMinor: -row.commissionMinor },
        ...(row.beneficiaryKey
          ? [
              {
                account: payable(row.beneficiaryKey),
                amountMinor: -row.netMinor,
              },
            ]
          : []),
      ]);
      const profile = row.ownerProfileId
        ? await tx.profile.findUnique({ where: { id: row.ownerProfileId } })
        : null;
      if (
        profile &&
        !profile.suspended &&
        ownerKey(profile) === row.ownerKey &&
        ['video', 'subscription'].includes(row.kind)
      ) {
        const previous =
          row.kind === 'subscription'
            ? await tx.billingGrant.findFirst({
                where: {
                  ownerKey: row.ownerKey,
                  kind: 'subscription',
                  revokedAt: null,
                },
                orderBy: { endsAt: 'desc' },
              })
            : null;
        const startsAt =
          previous?.endsAt && previous.endsAt > now ? previous.endsAt : now;
        await tx.billingGrant.create({
          data: {
            operationId: row.id,
            ownerKey: row.ownerKey,
            kind: row.kind,
            videoId: row.videoId,
            startsAt,
            endsAt: row.kind === 'subscription' ? nextMonth(startsAt) : null,
          },
        });
      }
    }
    await tx.billingOperation.update({
      where: { id: row.id },
      data: {
        status: 'paid',
        settledAt: now,
        availableAt: row.beneficiaryKey
          ? new Date(now.getTime() + DELAY)
          : null,
        activeKey: null,
        phoneCipher: null,
      },
    });
    await this.audit(tx, 'provider', 'payment.settled', row.id);
    for (const profileId of new Set(
      [row.ownerProfileId, row.beneficiaryProfileId].filter(
        (id): id is string => !!id,
      ),
    )) {
      if (
        await tx.profile.count({ where: { id: profileId, suspended: false } })
      )
        await this.notifications.payment(tx, profileId, row.id);
    }
  }
  async poll() {
    if (!this.config.enabled || this.running) return;
    this.running = true;
    try {
      await this.db.billingOperation.updateMany({
        where: {
          status: 'dispatching',
          attemptedAt: { lt: new Date(Date.now() - 120000) },
        },
        data: { status: 'unknown', issue: 'provider_outcome_unknown' },
      });
      await this.db.billingOperation.updateMany({
        where: {
          status: 'created',
          attemptedAt: null,
          createdAt: { lt: new Date(Date.now() - 600000) },
        },
        data: {
          status: 'cancelled',
          activeKey: null,
          phoneCipher: null,
          issue: 'intent_expired',
        },
      });
      const rows = await this.db.billingOperation.findMany({
        where: {
          attemptedAt: { not: null },
          status: {
            in: [
              'dispatching',
              'pending',
              'unknown',
              'paid',
              'refund_pending',
              'review',
            ],
          },
          nextCheckAt: { lte: new Date() },
          OR: [{ remoteId: { not: null } }, { candidateId: { not: null } }],
        },
        take: 20,
        orderBy: { nextCheckAt: 'asc' },
      });
      for (const row of rows) await this.reconcile(row.id).catch(() => {});
    } finally {
      this.running = false;
    }
  }
  async destination(actor: Principal, rawPhone: string) {
    this.config.requireEnabled();
    await this.profile(actor);
    const value = phone.parse(rawPhone),
      id = randomUUID(),
      key = ownerKey(actor);
    return this.db.$transaction(async (tx) => {
      await moneyLock(tx, key);
      if (
        (await tx.billingDestination.count({
          where: { ownerKey: key, state: { in: ['pending', 'verified'] } },
        })) >= 5
      )
        throw new ConflictException('Limite de bénéficiaires atteinte.');
      const row = await tx.billingDestination.create({
        data: {
          id,
          ownerKey: key,
          phoneCipher: this.config.encrypt(value, id),
          maskedPhone: mask(value),
        },
      });
      await this.audit(tx, key, 'destination.created', id);
      return { id, maskedPhone: row.maskedPhone, state: row.state };
    });
  }
  async verifyDestination(actor: Principal, id: string, evidenceRef: string) {
    this.config.finance(actor);
    await this.profile(actor);
    const row = await this.db.billingDestination.findUnique({ where: { id } });
    if (!row) throw new NotFoundException();
    if (row.ownerKey === ownerKey(actor))
      throw new ForbiddenException('Vérificateur indépendant requis.');
    await this.db.$transaction(async (tx) => {
      await moneyLock(tx, row.ownerKey);
      const updated = await tx.billingDestination.updateMany({
        where: { id, state: 'pending' },
        data: { state: 'verified', reviewedBy: ownerKey(actor), evidenceRef },
      });
      if (!updated.count)
        throw new ConflictException('Bénéficiaire non vérifiable.');
      await this.audit(tx, ownerKey(actor), 'destination.verified', id, {
        evidenceRef,
      });
    });
    return { verified: true };
  }
  async quote(actor: Principal, input: z.infer<typeof withdrawalQuote>) {
    this.config.requireEnabled();
    if (!this.config.payouts)
      throw new ConflictException('Retraits non activés.');
    const p = await this.profile(actor);
    if (!['creator', 'professional'].includes(actor.role || ''))
      throw new ForbiddenException();
    const amount = minor(input.amount);
    if (amount < 20000n)
      throw new BadRequestException('Retrait minimum : 200 USD.');
    const key = ownerKey(actor),
      requestHash = hash(JSON.stringify(input));
    return this.db.$transaction(async (tx) => {
      await moneyLock(tx, key);
      const prior = await tx.billingOperation.findUnique({
        where: {
          ownerKey_idempotencyKey: {
            ownerKey: key,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (prior) {
        if (prior.requestHash !== requestHash) throw new ConflictException();
        return view(prior);
      }
      const dest = await tx.billingDestination.findFirst({
        where: { id: input.destinationId, ownerKey: key, state: 'verified' },
      });
      if (!dest) throw new ConflictException('Bénéficiaire vérifié requis.');
      const id = randomUUID(),
        contextHash = hash(
          JSON.stringify({
            id,
            ownerKey: key,
            amountMinor: amount.toString(),
            destinationId: dest.id,
            policyVersion: POLICY.version,
          }),
        );
      const row = await tx.billingOperation.create({
        data: {
          id,
          reference: 'TALA' + id.replaceAll('-', ''),
          kind: 'withdrawal',
          ownerKey: key,
          ownerProfileId: p.id,
          idempotencyKey: input.idempotencyKey,
          requestHash,
          amountMinor: amount,
          netMinor: amount,
          commissionMinor: 0n,
          destinationId: dest.id,
          maskedPhone: dest.maskedPhone,
          contextHash,
        },
      });
      await this.audit(tx, key, 'withdrawal.quoted', id);
      return view(row);
    });
  }
  async requestWithdrawal(actor: Principal, id: string, proof: string) {
    this.config.requireEnabled();
    if (!this.config.payouts)
      throw new ConflictException('Retraits non activés.');
    await this.profile(actor);
    if (!['creator', 'professional'].includes(actor.role || ''))
      throw new ForbiddenException();
    const key = ownerKey(actor);
    return this.db.$transaction(
      async (tx) => {
        await moneyLock(tx, key);
        const row = await tx.billingOperation.findFirst({
          where: { id, ownerKey: key, kind: 'withdrawal' },
        });
        if (!row) throw new NotFoundException();
        if (row.status === 'requested') return view(row);
        if (
          row.status !== 'created' ||
          row.createdAt.getTime() < Date.now() - 600000
        )
          throw new ConflictException('Devis expiré ou déjà traité.');
        const destination = await tx.billingDestination.findFirst({
          where: { id: row.destinationId!, ownerKey: key, state: 'verified' },
        });
        if (!destination)
          throw new ConflictException('Bénéficiaire indisponible.');
        if (BigInt((await balance(tx, key)).availableMinor) < row.amountMinor)
          throw new ConflictException('Solde retirable insuffisant.');
        await this.identity.consumeWithdrawalProof(
          actor.subject,
          proof,
          row.contextHash!,
        );
        const updated = await tx.billingOperation.update({
          where: { id },
          data: {
            status: 'requested',
            executeAfter: new Date(Date.now() + DELAY),
            phoneCipher: this.config.encrypt(
              this.config.decrypt(destination.phoneCipher, destination.id),
              row.id,
            ),
          },
        });
        await this.audit(tx, key, 'withdrawal.requested', id);
        return view(updated);
      },
      { timeout: 10000 },
    );
  }
  async approvePayout(actor: Principal, id: string) {
    this.config.finance(actor);
    const checker = await this.profile(actor);
    if (!this.config.payouts)
      throw new ConflictException('Versements FlexPay non activés.');
    await this.db.$transaction(
      async (tx) => {
        const initial = await tx.billingOperation.findUnique({ where: { id } });
        if (!initial || initial.kind !== 'withdrawal')
          throw new NotFoundException();
        await moneyLock(tx, initial.ownerKey);
        const row = await tx.billingOperation.findUniqueOrThrow({
          where: { id },
        });
        if (row.ownerKey === ownerKey(actor))
          throw new ForbiddenException('Approbateur indépendant requis.');
        if (
          row.status !== 'requested' ||
          row.attemptedAt ||
          !row.executeAfter ||
          row.executeAfter > new Date()
        )
          throw new ConflictException(
            'Retrait non exécutable : délai ou état.',
          );
        const owner = row.ownerProfileId
          ? await tx.profile.findUnique({ where: { id: row.ownerProfileId } })
          : null;
        const state =
          owner && owner.issuer === actor.issuer
            ? await this.identity.account(owner.subject)
            : null;
        if (
          !owner ||
          owner.suspended ||
          ownerKey(owner) !== row.ownerKey ||
          !state?.active ||
          !['creator', 'professional'].includes(state.role)
        )
          throw new ConflictException('Créateur indisponible.');
        if (
          !(await tx.billingDestination.count({
            where: {
              id: row.destinationId!,
              ownerKey: row.ownerKey,
              state: 'verified',
            },
          }))
        )
          throw new ConflictException('Bénéficiaire indisponible.');
        if (
          BigInt((await balance(tx, row.ownerKey, id)).availableMinor) <
          row.amountMinor
        )
          throw new ConflictException('Fonds réservés insuffisants.');
        // Claim inside the reservation lock. A lost response must not allow a second POST.
        await tx.billingOperation.update({
          where: { id },
          data: {
            status: 'dispatching',
            attemptedAt: new Date(),
            approvedBy: ownerKey(actor),
            approverProfileId: checker.id,
            approvedUntil: new Date(Date.now() + 300000),
            nextCheckAt: new Date(Date.now() + 30000),
          },
        });
        await this.audit(tx, ownerKey(actor), 'withdrawal.approved', id);
      },
      { timeout: 10000 },
    );
    const row = await this.db.billingOperation.findUniqueOrThrow({
      where: { id },
    });
    try {
      const remoteId = await this.provider.send({
        reference: row.reference,
        amountMinor: row.amountMinor,
        phone: this.config.decrypt(row.phoneCipher!, row.id),
        payout: true,
      });
      await this.db.billingOperation.updateMany({
        where: { id, status: 'dispatching', remoteId: null },
        data: { status: 'pending', remoteId, nextCheckAt: new Date() },
      });
    } catch {
      await this.db.billingOperation.updateMany({
        where: { id, status: 'dispatching' },
        data: { status: 'unknown', issue: 'provider_outcome_unknown' },
      });
    }
    return view(
      await this.db.billingOperation.findUniqueOrThrow({ where: { id } }),
    );
  }
  async cancel(actor: Principal, id: string) {
    this.config.requireEnabled();
    const key = ownerKey(actor);
    await this.profile(actor);
    return this.db.$transaction(async (tx) => {
      await moneyLock(tx, key);
      const row = await tx.billingOperation.findFirst({
        where: { id, ownerKey: key, kind: 'withdrawal' },
      });
      if (!row) throw new NotFoundException();
      if (row.attemptedAt || !['created', 'requested'].includes(row.status))
        throw new ConflictException('Retrait déjà transmis.');
      await tx.billingOperation.update({
        where: { id },
        data: { status: 'cancelled', phoneCipher: null },
      });
      await this.audit(tx, key, 'withdrawal.cancelled', id);
      return { cancelled: true };
    });
  }
  async dispute(actor: Principal, id: string, reason: string) {
    await this.profile(actor);
    const key = ownerKey(actor);
    return this.db.$transaction(async (tx) => {
      const row = await tx.billingOperation.findFirst({
        where: {
          id,
          ownerKey: key,
          kind: { not: 'withdrawal' },
          status: { in: ['paid', 'refund_pending'] },
        },
      });
      if (!row) throw new NotFoundException();
      await moneyLock(tx, row.beneficiaryKey || key);
      const result = await tx.billingCase.upsert({
        where: { operationId: id },
        create: { operationId: id, openedBy: key, reason },
        update: {},
      });
      await this.audit(tx, key, 'dispute.opened', id);
      return { id: result.id, status: result.status };
    });
  }
  async financeQueue(actor: Principal) {
    this.config.finance(actor);
    await this.profile(actor);
    const [operations, destinations, cases] = await Promise.all([
      this.db.billingOperation.findMany({
        where: {
          OR: [
            { kind: 'withdrawal', status: 'requested' },
            { status: { in: ['unknown', 'review'] } },
          ],
        },
        take: 100,
        orderBy: { createdAt: 'asc' },
      }),
      this.db.billingDestination.findMany({
        where: { state: 'pending' },
        select: { id: true, maskedPhone: true, createdAt: true },
        take: 100,
      }),
      this.db.billingCase.findMany({ where: { status: 'open' }, take: 100 }),
    ]);
    return { operations: operations.map(view), destinations, cases };
  }
  async financeReconcile(actor: Principal, id: string, orderNumber: string) {
    this.config.finance(actor);
    await this.profile(actor);
    const row = await this.db.billingOperation.findUnique({ where: { id } });
    if (!row || !row.attemptedAt) throw new NotFoundException();
    if (row.remoteId && row.remoteId !== orderNumber)
      throw new ConflictException('Référence fournisseur déjà liée.');
    await this.db.$transaction(async (tx) => {
      await tx.billingOperation.update({
        where: { id },
        data: { candidateId: orderNumber, nextCheckAt: new Date() },
      });
      await this.audit(
        tx,
        ownerKey(actor),
        'payment.reconciliation_requested',
        id,
      );
    });
    await this.reconcile(id);
    return view(
      await this.db.billingOperation.findUniqueOrThrow({ where: { id } }),
    );
  }
  async resolveCase(actor: Principal, id: string, resolution: string) {
    this.config.finance(actor);
    await this.profile(actor);
    await this.db.$transaction(async (tx) => {
      const item = await tx.billingCase.findUnique({
        where: { id },
        include: { operation: true },
      });
      if (!item) throw new NotFoundException();
      if (
        item.openedBy === ownerKey(actor) ||
        item.operation.beneficiaryKey === ownerKey(actor)
      )
        throw new ForbiddenException('Examen indépendant requis.');
      await moneyLock(tx, item.operation.beneficiaryKey || item.openedBy);
      if (item.status !== 'open') throw new ConflictException();
      const changed = await tx.billingCase.updateMany({
        where: { id, status: 'open' },
        data: { status: 'closed', resolution, reviewedBy: ownerKey(actor) },
      });
      if (!changed.count) throw new ConflictException();
      await this.audit(tx, ownerKey(actor), 'dispute.closed', id, {
        resolution,
      });
    });
    return { closed: true };
  }
}
