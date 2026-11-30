import 'dotenv/config';
import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
const require = createRequire(import.meta.url);
const { createApiApp } = require('../dist/app.factory.js');
const { Database } = require('../dist/database/database.service.js');
const { PushConfig } = require('../dist/notifications/push-config.service.js');
const { PushTransport, DeliveryError } = require('../dist/notifications/push-transport.service.js');
const { PushWorker } = require('../dist/notifications/push-worker.service.js');
const webpush = require('web-push');
if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname)) throw Error('PostgreSQL local requis.');
let app, db, jwks, base, profiles, tokens, video, worker, sends = 0, failOnce = false;
const fixture = 'notify_' + randomBytes(5).toString('hex');
async function api(path, method = 'GET', body, token = tokens.bob) {
  const response = await fetch(base + path, { method, headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return response;
}
before(async () => {
  Object.assign(process.env, { NODE_ENV: 'test', MEDIA_ENABLED: 'true', MEDIA_DRIVER: 'local', MEDIA_QUEUE_DRIVER: 'postgres', PUSH_WEB_ENABLED: 'false', PUSH_FCM_ENABLED: 'false' });
  const pair = await generateKeyPair('RS256'), key = { ...await exportJWK(pair.publicKey), kid: fixture, alg: 'RS256', use: 'sig' };
  jwks = createServer((_req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ keys: [key] })); });
  await new Promise(resolve => jwks.listen(0, '127.0.0.1', resolve));
  const issuer = process.env.OIDC_ISSUER = 'http://127.0.0.1:' + jwks.address().port;
  app = await createApiApp(); await app.listen(0, '127.0.0.1'); base = await app.getUrl() + '/api/v1'; db = app.get(Database);
  profiles = {}; tokens = {};
  for (const name of ['alice', 'bob', 'carol']) {
    profiles[name] = await db.profile.create({ data: { issuer, subject: name, username: fixture + name, displayName: name } });
    tokens[name] = await new SignJWT({ client_id: fixture, scope: 'tala.api', sid: fixture, gid: fixture }).setProtectedHeader({ alg: 'RS256', typ: 'at+jwt', kid: fixture }).setIssuer(issuer).setSubject(name).setAudience('urn:tala:api').setIssuedAt().setExpirationTime('20m').sign(pair.privateKey);
  }
  video = await db.video.create({ data: { issuer, subject: 'alice', profileId: profiles.alice.id, title: 'Vidéo longue réelle dans le contrat', kind: 'long', duration: 120, driver: 'local', status: 'published', visibility: 'public', expectedBytes: 100, expiresAt: new Date(Date.now() + 86400000) } });
  Object.assign(app.get(PushConfig), { web: true, keys: { encryptionKey: randomBytes(32).toString('hex'), ...webpush.generateVAPIDKeys(), subject: 'mailto:local@example.test' } });
  app.get(PushTransport).send = async () => { sends++; if (failOnce) { failOnce = false; throw new DeliveryError('TEST_RETRY'); } };
  worker = app.get(PushWorker);
});
beforeEach(async () => { await db.rateBucket.deleteMany({}); });
after(async () => { await app?.close(); if (jwks) await new Promise(resolve => jwks.close(resolve)); });

