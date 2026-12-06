/* ══════════════════════════════════════════════════════════════
   별별 탐험대 · 부모님 폰 서비스 워커 (sw.js)
   ══════════════════════════════════════════════════════════════
   - 부모님 폰(parent.html)이 홈 화면에 추가된 앱으로 열렸을 때
     잠금화면·알림 센터에 푸시 알림을 띄운다(Web Push, 표준).
   - 푸시 본문은 send-parent-push Edge Function 이 보낸 JSON
     { title, body, url, tag, kind, at } 이다.
   - 아이폰(iOS 16.4+)은 홈 화면에 추가한 웹 앱 + 알림 허용일 때만
     push 이벤트가 온다. push 를 받으면 반드시 showNotification 을
     불러야 한다(안 부르면 브라우저가 구독을 끊는다).
   ══════════════════════════════════════════════════════════════ */

var SCOPE = self.registration ? self.registration.scope : './';
var ICON = new URL('assets/parent-icon.png?v=20261206-56', SCOPE).href;

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', function (event) {
  var d = event.data || {};
  if (d && d.type === 'SKIP_WAITING') self.skipWaiting();
});

function pick(data) {
  var d = data || {};
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = { body: d }; } }
  return {
    title: String(d.title || '별별 탐험대'),
    body: String(d.body || '부모님 확인이 필요해요.'),
    url: String(d.url || './parent.html'),
    tag: String(d.tag || 'byeol-parent'),
    kind: String(d.kind || '')
  };
}

self.addEventListener('push', function (event) {
  var data = null;
  try { data = event.data ? event.data.json() : null; } catch (e) {
    try { data = { body: event.data ? event.data.text() : '' }; } catch (e2) { data = null; }
  }
  var m = pick(data);
  event.waitUntil(self.registration.showNotification(m.title, {
    body: m.body,
    tag: m.tag,
    renotify: true,
    icon: ICON,
    badge: ICON,
    data: { url: m.url, kind: m.kind },
    /* 같은 종류 알림은 하나로 묶어 부모님이 확인할 때까지 남긴다 */
    requireInteraction: false
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var target = new URL((event.notification.data && event.notification.data.url) || './parent.html', SCOPE).href;
  var hash = (event.notification.data && event.notification.data.kind === 'habit') ? '#call' : '';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf(SCOPE) === 0 && 'focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(target + hash);
    })
  );
});

/* 브라우저가 구독을 새로 만들라고 하면 부모님께 한 번 더 켜 달라고 알린다 */
self.addEventListener('pushsubscriptionchange', function (event) {
  event.waitUntil(
    self.registration.showNotification('🔔 알림을 다시 켜 주세요', {
      body: '부모님 폰의 알림 연결이 새로 필요해요. 별별 탐험대 부모님 화면을 열어 주세요.',
      tag: 'byeol-resub',
      icon: ICON,
      data: { url: './parent.html' }
    })
  );
});
