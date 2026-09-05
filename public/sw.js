/**
 * School-Connect service worker.
 *
 * Handles remote Web Push payloads (when a push backend is later wired up via
 * VAPID keys) and notification click focus. The app's day-to-day reminders use
 * local (in-page) notifications (see src/services/notificationService.ts), so
 * this SW is safe to register now and degrades gracefully when no push server
 * exists — push events simply never arrive.
 */

/* eslint-disable no-restricted-globals */
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Show a notification from a push payload ({ title, body, url, tag }).
self.addEventListener('push', (event) => {
  let data = { title: 'School-Connect', body: 'You have a new update.', url: '/', tag: 'sc-push' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: '/login-illustration.png',
      badge: '/login-illustration.png',
      data: { url: data.url || '/' },
    })
  );
});

// Focus an open tab (or open one) when a notification is clicked.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ('focus' in client) {
            client.navigate(target);
            return client.focus();
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(target);
      })
  );
});
