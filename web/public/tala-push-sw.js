/* Generic lock-screen text; notification details are loaded after authentication. */
self.addEventListener('push', event => {
  let data; try { data = event.data?.json(); } catch { return; }
  if (!/^[a-f0-9-]{36}$/i.test(data?.notificationId || '')) return;
  event.waitUntil(self.registration.showNotification('TALA', { body: 'Une nouvelle activité vous attend.', tag: 'tala-' + data.notificationId, data: { id: data.notificationId } }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const id = event.notification.data?.id;
  if (!/^[a-f0-9-]{36}$/i.test(id || '')) return;
  const url = new URL('/compte?onglet=notifications&notification=' + id, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = windows.find(item => new URL(item.url).origin === self.location.origin);
    if (client) { await client.navigate(url); await client.focus(); }
    else await self.clients.openWindow(url);
  })());
});
