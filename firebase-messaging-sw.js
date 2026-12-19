/*
 * 通知を受け取るための裏方（サービスワーカー）。index.html・staff.html と同じフォルダに置く。
 * 通知の表示とタップしたときのページ表示は Firebase が行う。
 * 画面の部品は、電波がないときのために端末に残す（ネットを先に見て、つながらないときだけ残したものを使う）。
 */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
importScripts('push-config.js');

if (PUSH_CONFIG.firebase.apiKey) {
  firebase.initializeApp(PUSH_CONFIG.firebase);
  firebase.messaging();
}

var SHELL = 'icgr-shell-v1';

// アイコンの右上の数字。通知が届くたびに１つ増やす。アプリを開くと、画面が正しい数に直す
self.addEventListener('push', function (e) {
  if (!self.navigator || !self.navigator.setAppBadge) return;
  e.waitUntil(caches.open('icgr-badge').then(function (c) {
    return c.match('/__badge').then(function (r) { return r ? r.text() : '0'; }).then(function (t) {
      var n = (parseInt(t, 10) || 0) + 1;
      return c.put('/__badge', new Response(String(n))).then(function () { return self.navigator.setAppBadge(n); });
    });
  }).catch(function () { /* 対応していない端末 */ }));
});

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // GASやFirebaseへの通信は触らない
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(SHELL).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true });
  }));
});
