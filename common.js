/* 強化指定事業システム 共通の部品（保護者ポータル・指導者ポータル）ES5 */

// GASのウェブアプリURL（デプロイしたら書き換える）
var GAS_URL = 'https://script.google.com/macros/s/AKfycbwJRSaGVqY8R0vrW9dNSEaJopiaOQKc8K4q7sPldLWNuJnSiQf0b5692hJCPftlQchO/exec';

var NET_ERROR = '送れませんでした。電波のよい所でもう一度押してください。';
var WEEK = ['日', '月', '火', '水', '木', '金', '土'];

function $(id) { return document.getElementById(id); }

function store(key, val) {
  try {
    if (val === undefined) return localStorage.getItem(key);
    if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val);
  } catch (e) { return null; }
  return null;
}
function storeJson(key, obj) {
  if (obj === undefined) { try { return JSON.parse(store(key) || 'null'); } catch (e) { return null; } }
  store(key, JSON.stringify(obj));
  return null;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function linkify(s) {
  return esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
}

// サーバーへの問い合わせ。失敗の err.offline は通信の失敗、err.auth は端末の登録が無効
function apiCall(action, data, key) {
  data = data || {};
  data.portalUrl = location.origin + location.pathname;
  var body = JSON.stringify({ action: action, key: key || '', data: data });
  return fetch(GAS_URL, { method: 'POST', body: body }).catch(function () {
    var e = new Error(NET_ERROR); e.offline = true; throw e;
  }).then(function (res) {
    if (!res.ok) { var e = new Error(NET_ERROR); e.offline = true; throw e; }
    return res.json();
  }).then(function (j) {
    if (!j.ok) {
      var e = new Error(j.error && j.error.message ? j.error.message : 'うまく処理できませんでした。もう一度お試しください。');
      e.code = j.error && j.error.code;
      e.auth = /登録が解除|まだ登録されていません|利用が止められて/.test(e.message);
      throw e;
    }
    return j.data;
  });
}

// 「12月11日（金）16:40」。今日と昨日は「今日 16:40」「昨日 16:40」
function parseTime(s) {
  var m = /^(\d{4})\/(\d{2})\/(\d{2})(?: (\d{2}):(\d{2}))?/.exec(s || '');
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
}
function fmtTime(s) {
  var d = parseTime(s);
  if (!d) return '';
  var hm = d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  var now = new Date();
  var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (day === t0) return '今日 ' + hm;
  if (day === t0 - 86400000) return '昨日 ' + hm;
  return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + WEEK[d.getDay()] + '）' + hm;
}
function fmtDate(s) {
  var d = parseTime(s);
  if (!d) return '';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + WEEK[d.getDay()] + '）';
}
function withinDays(s, n) {
  var d = parseTime(s);
  return d ? (new Date().getTime() - d.getTime()) < n * 86400000 : false;
}

var toastTimer = null;
function toast(msg, isErr) {
  var t = $('toast');
  t.textContent = msg;
  t.className = 'toast' + (isErr ? ' error' : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.hidden = true; }, isErr ? 5000 : 2000);
}

// 0.5秒以上かかる処理は、ボタンを「送信中…」にして二度押しを防ぐ
function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.setAttribute('data-label', btn.textContent); btn.disabled = true; btn.textContent = label || '送信中…'; }
  else { btn.disabled = false; if (btn.getAttribute('data-label')) btn.textContent = btn.getAttribute('data-label'); }
}

var MODAL_ACTS = [];
function openModal(title, html, buttons) {
  MODAL_ACTS = buttons || [];
  var b = '';
  for (var i = 0; i < MODAL_ACTS.length; i++) {
    b += '<button class="btn ' + (MODAL_ACTS[i].cls || 'btn-ghost') + '" id="mbtn' + i + '" onclick="modalAct(' + i + ')">' + esc(MODAL_ACTS[i].label) + '</button>';
  }
  $('modalRoot').innerHTML = '<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal" role="dialog" aria-modal="true">' +
    (title ? '<h3>' + esc(title) + '</h3>' : '') + html + '<div class="err" id="modalErr"></div>' +
    (b ? '<div class="btn-row" style="margin-top:16px">' + b + '</div>' : '') + '</div></div>';
}
function closeModal() { $('modalRoot').innerHTML = ''; MODAL_ACTS = []; }
function modalAct(i) {
  var a = MODAL_ACTS[i];
  if (!a) return;
  if (!a.fn) { closeModal(); return; }
  a.fn($('mbtn' + i));
}
function modalError(msg) { var e = $('modalErr'); if (e) e.textContent = msg; }