test('la reprise appartient au spectateur ; les sauts ne créent pas de vues', async () => {
  assert.equal((await api(`/me/playback/${video.id}`, 'GET', undefined, '')).status, 401);
  const id = randomUUID(); assert.equal((await api('/watch/impressions', 'POST', { id, videoId: video.id, surface: 'long' })).status, 201);
  assert.equal((await api('/watch/' + id, 'PUT', { sequence: 1, event: 'seek', watchedMs: 0, positionMs: 15000 })).status, 200);
  assert.equal((await (await api(`/videos/${video.id}/playback`)).json()).resumePositionMs, 15000);
  assert.equal((await (await api(`/videos/${video.id}/playback`, 'GET', undefined, tokens.alice)).json()).resumePositionMs, 0);
  assert.equal((await (await api(`/videos/${video.id}/playback`, 'GET', undefined, '')).json()).resumePositionMs, 0);
  assert.equal((await db.video.findUnique({ where: { id: video.id } })).viewCount, 0);
  assert.equal((await api(`/me/playback/${video.id}`, 'PUT', { positionMs: 999999 })).status, 400);
  await db.video.update({ where: { id: video.id }, data: { visibility: 'unlisted' } });
  assert.ok(!(await (await api('/feed?kind=long')).json()).items.some(item => item.id === video.id));
  assert.equal((await (await api('/feed?kind=long&video=' + video.id)).json()).items[0]?.id, video.id);
});
test('abonnement idempotent, jeton chiffré et livraison durable avec reprise sans double prise de bail', async () => {
  const keys = webpush.generateVAPIDKeys();
  const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/' + fixture, keys: { p256dh: keys.publicKey, auth: randomBytes(16).toString('base64url') } };
  const registered = await api('/me/push-devices', 'PUT', { transport: 'web', platform: 'web', subscription }); assert.equal(registered.status, 200);
  const device = await registered.json(), privateDevice = await db.pushDevice.findUnique({ where: { id: device.id } });
  assert.ok(!privateDevice.secret.includes(subscription.endpoint));
  assert.ok(!JSON.stringify(await (await api('/me/push-devices')).json()).includes('secret'));
  const path = `/creators/${profiles.bob.username}/relations/follow`;
  for (let i = 0; i < 3; i++) assert.equal((await api(path, 'PUT', undefined, tokens.alice)).status, 200);
  assert.equal(await db.notification.count({ where: { recipientId: profiles.bob.id, kind: 'follows' } }), 1);
  failOnce = true; const before = sends; await worker.drainOnce();
  assert.equal(await db.pushDelivery.count({ where: { state: 'pending' } }), 1);
  await db.pushDelivery.updateMany({ where: { state: 'pending' }, data: { nextAttemptAt: new Date(0) } });
  await Promise.all([worker.drainOnce(), worker.drainOnce()]); assert.equal(sends - before, 2);
  assert.equal(await db.pushDelivery.count({ where: { state: 'sent' } }), 1);
});
test('commentaires et mentions : déduplication, lecture privée et suppression en cascade', async () => {
  const result = await api(`/videos/${video.id}/comments`, 'POST', { text: `Bonjour @${profiles.bob.username}. @${profiles.bob.username}` }, tokens.carol); assert.equal(result.status, 201);
  const { id } = await result.json();
  const bob = await (await api('/me/notifications')).json(); assert.equal(bob.items.filter(n => n.commentId === id).length, 1);
  assert.equal(bob.items.find(n => n.commentId === id).kind, 'mentions');
  const alice = await db.notification.findFirst({ where: { recipientId: profiles.alice.id, commentId: id } });
  assert.equal((await api('/me/notifications/' + alice.id + '/read', 'PUT')).status, 404);
  assert.equal((await db.notification.findUnique({ where: { id: alice.id } })).readAt, null);
  assert.equal((await api(`/videos/${video.id}/comments/${id}`, 'DELETE', undefined, tokens.carol)).status, 200);
  assert.equal(await db.notification.count({ where: { commentId: id } }), 0);
});
test('préférences et blocage filtrent aussi les livraisons déjà en attente', async () => {
  assert.equal((await api('/me/notification-settings', 'PUT', { items: [{ kind: 'mentions', inApp: false, push: false }] })).status, 200);
  const reply = await (await api(`/videos/${video.id}/comments`, 'POST', { text: `@${profiles.bob.username} nouveau commentaire` }, tokens.carol)).json();
  assert.equal(await db.notification.count({ where: { recipientId: profiles.bob.id, commentId: reply.id } }), 0);
  // Create an actual pending job before the block, then recheck its rights
  // during delivery rather than trusting the original event's visibility.
  await api(`/creators/${profiles.bob.username}/relations/follow`, 'PUT', undefined, tokens.carol);
  const pending = await db.pushDelivery.findFirst({ where: { state: 'pending', notification: { recipientId: profiles.bob.id, actorId: profiles.carol.id } } });
  assert.ok(pending);
  await api(`/creators/${profiles.carol.username}/relations/block`, 'PUT');
  const countBefore = sends;
  await worker.drainOnce();
  assert.equal(sends, countBefore);
  assert.equal((await db.pushDelivery.findUnique({ where: { id: pending.id } })).state, 'cancelled');
  await api(`/creators/${profiles.alice.username}/relations/block`, 'PUT');
  const page = await (await api('/me/notifications')).json(); assert.ok(!page.items.some(n => n.actor?.username === profiles.alice.username));
  assert.equal((await api(`/me/playback/${video.id}`)).status, 404);
  assert.equal((await api('/feed?kind=long&video=' + video.id)).status, 404);
});

test('pagination privée sans doublons, non-lus, suppression et désactivation globale durable', async () => {
  const data = Array.from({ length: 35 }, (_, index) => ({ recipientId: profiles.bob.id, kind: 'payments', action: 'payment', dedupeKey: fixture + ':billing:' + index }));
  await db.notification.createMany({ data });
  const first = await (await api('/me/notifications')).json();
  assert.equal(first.items.length, 30); assert.ok(first.nextCursor); assert.equal(first.unread, 35);
  const second = await (await api('/me/notifications?cursor=' + encodeURIComponent(first.nextCursor))).json();
  assert.equal(second.items.length, 5);
  assert.equal(new Set([...first.items, ...second.items].map(row => row.id)).size, 35);
  assert.equal((await api('/me/notifications?cursor=' + encodeURIComponent(first.nextCursor), 'GET', undefined, tokens.alice)).status, 400);
  await api('/me/notifications/' + first.items[0].id + '/read', 'PUT');
  assert.equal((await (await api('/me/notifications')).json()).unread, 34);
  await api('/me/notifications/read', 'PUT');
  assert.equal((await (await api('/me/notifications')).json()).unread, 0);
  await api('/me/notifications/' + first.items[0].id, 'DELETE');
  assert.equal((await api('/me/notifications/' + first.items[0].id)).status, 404);
  assert.ok((await (await api('/me/push-devices')).json()).length > 0);
  await api('/me/push-devices', 'DELETE');
  assert.equal((await (await api('/me/push-devices')).json()).length, 0);
  const preferences = await (await api('/me/notification-settings')).json();
  assert.ok(preferences.items.every(item => item.push === false));
  assert.ok(preferences.items.find(item => item.kind === 'comments').inApp);
  await db.profile.delete({ where: { id: profiles.bob.id } });
  assert.equal(await db.notification.count({ where: { recipientId: profiles.bob.id } }), 0);
  assert.equal(await db.playbackProgress.count({ where: { profileId: profiles.bob.id } }), 0);
});
