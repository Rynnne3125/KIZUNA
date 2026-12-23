/* Firebase Cloud Messaging Background Service Worker for KIZUNA */
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

try {
  const params = new URL(self.location.href).searchParams;
  const apiKey = params.get('apiKey') || '';
  const projectId = params.get('projectId') || '';
  const messagingSenderId = params.get('messagingSenderId') || '';
  const appId = params.get('appId') || '';
  const authDomain = params.get('authDomain') || '';

  if (apiKey && projectId && messagingSenderId && appId) {
    firebase.initializeApp({
      apiKey,
      authDomain,
      projectId,
      messagingSenderId,
      appId
    });

    const messaging = firebase.messaging();
    messaging.onBackgroundMessage(function (payload) {
      const title =
        (payload && payload.notification && payload.notification.title) ||
        (payload && payload.data && payload.data.title) ||
        'KIZUNA - Thông báo mới';
      const body =
        (payload && payload.notification && payload.notification.body) ||
        (payload && payload.data && payload.data.message) ||
        '';
      const path = (payload && payload.data && payload.data.path) || '/roadmap';

      self.registration.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        data: { path }
      });
    });
  }
} catch (err) {
  // Non-fatal: SW stays idle if query params are absent
}

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetPath = (event.notification && event.notification.data && event.notification.data.path) || '/';
  const targetUrl = targetPath.startsWith('http') ? targetPath : new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