function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
}
function deviceLabel() {
  var ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android' : 'タブレット';
  return 'パソコン';
}

/* ===== 通知（Firebase） ===== */
var MESSAGING = null;
function pushConfigured() {
  return typeof PUSH_CONFIG !== 'undefined' && PUSH_CONFIG.firebase && PUSH_CONFIG.firebase.apiKey && PUSH_CONFIG.vapidKey && typeof firebase !== 'undefined';
}
function pushCapable() {
  return pushConfigured() && ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
}
function swRegister() {
  if (!('serviceWorker' in navigator)) return Promise.reject(new Error('この端末では通知を使えません。'));
  return navigator.serviceWorker.register('firebase-messaging-sw.js');
}
function messaging(onForeground) {
  if (!MESSAGING) {
    if (!firebase.apps.length) firebase.initializeApp(PUSH_CONFIG.firebase);
    MESSAGING = firebase.messaging();
    MESSAGING.onMessage(function (p) { if (onForeground) onForeground(p); });
  }
  return MESSAGING;
}
function askPermission() {
  return new Promise(function (resolve) {
    var r = Notification.requestPermission(function (p) { resolve(p); });
    if (r && r.then) r.then(resolve);
  });
}
// 通知の許可をもらい、送り先の情報（トークン）を返す
function getPushToken(onForeground) {
  return askPermission().then(function (p) {
    if (p !== 'granted') throw new Error('通知が許可されませんでした。');
    return swRegister();
  }).then(function (reg) {
    return messaging(onForeground).getToken({ vapidKey: PUSH_CONFIG.vapidKey, serviceWorkerRegistration: reg });
  }).then(function (t) {
    if (!t) throw new Error('通知の設定ができませんでした。');
    return t;
  });
}
// 許可済みなら黙ってトークンを取り直す（時々変わるため）
function refreshPushToken(onForeground) {
  if (!pushCapable() || Notification.permission !== 'granted') return Promise.resolve('');
  return swRegister().then(function (reg) {
    return messaging(onForeground).getToken({ vapidKey: PUSH_CONFIG.vapidKey, serviceWorkerRegistration: reg });
  }).catch(function () { return ''; });
}

/* ===== QRの読み取り（画面の中でカメラを使う） ===== */
var SCAN = null;
function startScan(videoEl, onCode, onError) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof jsQR === 'undefined') {
    onError('この端末ではカメラで読めません。カードのコードを入れてください。');
    return;
  }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(function (stream) {
    videoEl.srcObject = stream;
    videoEl.setAttribute('playsinline', 'true');
    videoEl.play();
    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d');
    SCAN = { stream: stream, timer: null };
    var tick = function () {
      if (!SCAN) return;
      if (videoEl.readyState === videoEl.HAVE_ENOUGH_DATA) {
        var w = videoEl.videoWidth, h = videoEl.videoHeight, s = Math.min(1, 640 / Math.max(w, h));
        canvas.width = Math.round(w * s); canvas.height = Math.round(h * s);
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var hit = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (hit && hit.data) {
          var m = /[?&]code=([A-Za-z0-9-]+)/.exec(hit.data);
          var code = m ? m[1] : (/^[A-Za-z0-9-]{8,9}$/.test(hit.data) ? hit.data : '');
          if (code) { stopScan(); onCode(code); return; }
        }
      }
      SCAN.timer = setTimeout(tick, 250);
    };
    tick();
  }).catch(function () {
    onError('カメラを使えませんでした。カメラの使用を許可するか、カードのコードを入れてください。');
  });
}
function stopScan() {
  if (!SCAN) return;
  clearTimeout(SCAN.timer);
  try { SCAN.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* 止まっていればよい */ }
  SCAN = null;
}

function codeFormat(v) {
  v = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return v.length > 4 ? v.slice(0, 4) + '-' + v.slice(4) : v;
}

// 下部メニューのアイコン（線画）
var ICONS = {
  msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H8l-4 4z"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
  event: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-8-8 18-2-8z"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>'
};
