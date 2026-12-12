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
