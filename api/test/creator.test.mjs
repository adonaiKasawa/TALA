import 'dotenv/config';
import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
const require = createRequire(import.meta.url),
  { createApiApp } = require('../dist/app.factory.js'),
  { Database } = require('../dist/database/database.service.js');
let app,
  db,
  jwks,
  base,
  profiles = {},
  tokens = {},
  short,
  long;
const prefix = 'creator_' + randomBytes(4).toString('hex');
async function api(path, method = 'GET', body, token = tokens.alice) {
  return fetch(base + path, {
    method,
    headers: {
      ...(token ? { authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
const overview = async (token = tokens.alice) =>
  (await api('/me/creator/overview?days=7', 'GET', undefined, token)).json();
before(async () => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MEDIA_ENABLED: 'true',
    MEDIA_DRIVER: 'local',
    MEDIA_QUEUE_DRIVER: 'postgres',
    PUSH_WEB_ENABLED: 'false',
    PUSH_FCM_ENABLED: 'false',
  });
  const pair = await generateKeyPair('RS256'),
    key = {
      ...(await exportJWK(pair.publicKey)),
      kid: prefix,
      alg: 'RS256',
      use: 'sig',
    };
  jwks = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ keys: [key] }));
  });
  await new Promise((done) => jwks.listen(0, '127.0.0.1', done));
  const issuer = (process.env.OIDC_ISSUER =
    'http://127.0.0.1:' + jwks.address().port);
  app = await createApiApp();
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  db = app.get(Database);
  for (const name of ['alice', 'bob', 'carol']) {
    profiles[name] = await db.profile.create({
      data: {
        issuer,
        subject: prefix + name,
        username: prefix + name,
        displayName: name,
      },
    });
    tokens[name] = await new SignJWT({
      client_id: prefix,
      role: 'creator',
      scope: 'tala.api',
      sid: prefix,
      gid: prefix,
    })
      .setProtectedHeader({ alg: 'RS256', typ: 'at+jwt', kid: prefix })
      .setIssuer(issuer)
      .setSubject(prefix + name)
      .setAudience('urn:tala:api')
      .setIssuedAt()
      .setExpirationTime('30m')
      .sign(pair.privateKey);
  }
  for (const kind of ['short', 'long']) {
    const row = await db.video.create({
      data: {
        issuer,
        subject: prefix + 'alice',
        profileId: profiles.alice.id,
        title: kind + ' de validation',
        kind,
        duration: kind === 'long' ? 120 : 20,
        status: 'published',
        visibility: 'public',
        driver: 'local',
        expectedBytes: 1024,
        expiresAt: new Date(Date.now() + 86400000),
      },
    });
    if (kind === 'short') short = row;
    else long = row;
  }
});
beforeEach(async () => {
  await db.rateBucket.deleteMany({});
});
after(async () => {
  await app?.close();
  if (jwks) await new Promise((done) => jwks.close(done));
});
test('espace personnel : aucune donnée invité, aucun paramètre de destinataire ni montant financier inventé', async () => {
  assert.equal(
    (await api('/me/creator/overview', 'GET', undefined, '')).status,
    401,
  );
  assert.equal(
    (await api('/me/creator/overview?creatorId=' + profiles.bob.id)).status,
    400,
  );
  assert.equal((await api('/me/creator/overview?days=365')).status, 400);
  const me = await overview();
  assert.equal(me.totals.videos, 2);
  assert.equal(me.formats.short.videos, 1);
  assert.equal(me.formats.long.videos, 1);
  assert.equal(me.series.length, 7);
  assert.equal(me.period.timeZone, 'UTC');
  assert.ok(me.period.trackingStartedAt);
  assert.equal(me.monetization.available, false);
  assert.equal(me.monetization.availableBalance, null);
  assert.equal(me.moderation.available, false);
  assert.equal((await overview(tokens.bob)).totals.videos, 0);
});
test('mesures durables : deltas acceptés, vue unique par impression, sauts exclus et historique effaçable', async () => {
  const session = randomUUID();
  assert.equal(
    (
      await api(
        '/watch/impressions',
        'POST',
        { id: session, videoId: long.id, surface: 'long' },
        tokens.bob,
      )
    ).status,
    201,
  );
  await db.watchSession.update({
    where: { id: session },
    data: { createdAt: new Date(Date.now() - 20000) },
  });
  for (const body of [
    { sequence: 1, event: 'seek', watchedMs: 0, positionMs: 30000 },
    { sequence: 2, event: 'progress', watchedMs: 3000, positionMs: 33000 },
    { sequence: 2, event: 'progress', watchedMs: 3000, positionMs: 33000 },
    { sequence: 3, event: 'progress', watchedMs: 5000, positionMs: 35000 },
  ])
    assert.equal(
      (await api('/watch/' + session, 'PUT', body, tokens.bob)).status,
      200,
    );
  const stats = await overview();
  assert.equal(stats.totals.views, 1);
  assert.equal(stats.totals.watchSeconds, 5);
  assert.equal(stats.totals.lifetimeViews, 1);
  assert.equal(stats.formats.long.views, 1);
  assert.equal(stats.formats.short.views, 0);
  await api('/me/history', 'DELETE', undefined, tokens.bob);
  assert.equal(await db.watchSession.count({ where: { id: session } }), 0);
  assert.equal((await overview()).totals.watchSeconds, 5);
  assert.equal(JSON.stringify(stats).includes(profiles.bob.id), false);
  const oldDay = new Date();
  oldDay.setUTCHours(0, 0, 0, 0);
  oldDay.setUTCDate(oldDay.getUTCDate() - 10);
  await db.creatorVideoDay.create({
    data: {
      creatorId: profiles.alice.id,
      videoId: short.id,
      day: oldDay,
      views: 2,
      watchedMs: 6000n,
    },
  });
  await db.video.update({ where: { id: short.id }, data: { viewCount: 2 } });
  assert.equal((await overview()).totals.views, 1);
  const month = await (await api('/me/creator/overview?days=28')).json();
  assert.equal(month.totals.views, 3);
  assert.equal(month.totals.watchSeconds, 11);
  assert.equal(month.formats.short.views, 2);
});
test('abonnés gagnés : répétitions dédupliquées, désabonnement conservé et demandes privées comptées après acceptation', async () => {
  const path = '/creators/' + profiles.alice.username + '/relations/follow';
  for (let i = 0; i < 3; i++)
    assert.equal((await api(path, 'PUT', undefined, tokens.bob)).status, 200);
  assert.equal(
    await db.creatorAcquisition.count({
      where: { creatorId: profiles.alice.id },
    }),
    1,
  );
  await api(path, 'DELETE', undefined, tokens.bob);
  assert.equal((await overview()).totals.followers, 0);
  assert.equal((await overview()).totals.followersGained, 1);
  await api(path, 'PUT', undefined, tokens.bob);
  assert.equal((await overview()).totals.followersGained, 1);
  await db.profile.update({
    where: { id: profiles.alice.id },
    data: { isPrivate: true },
  });
  await api(path, 'PUT', undefined, tokens.carol);
  assert.equal((await overview()).totals.followersGained, 1);
  assert.equal(
    (
      await api('/me/follow-requests/' + profiles.carol.id, 'PUT', {
        accept: true,
      })
    ).status,
    200,
  );
  assert.equal((await overview()).totals.followersGained, 2);
});
test('bibliothèque paginée : filtres, curseur lié au compte et mutations réservées au propriétaire', async () => {
  const owner = {
    issuer: profiles.alice.issuer,
    subject: profiles.alice.subject,
    profileId: profiles.alice.id,
  };
  await db.video.createMany({
    data: Array.from({ length: 24 }, (_, i) => ({
      ...owner,
      id: randomUUID(),
      title: 'Brouillon ' + i,
      kind: 'short',
      status: 'draft',
      driver: 'local',
      expectedBytes: 1024,
      expiresAt: new Date(Date.now() + 86400000),
    })),
  });
  const first = await (await api('/me/creator/videos?status=drafts')).json();
  assert.equal(first.items.length, 20);
  assert.equal(first.total, 24);
  assert.ok(first.nextCursor);
  const second = await (
    await api(
      '/me/creator/videos?status=drafts&cursor=' +
        encodeURIComponent(first.nextCursor),
    )
  ).json();
  assert.equal(second.items.length, 4);
  assert.equal(
    new Set([...first.items, ...second.items].map((row) => row.id)).size,
    24,
  );
  assert.equal(
    (
      await api(
        '/me/creator/videos?status=drafts&cursor=' +
          encodeURIComponent(first.nextCursor),
        'GET',
        undefined,
        tokens.bob,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await api(
        '/me/creator/videos?status=published&cursor=' +
          encodeURIComponent(first.nextCursor),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await api(
        '/videos/' + short.id,
        'PATCH',
        { title: 'Vol de titre' },
        tokens.bob,
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await api('/videos/' + short.id, 'PATCH', {
        title: 'Titre corrigé',
        visibility: 'private',
      })
    ).status,
    200,
  );
  const filtered = await (
    await api('/me/creator/videos?q=corrig%C3%A9&kind=short')
  ).json();
  assert.equal(filtered.items.length, 1);
  assert.equal(filtered.items[0].visibility, 'private');
  await api('/videos/' + short.id, 'DELETE');
  assert.ok(
    !(await (await api('/me/creator/videos')).json()).items.some(
      (row) => row.id === short.id,
    ),
  );
  assert.equal((await overview()).statuses.published, 1);
});
test('commentaires créateur : propriété, pagination, filtres, épingle unique et suppression des réponses', async () => {
  const comments = await db.videoComment.createManyAndReturn({ data: Array.from({ length: 23 }, (_, index) => ({ videoId: long.id, profileId: profiles.bob.id, text: 'Question créateur ' + index })) });
  const first = await (await api('/me/creator/comments')).json();
  assert.equal(first.items.length, 20); assert.ok(first.nextCursor);
  assert.equal(first.items[0].author.issuer, undefined);
  assert.equal((await api('/me/creator/comments', 'GET', undefined, '')).status, 401);
  assert.equal((await (await api('/me/creator/comments', 'GET', undefined, tokens.bob)).json()).items.length, 0);
  assert.equal((await api('/me/creator/comments?owner=' + profiles.alice.id)).status, 400);
  assert.equal((await api('/me/creator/comments?cursor=' + encodeURIComponent(first.nextCursor), 'GET', undefined, tokens.bob)).status, 400);
  const second = await (await api('/me/creator/comments?cursor=' + encodeURIComponent(first.nextCursor))).json();
  assert.equal(new Set([...first.items, ...second.items].map(row => row.id)).size, 23);
  for (const row of comments.slice(0, 2)) assert.equal((await api('/me/creator/comments/' + row.id, 'PUT', { pinned: true })).status, 200);
  assert.equal(await db.videoComment.count({ where: { videoId: long.id, pinned: true } }), 1);
  assert.equal((await (await api('/me/creator/comments?filter=pinned')).json()).items[0].id, comments[1].id);
  assert.equal((await api('/me/creator/comments/' + comments[0].id, 'DELETE', undefined, tokens.bob)).status, 404);
  await api('/creators/' + profiles.bob.username + '/relations/restrict', 'PUT');
  const restricted = await (await api('/me/creator/comments?filter=restricted&q=Question')).json();
  assert.ok(restricted.items.length); assert.ok(restricted.items.every(row => row.restricted));
  const reply = await db.videoComment.create({ data: { videoId: long.id, profileId: profiles.carol.id, parentId: comments[0].id, text: 'Réponse' } });
  assert.equal((await api('/me/creator/comments/' + comments[0].id, 'DELETE')).status, 200);
  assert.equal(await db.videoComment.findUnique({ where: { id: reply.id } }), null);
  assert.equal((await api('/me/creator/comments/' + comments[0].id, 'PUT', { pinned: true })).status, 404);
  await api('/creators/' + profiles.bob.username + '/relations/restrict', 'DELETE');
});
test('suppression du profil : purge des acquisitions et agrégats ; aucune identité spectateur persistée dans les totaux', async () => {
  assert.ok(
    await db.creatorVideoDay.count({ where: { creatorId: profiles.alice.id } }),
  );
  await db.profile.delete({ where: { id: profiles.alice.id } });
  assert.equal(
    await db.creatorVideoDay.count({ where: { creatorId: profiles.alice.id } }),
    0,
  );
  assert.equal(
    await db.creatorAcquisition.count({
      where: { creatorId: profiles.alice.id },
    }),
    0,
  );
  assert.equal((await api('/me/creator/overview')).status, 401);
});
