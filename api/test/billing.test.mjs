import 'dotenv/config';
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { randomUUID, createHmac } from 'node:crypto';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
const require = createRequire(import.meta.url);
const { createApiApp } = require('../dist/app.factory.js');
const { Database } = require('../dist/database/database.service.js');
const { BillingService } = require('../dist/billing/billing.service.js');
const { BillingAccess } = require('../dist/billing/billing-access.service.js');
const {
  ownerKey,
  minor,
  split,
  nextMonth,
  DELAY,
} = require('../dist/billing/policy.js');
let app, db, service, access, provider, identity, base, issuer, video;
const actors = {},
  tokens = {},
  profiles = {},
  orders = new Map(),
  proofs = new Map();
let sends = 0,
  loseNext = false;
const syncKey = 'ab'.repeat(32);
async function listen(server) {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return 'http://127.0.0.1:' + server.address().port;
}
async function body(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return chunks.length ? JSON.parse(Buffer.concat(chunks)) : undefined;
}
const purchase = (kind, extra = {}) => ({
  kind,
  phone: '243810000000',
  idempotencyKey: randomUUID(),
  ...extra,
});
async function api(path, method = 'GET', data, token = tokens.buyer) {
  return fetch(base + '/billing' + path, {
    method,
    headers: {
      ...(token ? { authorization: 'Bearer ' + token } : {}),
      ...(data ? { 'content-type': 'application/json' } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
}
async function verifiedPayment(input, buyer = actors.buyer) {
  const row = await service.purchase(buyer, input);
  const stored = await db.billingOperation.findUniqueOrThrow({
    where: { id: row.id },
  });
  orders.get(stored.remoteId).status = '0';
  await db.billingOperation.update({
    where: { id: row.id },
    data: { nextCheckAt: new Date(0) },
  });
  await service.reconcile(row.id);
  return db.billingOperation.findUniqueOrThrow({ where: { id: row.id } });
}
async function recheck(row, status) {
  orders.get(row.remoteId).status = status;
  await db.billingOperation.update({
    where: { id: row.id },
    data: { nextCheckAt: new Date(0) },
  });
  await service.reconcile(row.id);
}
before(async () => {
  const pair = await generateKeyPair('RS256'),
    jwk = {
      ...(await exportJWK(pair.publicKey)),
      kid: 'billing-test',
      alg: 'RS256',
      use: 'sig',
    };
  for (const [name, role] of Object.entries({
    buyer: 'viewer',
    creator: 'creator',
    other: 'viewer',
    admin: 'admin',
    checker: 'admin',
  }))
    actors[name] = {
      subject: randomUUID(),
      issuer: '',
      clientId: 'billing-web',
      scopes: ['tala.api'],
      role,
      amr: ['otp'],
      authTime: Math.floor(Date.now() / 1000),
    };
  identity = createServer(async (req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url.includes('jwks'))
      return res.end(JSON.stringify({ keys: [jwk] }));
    const data = await body(req),
      signature = createHmac('sha256', Buffer.from(syncKey, 'hex'))
        .update(
          `${req.method}\n${req.url}\n${req.headers['x-tala-time']}\n${JSON.stringify(data || {})}`,
        )
        .digest('hex');
    if (signature !== req.headers['x-tala-signature']) {
      res.statusCode = 403;
      return res.end('{}');
    }
    if (req.url.startsWith('/internal/identity-events')) return res.end('[]');
    if (
      req.url.startsWith('/internal/identity-state/') ||
      req.url.startsWith('/internal/identity-account/')
    ) {
      const subject = new URL(req.url, 'http://test').pathname
          .split('/')
          .at(-1),
        actor = Object.values(actors).find((a) => a.subject === subject);
      return res.end(
        JSON.stringify({
          active: !!actor && !actor.disabled,
          role: actor?.role || 'viewer',
        }),
      );
    }
    if (req.url === '/internal/step-up/consume') {
      const proof = proofs.get(data.proof);
      if (
        !proof ||
        proof.subject !== data.subject ||
        proof.contextHash !== data.contextHash
      ) {
        res.statusCode = 403;
        return res.end('{}');
      }
      proofs.delete(data.proof);
      return res.end(JSON.stringify({ authorized: true, ...data }));
    }
    res.statusCode = 404;
    res.end('{}');
  });
  issuer = await listen(identity);
  provider = createServer(async (req, res) => {
    if (req.headers.authorization !== 'Bearer fake-provider-token') {
      res.statusCode = 401;
      return res.end('{}');
    }
    res.setHeader('content-type', 'application/json');
    if (req.method === 'POST') {
      const data = await body(req);
      sends++;
      const id = 'order_' + randomUUID().replaceAll('-', '');
      orders.set(id, {
        reference: data.reference,
        amount: data.amount,
        currency: data.currency,
        status: '2',
        orderNumber: id,
      });
      if (loseNext) {
        loseNext = false;
        req.socket.destroy();
        return;
      }
      return res.end(JSON.stringify({ code: '0', orderNumber: id }));
    }
    const id = req.url.split('/').at(-1);
    res.end(JSON.stringify({ code: '0', transaction: orders.get(id) || null }));
  });
  const providerUrl = await listen(provider);
  Object.assign(process.env, {
    NODE_ENV: 'test',
    OIDC_ISSUER: issuer,
    IDENTITY_SYNC_KEY: syncKey,
    MEDIA_ENABLED: 'true',
    MEDIA_DRIVER: 'local',
    MEDIA_QUEUE_DRIVER: 'postgres',
    BILLING_ENABLED: 'true',
    BILLING_WEB_CLIENT_IDS: 'billing-web',
    BILLING_FINANCE_SUBJECTS:
      actors.admin.subject + ',' + actors.checker.subject,
    FLEXPAY_BASE_URL: providerUrl,
    FLEXPAY_CALLBACK_URL: providerUrl + '/callback',
    FLEXPAY_MERCHANT: 'test',
    FLEXPAY_TOKEN: 'fake-provider-token',
    BILLING_DATA_KEY: 'cd'.repeat(32),
    FLEXPAY_PAYOUTS_ENABLED: 'true',
    FLEXPAY_PAYOUT_CONTRACT_VERIFIED: 'true',
  });
  app = await createApiApp();
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  db = app.get(Database);
  service = app.get(BillingService);
  access = app.get(BillingAccess);
  for (const [name, actor] of Object.entries(actors)) {
    actor.issuer = issuer;
    profiles[name] = await db.profile.create({
      data: {
        issuer,
        subject: actor.subject,
        username: 'bill_' + name,
        displayName: name,
      },
    });
    await db.accountState.create({
      data: {
        issuer,
        subject: actor.subject,
        role: actor.role,
        active: true,
        sequence: 1n,
      },
    });
    tokens[name] = await new SignJWT({
      client_id: actor.clientId,
      role: actor.role,
      scope: 'tala.api',
      sid: 'test',
      gid: 'test',
      amr: actor.amr,
      auth_time: actor.authTime,
    })
      .setProtectedHeader({ alg: 'RS256', typ: 'at+jwt', kid: 'billing-test' })
      .setIssuer(issuer)
      .setSubject(actor.subject)
      .setAudience('urn:tala:api')
      .setIssuedAt()
      .setExpirationTime('30m')
      .sign(pair.privateKey);
  }
  video = await db.video.create({
    data: {
      issuer,
      subject: actors.creator.subject,
      profileId: profiles.creator.id,
      title: 'Exclusive',
      expectedBytes: 1,
      expiresAt: new Date(Date.now() + 86400000),
      kind: 'long',
      status: 'published',
      visibility: 'public',
      driver: 'local',
      publishedAt: new Date(),
      allowDownload: true,
    },
  });
});
after(async () => {
  await app?.close();
  await Promise.all(
    [provider, identity]
      .filter(Boolean)
      .map((s) => new Promise((done) => s.close(done))),
  );
});
test('integer money, rounding and calendar month', () => {
  assert.equal(minor('5'), 500n);
  assert.equal(minor('0.01'), 1n);
  for (const value of ['0', '-1', '1e3', '1.001', '01.00'])
    assert.throws(() => minor(value));
  for (let i = 1n; i < 500n; i++) {
    const v = split(i);
    assert.equal(v.netMinor + v.commissionMinor, i);
  }
  assert.equal(
    nextMonth(new Date('2028-01-31T10:11:12Z')).toISOString(),
    '2028-02-29T10:11:12.000Z',
  );
});
test('HTTP auth, finance role and web checkout restriction', async () => {
  assert.equal((await api('/me', 'GET', undefined, '')).status, 401);
  assert.equal((await api('/finance')).status, 403);
  await assert.rejects(
    () =>
      service.purchase(
        { ...actors.buyer, clientId: 'native' },
        purchase('subscription'),
      ),
    (e) => e.status === 403,
  );
});
test('unsigned callback cannot credit; exact provider verification and idempotency', async () => {
  const input = purchase('tip', {
      creatorId: profiles.creator.id,
      amount: '10.00',
    }),
    start = sends;
  const [a, b] = await Promise.all([
    service.purchase(actors.buyer, input),
    service.purchase(actors.buyer, input),
  ]);
  assert.equal(a.id, b.id);
  assert.equal(sends, start + 1);
  await service.callback({
    reference: a.reference,
    code: '0',
    amount: '10.00',
    currency: 'USD',
  });
  assert.equal(
    await db.billingJournal.count({ where: { operationId: a.id } }),
    0,
  );
  await assert.rejects(
    () => service.purchase(actors.buyer, { ...input, amount: '11.00' }),
    (e) => e.status === 409,
  );
  const row = await db.billingOperation.findUniqueOrThrow({
      where: { id: a.id },
    }),
    remote = orders.get(row.remoteId);
  remote.status = '0';
  remote.amount = '999.00';
  await recheck(row, '0');
  assert.equal(
    await db.billingJournal.count({ where: { operationId: a.id } }),
    0,
  );
  assert.equal(await db.notification.count({where:{dedupeKey:{startsWith:'payment:'+row.id+':'}}}),0);
  remote.amount = '10.00';
  await recheck(row, '0');
  await recheck(row, '0');
  const receipts=await db.notification.findMany({where:{dedupeKey:{startsWith:'payment:'+row.id+':'}}});
  assert.equal(receipts.length,2);
  assert.ok(receipts.every(n=>n.kind==='payments'&&n.action==='payment'));
  const summary = await service.summary(actors.creator);
  assert.equal(summary.wallet.totalMinor, '700');
  assert.equal(summary.wallet.availableMinor, '0');
  assert.equal(summary.wallet.pendingMinor, '700');
  assert.equal(
    await db.billingJournal.count({ where: { operationId: a.id } }),
    1,
  );
  assert.equal(
    (await api('/payments/' + a.id + '/check', 'POST', {}, tokens.other))
      .status,
    404,
  );
});
test('unknown POST is never resent; authenticated callback candidate can recover', async () => {
  loseNext = true;
  const input = purchase('subscription'),
    start = sends,
    row = await service.purchase(actors.other, input);
  assert.equal(row.status, 'unknown');
  await service.purchase(actors.other, input);
  assert.equal(sends, start + 1);
  const [remoteId, order] = [...orders].find(
    ([, o]) => o.reference === row.reference,
  );
  order.status = '0';
  await service.callback({
    reference: row.reference,
    orderNumber: remoteId,
    code: '0',
  });
  assert.equal(
    await db.billingGrant.count({ where: { operationId: row.id } }),
    0,
  );
  await db.billingOperation.update({
    where: { id: row.id },
    data: { nextCheckAt: new Date(0) },
  });
  await service.reconcile(row.id);
  assert.equal((await service.summary(actors.other)).adFree, true);
});
test('exclusive gate protects playback/download; subscription does not unlock PPV; refund revokes', async () => {
  await service.setOffer(actors.creator, video.id, '12.50', true);
  const preview = await fetch(base + '/videos/' + video.id + '/thumbnail');
  assert.equal(preview.status, 200);
  const previewData = await preview.json();
  assert.ok(previewData.thumbnail);
  assert.equal(previewData.url, undefined);
  assert.equal(
    (await fetch(base + '/videos/' + video.id + '/playback')).status,
    402,
  );
  assert.equal(
    (await fetch(base + '/videos/' + video.id + '/download')).status,
    402,
  );
  await verifiedPayment(purchase('subscription'));
  await assert.rejects(
    () => access.assertVideoAccess(video, actors.buyer),
    (e) => e.status === 402,
  );
  await assert.rejects(
    () =>
      service.purchase(
        actors.buyer,
        purchase('video', { videoId: video.id, amount: '1.00' }),
      ),
    (e) => e.status === 409,
  );
  const row = await verifiedPayment(
    purchase('video', { videoId: video.id, amount: '12.50' }),
  );
  await access.assertVideoAccess(video, actors.buyer);
  await access.assertVideoAccess(video, actors.creator);
  await service.setOffer(actors.creator, video.id, '14.00', false);
  await assert.rejects(
    () => access.assertVideoAccess(video, actors.other),
    (e) => e.status === 402,
  );
  await recheck(row, '4');
  await recheck(row, '4');
  await assert.rejects(
    () => access.assertVideoAccess(video, actors.buyer),
    (e) => e.status === 402,
  );
  assert.equal(
    await db.billingJournal.count({ where: { operationId: row.id } }),
    2,
  );
});
test('database rejects unbalanced journals and modification of sealed financial records', async () => {
  const row = await db.billingOperation.findFirstOrThrow({
    where: { status: 'paid' },
  });
  await assert.rejects(() =>
    db.$transaction(async (tx) => {
      const invalid = await tx.billingJournal.create({
        data: {
          operationId: row.id,
          externalKey: 'bad:' + randomUUID(),
          sealed: false,
          entries: {
            create: [
              { account: 'test', amountMinor: 1n },
              { account: 'other', amountMinor: 1n },
            ],
          },
        },
      });
      await tx.billingJournal.update({
        where: { id: invalid.id },
        data: { sealed: true },
      });
    }),
  );
  const entry = await db.billingEntry.findFirstOrThrow();
  await assert.rejects(() =>
    db.billingEntry.update({
      where: { id: entry.id },
      data: { amountMinor: 1n },
    }),
  );
  const audit = await db.billingAudit.findFirstOrThrow();
  await assert.rejects(() =>
    db.billingAudit.delete({ where: { id: audit.id } }),
  );
});
test('both 48h delays, one-time contextual MFA, independent checker and concurrent reservations', async () => {
  const row = await verifiedPayment(
    purchase('tip', { creatorId: profiles.creator.id, amount: '1000.00' }),
  );
  const dest = await service.destination(actors.creator, '243810000001');
  await assert.rejects(
    () =>
      service.verifyDestination(
        { ...actors.creator, role: 'admin' },
        dest.id,
        'verified-test-evidence',
      ),
    (e) => e.status === 403,
  );
  await service.verifyDestination(
    actors.admin,
    dest.id,
    'verified-test-evidence',
  );
  const q = await service.quote(actors.creator, {
    idempotencyKey: randomUUID(),
    amount: '500.00',
    destinationId: dest.id,
  });
  proofs.set('proof-not-yet-mature', {
    subject: actors.creator.subject,
    contextHash: q.contextHash,
  });
  await assert.rejects(
    () =>
      service.requestWithdrawal(actors.creator, q.id, 'proof-not-yet-mature'),
    (e) => e.status === 409,
  );
  assert.ok(proofs.has('proof-not-yet-mature'));
  await db.billingOperation.update({
    where: { id: row.id },
    data: { availableAt: new Date(Date.now() - 1) },
  });
  proofs.set('proof-wrong-context', {
    subject: actors.creator.subject,
    contextHash: 'wrong',
  });
  await assert.rejects(() =>
    service.requestWithdrawal(actors.creator, q.id, 'proof-wrong-context'),
  );
  const q2 = await service.quote(actors.creator, {
    idempotencyKey: randomUUID(),
    amount: '500.00',
    destinationId: dest.id,
  });
  for (const x of [q, q2])
    proofs.set('proof-' + x.id, {
      subject: actors.creator.subject,
      contextHash: x.contextHash,
    });
  const results = await Promise.allSettled(
    [q, q2].map((x) =>
      service.requestWithdrawal(actors.creator, x.id, 'proof-' + x.id),
    ),
  );
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  const requested = results.find((r) => r.status === 'fulfilled').value;
  assert.ok(
    new Date(requested.executeAfter).getTime() >= Date.now() + DELAY - 3000,
  );
  const start = sends;
  await assert.rejects(
    () => service.approvePayout(actors.admin, requested.id),
    (e) => e.status === 409,
  );
  assert.equal(sends, start);
  await db.billingOperation.update({
    where: { id: requested.id },
    data: { executeAfter: new Date(Date.now() - 1) },
  });
  actors.creator.disabled = true;
  await assert.rejects(
    () => service.approvePayout(actors.checker, requested.id),
    (e) => e.status === 409,
  );
  assert.equal(sends, start);
  actors.creator.disabled = false;
  const paid = await service.approvePayout(actors.checker, requested.id);
  assert.equal(paid.status, 'pending');
  assert.equal(sends, start + 1);
  await assert.rejects(
    () => service.approvePayout(actors.admin, requested.id),
    (e) => e.status === 409,
  );
  await assert.rejects(
    () => service.cancel(actors.creator, requested.id),
    (e) => e.status === 409,
  );
  const stored = await db.billingOperation.findUniqueOrThrow({
    where: { id: requested.id },
  });
  await recheck(stored, '0');
  const summary = await service.summary(actors.creator);
  assert.equal(summary.wallet.reservedMinor, '0');
  assert.ok(BigInt(summary.wallet.totalMinor) < 70000n);
});
test('disputes hold mature earnings; provider refund conserves ledger totals', async () => {
  const row = await verifiedPayment(
    purchase('tip', { creatorId: profiles.creator.id, amount: '50.00' }),
  );
  await db.billingOperation.update({
    where: { id: row.id },
    data: { availableAt: new Date(Date.now() - 1) },
  });
  const before = await service.summary(actors.creator);
  const c = await service.dispute(
    actors.buyer,
    row.id,
    'Test de contestation du paiement',
  );
  assert.equal(
    (await service.summary(actors.creator)).wallet.heldMinor,
    '3500',
  );
  await service.resolveCase(
    actors.admin,
    c.id,
    'Clôture documentée de la contestation',
  );
  assert.equal(
    (await service.summary(actors.creator)).wallet.availableMinor,
    before.wallet.availableMinor,
  );
  await recheck(row, '4');
  const rows =
    await db.$queryRaw`SELECT "journalId", SUM("amountMinor") as total FROM "BillingEntry" GROUP BY "journalId"`;
  assert.ok(
    rows.every(
      (r) => r.total === '0' || r.total === 0n || String(r.total) === '0',
    ),
  );
});

test('refund after payout creates a debt and freezes further withdrawals', async () => {
  const source = await db.billingOperation.findFirstOrThrow({
    where: { kind: 'tip', amountMinor: 100000n, status: 'paid' },
  });
  await recheck(source, '4');
  const summary = await service.summary(actors.creator);
  assert.ok(BigInt(summary.wallet.totalMinor) < 0n);
  assert.equal(summary.wallet.availableMinor, '0');
  await assert.rejects(
    () =>
      service.quote(actors.creator, {
        idempotencyKey: randomUUID(),
        amount: '199.99',
        destinationId: summary.destinations[0].id,
      }),
    (e) => e.status === 400,
  );
});
test('disabling sales preserves paid gates; suspension and private visibility still apply', async () => {
  const enabled = service.config.enabled;
  try {
    service.config.enabled = false;
    await assert.rejects(
      () => access.assertVideoAccess(video, actors.other),
      (e) => e.status === 402,
    );
  } finally {
    service.config.enabled = enabled;
  }
  await db.video.update({
    where: { id: video.id },
    data: { visibility: 'private' },
  });
  await assert.rejects(
    () => service.offer(video.id, actors.buyer),
    (e) => e.status === 404,
  );
  await db.video.update({
    where: { id: video.id },
    data: { visibility: 'public' },
  });
  await db.profile.update({
    where: { id: profiles.buyer.id },
    data: { suspended: true },
  });
  await assert.rejects(
    () => service.purchase(actors.buyer, purchase('subscription')),
    (e) => e.status === 403,
  );
  await db.profile.update({
    where: { id: profiles.buyer.id },
    data: { suspended: false },
  });
  await assert.rejects(
    () => service.financeQueue({ ...actors.admin, authTime: 1 }),
    (e) => e.status === 403,
  );
});
test('immutable economic snapshots and retained accounting after profile deletion', async () => {
  const row = await db.billingOperation.findFirstOrThrow({
    where: { status: 'paid' },
  });
  await assert.rejects(() =>
    db.billingOperation.update({
      where: { id: row.id },
      data: { commissionMinor: 0n, netMinor: row.amountMinor },
    }),
  );
  const { ProfilesService } = require('../dist/profiles/profiles.service.js');
  const before = await db.billingJournal.count();
  await app.get(ProfilesService).remove(actors.other);
  assert.equal(await db.billingJournal.count(), before);
  assert.equal(
    await db.billingGrant.count({
      where: { ownerKey: ownerKey(actors.other), revokedAt: null },
    }),
    0,
  );
  await db.profile.create({
    data: {
      issuer,
      subject: actors.other.subject,
      username: 'bill_other_recreated',
      displayName: 'Recreated',
    },
  });
  assert.equal((await service.summary(actors.other)).adFree, false);
});

test('manual subscription renewal extends calendar coverage; refund does not activate a future grant early', async () => {
  const first = await db.billingGrant.findFirstOrThrow({
    where: {
      ownerKey: ownerKey(actors.buyer),
      kind: 'subscription',
      revokedAt: null,
    },
    orderBy: { startsAt: 'asc' },
  });
  const renewal = await verifiedPayment(purchase('subscription'));
  const second = await db.billingGrant.findUniqueOrThrow({
    where: { operationId: renewal.id },
  });
  assert.equal(second.startsAt.toISOString(), first.endsAt.toISOString());
  assert.equal(
    (await service.summary(actors.buyer)).adFreeUntil.toISOString(),
    second.endsAt.toISOString(),
  );
  const firstPayment = await db.billingOperation.findUniqueOrThrow({
    where: { id: first.operationId },
  });
  await recheck(firstPayment, '4');
  assert.equal((await service.summary(actors.buyer)).adFree, false);
  assert.equal(
    (await db.billingGrant.findUniqueOrThrow({ where: { id: second.id } }))
      .revokedAt,
    null,
  );
});
