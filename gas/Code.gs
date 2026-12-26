/**
 * 強化指定事業システム GAS（第１段階）
 * 設計：「強化指定事業システム 設計図」（2026年12月11日版・12月12日の決定を反映）
 * 規約：ES5（var / function のみ）
 *
 * 初回：setup を実行 → ウェブアプリとしてデプロイ（実行：自分／アクセス：全員）
 * 通知：スクリプトプロパティ FIREBASE_SA にサービスアカウントJSON → checkFirebase → installTriggers
 * デモ：seedDemo でテスト用の家庭・スタッフ・定型文を入れる（deleteDemo で消す）
 * コード変更後：「デプロイを管理」→「新しいバージョン」
 */

var TZ = 'Asia/Tokyo';
var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ０とO、１とIは使わない
var MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

var SHEETS = {
  '設定': ['項目', '値', '説明'],
  '家庭': ['家庭ID', '選手名', '選手ID', '性別', '登録コード', 'コード状態', '追加用コード', '追加用コードの期限',
         '通知メール', '同意日時', '同意文の版', '登録日時', '状態', 'メモ', '区分の表示'],
  '端末': ['端末ID', '種別', '持ち主ID', '端末の名前', '端末キー', 'プッシュ用トークン', '通知', '開き方',
         '登録日時', '最終利用日時', '状態'],
  'スタッフ': ['スタッフID', '氏名', '権限', '登録コード', '通知メール', '状態'],
  'タグ': ['タグID', 'タグ名', '説明', '並び順'],
  'タグ割当': ['タグID', '家庭ID'],
  '大会': ['大会ID', '大会名', '開始日', '終了日', '会場', '対象タグ', 'スコア大会ID', '写真フォルダID',
         '写真の公開', '結果の公開', '結果の範囲', '保護者メニューに出した日時', '更新日時', '更新者', '保護者への補足'],
  '連絡': ['連絡ID', '起票', '送信者ID', '対象種別', '対象', '件名', '本文', '資料ID', '大会ID', '確認ボタン',
         '至急', '送信予定日時', '送信日時', '訂正日時', '状態'],
  '配信': ['連絡ID', '家庭ID', '通知方法', 'プッシュ結果', 'プッシュ日時', 'メール送信日時', '既読日時', '確認日時',
         '対応状況', '対応者ID', '対応日時'],
  'やりとり': ['書き込みID', '連絡ID', '家庭ID', '書いた人の種別', '書いた人のID', '本文', '日時',
           'スタッフ既読日時', '家庭既読日時'],
  '資料': ['資料ID', '題名', '分類', '大会ID', 'ファイルID', 'URL', '対象種別', '対象', '掲載日', '差し替え日時',
         '登録者', '状態'],
  '写真': ['写真ID', '大会ID', 'ファイルID', '縮小版ファイルID', '登録者', '登録日時', '表示', '撮影日時', '撮影日', '表示用ファイルID'],
  '定型文': ['定型文ID', '題名', '件名', '本文', '並び順'],
  '同意文': ['版', '要点', '本文', '開始日'],
  'ログ': ['日時', '利用者', '処理', '対象', '内容'],
  '意見': ['日時', 'スタッフID', '氏名', '端末', '開き方', '確認できたこと', '気づいたこと']
};

// 設定シートの初期値（値はシートで書き換えられる）
var DEFAULT_SETTINGS = [
  ['システム名', '強化指定事業システム', '画面の見出し'],
  ['送信者の表示', '中学連役員', '保護者に見える送り手の名前（決定：12月12日）'],
  ['通知の見出し', 'ICGR連絡', 'スマホの通知・メールの差出人に出る名前'],
  ['端末の上限', '3', '１家庭で登録できる端末の台数'],
  ['まとめメールの時刻', '19', 'この時刻（時）の台に送る。変えたら installTriggers をもう一度実行'],
  ['夜の時間の始まり', '21', 'この時刻から送信予約をすすめる'],
  ['夜の時間の終わり', '6', 'この時刻まで送信予約をすすめる'],
  ['予約の送信時刻', '7', '夜の時間に送るときにすすめる時刻（時）'],
  ['ポータルURL', '', '保護者ポータルを開いたときに自動で入る'],
  ['写真フォルダID', '', '資料・写真を保存するDriveフォルダ（setupで作る）'],
  ['資料メールの送り元', 'sakakura0320@gmail.com', 'このアドレスから届いたPDF付きメールを資料に載せる。件名かファイル名に「通信」「予定（スケジュール・日程）」「参加計画」「要項」のどれかを入れる（複数のアドレスは「,」で区切る）'],
  ['通信の名前', 'R08_選抜通信', '取り込んだ通信の題名。後ろに01、02…と番号を付ける'],
  ['Ａ・Ｂの公開', '', '公開した日時。空欄の間は、保護者の画面にＡ・Ｂを出さない（ICGRスタッフの「タグ」で切り替える）'],
  ['区分Ａの名前', '岩手県代表選手（強化指定選手Ａ）', '保護者の画面に出す区分の名前。決定通知とそろえる'],
  ['区分Ｂの名前', '強化指定選手Ｂ', '保護者の画面に出す区分の名前。決定通知とそろえる'],
  ['参加の表示', '参加', '予定の画面で、参加する選手の家庭に出す言葉'],
  ['参加しないときの表示', '今回は参加なし', '予定の画面で、参加しない選手の家庭に出す言葉']
];

var DEFAULT_TAGS = [['男子', '男子の家庭'], ['女子', '女子の家庭'], ['A', 'Aチーム'], ['B', 'Bチーム']];

/* ================= 初期設定 ================= */

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var name, i;
  for (name in SHEETS) {
    var head = SHEETS[name];
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@');
      sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
      sh.setFrozenRows(1);
      continue;
    }
    var width = Math.max(sh.getLastColumn(), 1);
    var cur = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
    for (i = 0; i < head.length; i++) {
      if (cur.indexOf(head[i]) < 0) {
        var col = sh.getLastColumn() + 1;
        sh.getRange(1, col, sh.getMaxRows(), 1).setNumberFormat('@');
        sh.getRange(1, col).setValue(head[i]).setFontWeight('bold');
        cur.push(head[i]);
      }
    }
  }
  var settings = readTable('設定');
  var have = {};
  for (i = 0; i < settings.length; i++) have[settings[i]['項目']] = true;
  for (i = 0; i < DEFAULT_SETTINGS.length; i++) {
    if (!have[DEFAULT_SETTINGS[i][0]]) appendRow('設定', { '項目': DEFAULT_SETTINGS[i][0], '値': DEFAULT_SETTINGS[i][1], '説明': DEFAULT_SETTINGS[i][2] });
  }
  if (!setting('写真フォルダID')) {
    var parents = DriveApp.getFileById(ss.getId()).getParents();
    var base = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
    var folder = base.createFolder(setting('システム名') + '_ファイル');
    setSetting('写真フォルダID', folder.getId());
  }
  if (!readTable('タグ').length) {
    for (i = 0; i < DEFAULT_TAGS.length; i++) {
      appendRow('タグ', { 'タグID': 'T' + pad(i + 1, 2), 'タグ名': DEFAULT_TAGS[i][0], '説明': DEFAULT_TAGS[i][1], '並び順': String(i + 1) });
    }
  }
  if (!readTable('同意文').length) {
    appendRow('同意文', {
      '版': '1',
      '要点': '連絡・資料・写真は、強化指定事業のためだけに使います。\n保護者の氏名は登録しません。やりとりは、その家庭とスタッフだけが見ます。\n連絡を開いたことと「確認しました」を押したことは、スタッフに伝わります。\n写真や資料を、SNSなどに載せたり、ほかの人に渡したりしないでください。\n登録カードとこの画面は、ご家庭の中だけで使ってください。',
      '本文': '強化指定事業システムの利用について\n' +
        '\n' +
        '岩手県中学生ソフトテニス連盟（以下「連盟」）は、強化指定選手の活動についての連絡を、このシステムで行います。登録の前に、次の内容を確かめてください。\n' +
        '\n' +
        '１　使う目的\n' +
        '強化指定事業（練習会・遠征・大会）の連絡、資料の配布、写真と試合結果の共有のためだけに使います。\n' +
        '\n' +
        '２　登録する情報\n' +
        '・選手名、男子・女子、チームの区分（Aチーム・Bチームなど）\n' +
        '・通知が届かないときに使うメールアドレス\n' +
        '・登録した端末の情報（端末の名前、登録した日時、最後に使った日時、通知を送るための情報）\n' +
        '・連絡を開いた日時、「確認しました」を押した日時\n' +
        '・スタッフとのやりとりの内容\n' +
        '保護者の氏名は登録しません。画面には「（選手名） 保護者」と表示します。\n' +
        '\n' +
        '３　情報を見る人\n' +
        '・登録した情報を見るのは、中学連役員（強化スタッフ）だけです。\n' +
        '・スタッフとのやりとりは、その家庭とスタッフだけが見ます。ほかの家庭には見えません。\n' +
        '・メールアドレスは画面に表示しません。連絡のメールを送るためだけに使います。\n' +
        '・連絡を開いたか、「確認しました」を押したかは、連絡が届いたかを確かめるためにスタッフが見ます。\n' +
        '\n' +
        '４　保存する場所\n' +
        '情報は、連盟が管理するGoogleのサービスに保存します。\n' +
        '\n' +
        '５　写真と試合結果\n' +
        '大会や練習会の写真と試合結果は、登録した家庭だけが見られるページに載せます。載せるかどうかは大会ごとに決めます。\n' +
        '\n' +
        '６　お願い\n' +
        '・写真や資料を、SNSなどに載せたり、ほかの人に渡したりしないでください。画面を撮影したものも同じです。\n' +
        '・登録カードとこのシステムは、ご家庭の中だけで使ってください。登録できる端末は１家庭３台までです。\n' +
        '・使わなくなった端末は、「設定」から登録解除してください。スマホをなくしたときは、スタッフに連絡してください。\n' +
        '\n' +
        '７　連絡を送る時間\n' +
        '21時から翌朝６時までは、原則として連絡を送りません。至急の連絡は時間にかかわらず送り、メールでも知らせます。\n' +
        '\n' +
        '８　情報を消す時期\n' +
        '強化指定の期間が終わったあと、４月末日までに、登録した情報、やりとり、写真を消します。\n' +
        '\n' +
        '９　内容を変えるとき\n' +
        'この内容を変えるときは、このシステムで知らせます。もう一度同意をお願いすることがあります。\n' +
        '\n' +
        '問い合わせ先\n' +
        '岩手県中学生ソフトテニス連盟　競技委員長　坂倉　大\n' +
        '\n' +
        '令和８年12月（第１版）',
      '開始日': today()
    });
  }
  if (!readTable('スタッフ').length) {
    var code = newCode();
    appendRow('スタッフ', { 'スタッフID': 'S001', '氏名': '管理者', '権限': '管理者', '登録コード': code, '通知メール': '', '状態': '利用中' });
    Logger.log('最初の管理者の登録コード：' + fmtCode(code) + '（スタッフシートでも確かめられます）');
  }
  Logger.log('setup 完了');
}

/* ================= 入口 ================= */

function doGet() {
  return out({ ok: true, data: { app: setting('システム名') } });
}

function doPost(e) {
  var res;
  try {
    var req = JSON.parse(e.postData.contents);
    res = { ok: true, data: route(req) || {} };
  } catch (err) {
    var msg = (err && err.message) ? err.message : String(err);
    var no = 'E' + Utilities.formatDate(new Date(), TZ, 'MMddHHmmss');
    if (!err || (!err.userFacing && !/setup|FIREBASE_SA|シート「/.test(msg))) {
      try { log_('システム', 'エラー', no, msg); } catch (e2) { /* ログも書けないとき */ }
      msg = 'うまく処理できませんでした。少し待ってからもう一度お試しください。続くときはスタッフにお知らせください。';
    }
    res = { ok: false, error: { message: msg, code: no } };
  }
  return out(res);
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 画面にそのまま出す文（何が起きたか＋どうすればよいか）
function fail(msg) {
  var e = new Error(msg);
  e.userFacing = true;
  throw e;
}

var PUBLIC_ACTIONS = { checkCode: true, register: true };

function route(req) {
  var act = req.action;
  var d = req.data || {};
  if (d.portalUrl) rememberPortalUrl(d.portalUrl);
  if (act === 'checkCode') return checkCode(d);
  if (act === 'register') return register(d);

  var u = auth(req.key);

  // 全員
  if (act === 'me') return me(u);
  if (act === 'savePushToken') return savePushToken(u, d);
  if (act === 'sendTestPush') return sendTestPush(u);
  if (act === 'updateSettings') return updateSettings(u, d);
  if (act === 'listDevices') return listDevices(u);
  if (act === 'removeDevice') return removeDevice(u, d);
  if (act === 'listDocs') return listDocs(u);
  if (act === 'getFile') return getFile(u, d);
  if (act === 'listEvents') return listEvents(u);
  if (act === 'postReply') return postReply(u, d);

  if (u.type === '家庭') {
    if (act === 'issueInvite') return issueInvite(u);
    if (act === 'listMessages') return listMessages(u);
    if (act === 'getMessage') return getMessage(u, d);
    if (act === 'confirmMessage') return confirmMessage(u, d);
    if (act === 'sendInquiry') return sendInquiry(u, d);
    if (act === 'consentText') return consentText(u);
    fail('この操作は保護者の画面ではできません。');
  }

  // スタッフ
  if (act === 'home') return staffHome(u);
  if (act === 'sendFeedback') return sendFeedback(u, d);
  if (act === 'composeInfo') return composeInfo(u);
  if (act === 'listTemplates') return { templates: templates() };
  if (act === 'saveDraft') return saveDraft(u, d);
  if (act === 'deleteDraft') return deleteDraft(u, d);
  if (act === 'sendMessage') return sendMessage(u, d);
  if (act === 'correctMessage') return correctMessage(u, d);
  if (act === 'cancelMessage') return cancelMessage(u, d);
  if (act === 'listSent') return listSent(u);
  if (act === 'getDelivery') return getDelivery(u, d);
  if (act === 'renotify') return renotify(u, d);
  if (act === 'listInbox') return listInbox(u);
  if (act === 'getThread') return getThread(u, d);
  if (act === 'setThreadStatus') return setThreadStatus(u, d);
  if (act === 'saveDoc') return saveDoc(u, d);
  if (act === 'deleteDoc') return deleteDoc(u, d);
  if (act === 'listPhotoEvents') return listPhotoEvents(u);
  if (act === 'listPhotos') return listPhotos(u, d);
  if (act === 'photoThumbs') return photoThumbs(u, d);
  if (act === 'getPhoto') return getPhoto(u, d);
  if (act === 'uploadPhoto') return uploadPhoto(u, d);
  if (act === 'deletePhoto') return deletePhoto(u, d);

  // 管理者（画面で隠すだけでなく、ここで毎回確かめる）
  if (!u.admin) fail('この操作は管理者だけができます。');
  if (act === 'adminListFamilies') return adminListFamilies();
  if (act === 'adminSaveFamily') return adminSaveFamily(u, d);
  if (act === 'adminIssueCode') return adminIssueCode(u, d);
  if (act === 'adminListStaff') return adminListStaff();
  if (act === 'adminSaveStaff') return adminSaveStaff(u, d);
  if (act === 'adminBulkStaff') return adminBulkStaff(u, d);
  if (act === 'adminSaveTag') return adminSaveTag(u, d);
  if (act === 'adminAssignTag') return adminAssignTag(u, d);
  if (act === 'adminClassOpen') return adminClassOpen(u, d);
  if (act === 'adminSaveTemplate') return adminSaveTemplate(u, d);
  if (act === 'adminSaveEvent') return adminSaveEvent(u, d);
  if (act === 'adminLog') return adminLog();
  if (act === 'adminFeedback') return adminFeedback();
  fail('この操作はまだ使えません。画面を開き直してください。');
}

/* ================= 認証・登録 ================= */

function normCode(c) {
  return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
function fmtCode(c) {
  c = normCode(c);
  return c.length === 8 ? c.slice(0, 4) + '-' + c.slice(4) : c;
}

function sha256(s) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < raw.length; i++) {
    var b = raw[i] < 0 ? raw[i] + 256 : raw[i];
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
}

function randomKey() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

// 端末キーで本人を確かめる。家庭なら u.family、スタッフなら u.staff が入る
function auth(key) {
  key = String(key || '');
  if (!key) fail('この端末はまだ登録されていません。登録カードのQRから登録してください。');
  var h = sha256(key);
  var devs = readTable('端末');
  var dev = null, i;
  for (i = 0; i < devs.length; i++) {
    if (devs[i]['端末キー'] === h) { dev = devs[i]; break; }
  }
  if (!dev || dev['状態'] !== '有効') {
    fail('この端末の登録が解除されています。もう一度、登録カードのQRから登録してください。');
  }
  var u = { device: dev, type: dev['種別'], admin: false };
  if (u.type === '家庭') {
    u.family = findBy('家庭', '家庭ID', dev['持ち主ID']);
    if (!u.family || u.family['状態'] === '停止') fail('この家庭は利用が止められています。スタッフにお知らせください。');
    u.id = u.family['家庭ID'];
  } else {
    u.staff = findBy('スタッフ', 'スタッフID', dev['持ち主ID']);
    if (!u.staff || u.staff['状態'] === '停止') fail('このスタッフは利用が止められています。管理者にお知らせください。');
    u.id = u.staff['スタッフID'];
    u.admin = u.staff['権限'] === '管理者';
  }
  // 最終利用日時は１時間に１回だけ書く（書き込みを減らす）
  var now = nowStr();
  if (!dev['最終利用日時'] || dev['最終利用日時'].slice(0, 13) !== now.slice(0, 13)) {
    updateRow('端末', dev._row, { '最終利用日時': now });
  }
  return u;
}

// 登録コード・追加用コードを照らし合わせる
function checkCode(d) {
  var c = normCode(d.code);
  if (c.length !== 8) fail('コードは８文字です。カードのコードを確かめて、もう一度入れてください。');
  var hit = findCode(c);
  if (!hit) fail('このコードは使えません。カードのコードを確かめてください。カードを再発行した場合は、新しいカードのコードを使ってください。');
  if (hit.type === '家庭') {
    var f = hit.row;
    var res = { type: '家庭', name: f['選手名'], consented: !!f['同意日時'], invite: hit.invite, hasEmail: !!f['通知メール'] };
    if (!f['同意日時']) res.consent = currentConsent();
    var n = activeDevices('家庭', f['家庭ID']).length;
    res.deviceFull = n >= deviceLimit();
    return res;
  }
  return { type: 'スタッフ', name: hit.row['氏名'], consented: true, invite: false, hasEmail: !!hit.row['通知メール'] };
}

function findCode(c) {
  var i, now = nowStr();
  var fams = readTable('家庭');
  for (i = 0; i < fams.length; i++) {
    var f = fams[i];
    if (f['状態'] === '停止') continue;
    if (normCode(f['登録コード']) === c && f['コード状態'] !== '無効') return { type: '家庭', row: f, invite: false };
    if (f['追加用コード'] && normCode(f['追加用コード']) === c && f['追加用コードの期限'] >= now) return { type: '家庭', row: f, invite: true };
  }
  var st = readTable('スタッフ');
  for (i = 0; i < st.length; i++) {
    if (st[i]['状態'] !== '停止' && normCode(st[i]['登録コード']) === c) return { type: 'スタッフ', row: st[i], invite: false };
  }
  return null;
}

function register(d) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var c = normCode(d.code);
    var hit = findCode(c);
    if (!hit) fail('このコードは使えません。カードのコードを確かめてください。');
    var now = nowStr();
    var email = String(d.email || '').replace(/\s/g, '').toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('メールアドレスの形が正しくありません。もう一度確かめて入れてください。');
    var ownerId, type = hit.type;
    if (type === '家庭') {
      var f = hit.row;
      ownerId = f['家庭ID'];
      if (activeDevices('家庭', ownerId).length >= deviceLimit()) {
        fail('この家庭の端末は' + deviceLimit() + '台登録されています。使っていない端末を、設定から登録解除してください。');
      }
      var fu = {};
      if (!f['同意日時']) {
        if (!d.agree) fail('同意の画面で「同意して進む」を押してください。');
        var cs = currentConsent();
        fu['同意日時'] = now;
        fu['同意文の版'] = cs ? cs.version : '';
      }
      if (email) fu['通知メール'] = email;
      else if (!f['通知メール']) fail('通知が届かないときに使うメールアドレスを入れてください。');
      if (!f['登録日時']) fu['登録日時'] = now;
      if (hit.invite) { fu['追加用コード'] = ''; fu['追加用コードの期限'] = ''; }
      updateRow('家庭', f._row, fu);
    } else {
      ownerId = hit.row['スタッフID'];
      if (email) updateRow('スタッフ', hit.row._row, { '通知メール': email });
    }
    var key = randomKey();
    var token = String(d.token || '');
    var devName = String(d.deviceName || 'スマホ').slice(0, 20) + '（' + mdStr(new Date()) + 'に登録）';
    appendRow('端末', {
      '端末ID': newId('D'), '種別': type, '持ち主ID': ownerId, '端末の名前': devName, '端末キー': sha256(key),
      'プッシュ用トークン': token, '通知': token ? 'オン' : 'オフ', '開き方': d.openMode === 'ホーム画面' ? 'ホーム画面' : 'ブラウザ',
      '登録日時': now, '最終利用日時': now, '状態': '有効'
    });
    log_(type === '家庭' ? hit.row['選手名'] + ' 保護者' : hit.row['氏名'], '端末の登録', ownerId, devName + (hit.invite ? '（家族の端末の追加）' : ''));
    return { key: key, type: type };
  } finally {
    lock.releaseLock();
  }
}

function currentConsent() {
  var rows = readTable('同意文');
  if (!rows.length) return null;
  var r = rows[rows.length - 1];
  return { version: r['版'], summary: r['要点'], body: r['本文'] };
}

function consentText(u) {
  var rows = readTable('同意文');
  var v = u.family['同意文の版'];
  for (var i = 0; i < rows.length; i++) {
    if (rows[i]['版'] === v) return { version: v, at: u.family['同意日時'], summary: rows[i]['要点'], body: rows[i]['本文'] };
  }
  return { version: v, at: u.family['同意日時'], summary: '', body: '' };
}

function deviceLimit() {
  return parseInt(setting('端末の上限'), 10) || 3;
}

function activeDevices(type, ownerId) {
  var rows = readTable('端末');
  var outRows = [];
  for (var i = 0; i < rows.length; i++) {
    if (rows[i]['種別'] === type && rows[i]['持ち主ID'] === ownerId && rows[i]['状態'] === '有効') outRows.push(rows[i]);
  }
  return outRows;
}

function displayName(u) {
  return u.type === '家庭' ? u.family['選手名'] + ' 保護者' : u.staff['氏名'];
}

function me(u) {
  var res = {
    type: u.type, name: displayName(u), admin: u.admin,
    systemName: setting('システム名'), sender: setting('送信者の表示'), appName: setting('通知の見出し'),
    device: { id: u.device['端末ID'], notify: u.device['通知'], hasToken: !!u.device['プッシュ用トークン'] },
    pushReady: pushReady()
  };
  if (u.type === '家庭') {
    var list = listMessages(u);
    res.counts = { attention: list.attention };
    res.showEvents = false; // 大会メニューは第２段階で（写真・結果を初めて公開したときから出す）
    res.email = maskEmail(u.family['通知メール']);
    res.player = u.family['選手名'];
    res.cls = classNameFor_(u.family, familyTagMap()[u.family['家庭ID']] || []);
  } else {
    res.counts = { inbox: countInbox() };
    res.night = { from: parseInt(setting('夜の時間の始まり'), 10), to: parseInt(setting('夜の時間の終わり'), 10), sendAt: parseInt(setting('予約の送信時刻'), 10) };
    res.mailLeft = mailLeft();
  }
  return res;
}

function maskEmail(e) {
  e = String(e || '');
  var at = e.indexOf('@');
  if (at < 1) return '';
  return e.charAt(0) + '***' + e.slice(at);
}

function mailLeft() {
  try { return MailApp.getRemainingDailyQuota(); } catch (e) { return null; }
}

/* ================= 端末・設定 ================= */

function savePushToken(u, d) {
  var t = String(d.token || '').trim();
  if (t.length < 20) fail('通知の設定ができませんでした。もう一度「通知で受け取る」を押してください。');
  updateRow('端末', u.device._row, { 'プッシュ用トークン': t, '通知': 'オン' });
  return { notify: 'オン' };
}

function sendTestPush(u) {
  if (!u.device['プッシュ用トークン'] || u.device['通知'] !== 'オン') fail('この端末は通知がオフです。先に通知をオンにしてください。');
  var r = pushDevices([u.device], '通知のテストです。届いていれば設定はできています。', linkFor(u.type, ''));
  if (!r.ok[u.device['端末ID']]) fail('テストの通知を送れませんでした。スマホの設定で、この画面からの通知が許可されているか確かめてください。');
  return { sent: true };
}

function updateSettings(u, d) {
  if (d.notify === 'オフ') updateRow('端末', u.device._row, { '通知': 'オフ' });
  if (d.notify === 'オン') {
    if (!u.device['プッシュ用トークン']) fail('この端末では、まだ通知の許可がされていません。「通知で受け取る」を押してください。');
    updateRow('端末', u.device._row, { '通知': 'オン' });
  }
  if (d.email !== undefined) {
    var email = String(d.email || '').replace(/\s/g, '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('メールアドレスの形が正しくありません。もう一度確かめて入れてください。');
    if (u.type === '家庭') updateRow('家庭', u.family._row, { '通知メール': email });
    else updateRow('スタッフ', u.staff._row, { '通知メール': email });
  }
  return { ok: true };
}

function listDevices(u) {
  var rows = activeDevices(u.type, u.type === '家庭' ? u.family['家庭ID'] : u.staff['スタッフID']);
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    list.push({ id: rows[i]['端末ID'], name: rows[i]['端末の名前'], notify: rows[i]['通知'], lastUsed: rows[i]['最終利用日時'],
      self: rows[i]['端末ID'] === u.device['端末ID'] });
  }
  return { devices: list, limit: deviceLimit() };
}

function removeDevice(u, d) {
  var dev = findBy('端末', '端末ID', d.id || u.device['端末ID']);
  var owner = u.type === '家庭' ? u.family['家庭ID'] : u.staff['スタッフID'];
  if (!dev || dev['持ち主ID'] !== owner || dev['種別'] !== u.type) fail('この端末は解除できません。画面を開き直してください。');
  updateRow('端末', dev._row, { '状態': '解除', '通知': 'オフ', 'プッシュ用トークン': '' });
  log_(displayName(u), '端末の登録解除', owner, dev['端末の名前']);
  return { removed: true, self: dev['端末ID'] === u.device['端末ID'] };
}

function issueInvite(u) {
  if (activeDevices('家庭', u.family['家庭ID']).length >= deviceLimit()) {
    fail('この家庭の端末は' + deviceLimit() + '台登録されています。使っていない端末を登録解除してから追加してください。');
  }
  var code = newCode();
  var until = Utilities.formatDate(new Date(new Date().getTime() + 10 * 60000), TZ, 'yyyy/MM/dd HH:mm:ss');
  updateRow('家庭', u.family._row, { '追加用コード': code, '追加用コードの期限': until });
  return { code: fmtCode(code), until: until, url: (setting('ポータルURL') || '') + 'index.html?code=' + code };
}

/* ================= 配信先 ================= */

// 対象種別：全家庭／タグ（すべてのタグを持つ家庭＝「男子」と「A」で男子A）／家庭
function targetFamilies(type, target) {
  var fams = readTable('家庭');
  var list = [], i;
  var ids = splitList(target);
  if (type === '家庭') {
    for (i = 0; i < fams.length; i++) if (fams[i]['状態'] !== '停止' && ids.indexOf(fams[i]['家庭ID']) >= 0) list.push(fams[i]);
    return list;
  }
  if (type === 'タグ' && ids.length) {
    var tagsOf = familyTagMap();
    for (i = 0; i < fams.length; i++) {
      if (fams[i]['状態'] === '停止') continue;
      var mine = tagsOf[fams[i]['家庭ID']] || [];
      var all = true;
      for (var j = 0; j < ids.length; j++) if (mine.indexOf(ids[j]) < 0) { all = false; break; }
      if (all) list.push(fams[i]);
    }
    return list;
  }
  for (i = 0; i < fams.length; i++) if (fams[i]['状態'] !== '停止') list.push(fams[i]);
  return list;
}

function familyTagMap() {
  var rows = readTable('タグ割当');
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var f = rows[i]['家庭ID'];
    if (!map[f]) map[f] = [];
    map[f].push(rows[i]['タグID']);
  }
  return map;
}

function familyCanSee(fam, type, target) {
  var ok = targetFamilies(type, target);
  for (var i = 0; i < ok.length; i++) if (ok[i]['家庭ID'] === fam['家庭ID']) return true;
  return false;
}

// スタッフ画面用の宛先の説明（保護者には出さない）
function describeTarget(type, target) {
  var ids = splitList(target);
  if (type === '家庭') {
    if (ids.length === 1) {
      var f = findBy('家庭', '家庭ID', ids[0]);
      return f ? f['選手名'] + ' 保護者' : '１家庭';
    }
    return ids.length + '家庭を選んで';
  }
  if (type === 'タグ' && ids.length) {
    var names = [], tags = readTable('タグ'), i, j;
    for (i = 0; i < ids.length; i++) for (j = 0; j < tags.length; j++) if (tags[j]['タグID'] === ids[i]) names.push(tags[j]['タグ名']);
    return names.join('・');
  }
  return '全家庭';
}

/* ================= Ａ・Ｂの区分（保護者の画面に出す分） ================= */
// 保護者に見せるのは「男子・女子・Ａ・Ｂ」だけ。ほかのタグの名前は出さない。
// Ａ・Ｂは、設定「Ａ・Ｂの公開」が入るまで出さない（決定通知が渡る前に画面で分からないようにする）

function classOpen_() { return !!setting('Ａ・Ｂの公開'); }

// タグID → 'A'／'B'／'男子'／'女子'／''（そのほか）
function tagKinds_() {
  var rows = readTable('タグ'), map = {};
  for (var i = 0; i < rows.length; i++) {
    var n = String(rows[i]['タグ名']).trim();
    map[rows[i]['タグID']] = n === 'A' || n === 'Ａ' ? 'A' : (n === 'B' || n === 'Ｂ' ? 'B' : (n === '男子' || n === '女子' ? n : ''));
  }
  return map;
}

function kindsOf_(ids) {
  var map = tagKinds_(), k = { A: false, B: false, '男子': false, '女子': false, other: false };
  for (var i = 0; i < ids.length; i++) { if (map[ids[i]]) k[map[ids[i]]] = true; else k.other = true; }
  return k;
}

// 「男子のＡの選手」「Ａの選手」「女子の選手」。だれのことか書けないときは ''
function whoText_(k) {
  if (k.other) return '';
  var g = k['男子'] !== k['女子'] ? (k['男子'] ? '男子' : '女子') : '';
  var c = k.A !== k.B ? (k.A ? 'Ａ' : 'Ｂ') : '';
  if (!g && !c) return '';
  return (g ? g + 'の' : '') + (c ? c + 'の' : '') + '選手';
}

// その家庭の区分の名前。きょうだいで違うときは、家庭の「区分の表示」に書いた文を出す
function classNameFor_(fam, mine) {
  if (!classOpen_()) return '';
  if (fam['区分の表示']) return fam['区分の表示'];
  var k = kindsOf_(mine);
  if (k.A === k.B) return '';
  return setting(k.A ? '区分Ａの名前' : '区分Ｂの名前');
}

// 連絡・資料に付ける「だれへ」。個別の連絡や、書けない宛先は ''
function audienceFor_(type, target) {
  if (type === '家庭') return '';
  var ids = splitList(target);
  if (type !== 'タグ' || !ids.length) return '全員へ';
  var k = kindsOf_(ids);
  if ((k.A || k.B) && !classOpen_()) return '';
  var w = whoText_(k);
  return w ? w + 'へ' : '';
}

// 予定に出す「参加」「今回は参加なし」。事業のタグは、男女・Ａ／Ｂのそれぞれで、どれかに当てはまれば参加
function partFor_(ev, mine) {
  var ids = splitList(ev['対象タグ']);
  var yes = { state: 'yes', label: setting('参加の表示'), who: '' };
  if (!ids.length) return yes;
  var k = kindsOf_(ids), m = kindsOf_(mine);
  if ((k.A || k.B) && k.A !== k.B && !classOpen_()) return { state: 'wait', label: '', who: '参加する選手は、最終選考会の決定通知のあとにここに出ます' };
  var ok = true, i;
  if ((k['男子'] || k['女子']) && !((k['男子'] && m['男子']) || (k['女子'] && m['女子']))) ok = false;
  if (k.A !== k.B) {
    if (!m.A && !m.B) return { state: 'wait', label: '', who: '参加する選手は、スタッフに確かめてください' };
    if (!((k.A && m.A) || (k.B && m.B))) ok = false;
  }
  if (k.other) {
    var map = tagKinds_();
    for (i = 0; i < ids.length; i++) if (!map[ids[i]] && mine.indexOf(ids[i]) < 0) ok = false;
  }
  var w = whoText_(k);
  return { state: ok ? 'yes' : 'no', label: setting(ok ? '参加の表示' : '参加しないときの表示'),
    who: w ? 'この事業は、' + w + 'が参加します' : (k.other ? 'この事業は、一部の選手が参加します' : '') };
}

// 保護者の「予定」：強化事業を日付の順に
function planFor_(u) {
  var rows = readTable('大会'), mine = familyTagMap()[u.family['家庭ID']] || [], list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r['開始日']) continue;
    list.push({ id: r['大会ID'], name: r['大会名'], start: r['開始日'], end: r['終了日'] || r['開始日'], place: r['会場'], note: r['保護者への補足'], part: partFor_(r, mine) });
  }
  list.sort(function (a, b) { return a.start < b.start ? -1 : (a.start > b.start ? 1 : 0); });
  return { events: list, today: today(), cls: classNameFor_(u.family, mine) };
}

// Ａ・Ｂを保護者の画面に出す・しまう（管理者）。出す前に、付け忘れを確かめる
function adminClassOpen(u, d) {
  if (d.open) {
    var fams = readTable('家庭'), tagsOf = familyTagMap(), none = [], both = [];
    for (var i = 0; i < fams.length; i++) {
      if (fams[i]['状態'] === '停止') continue;
      var k = kindsOf_(tagsOf[fams[i]['家庭ID']] || []);
      if (!k.A && !k.B) none.push(fams[i]['選手名']);
      if (k.A && k.B && !fams[i]['区分の表示']) both.push(fams[i]['選手名']);
    }
    if (none.length) fail('ＡもＢも付いていない家庭があります：' + none.join('、'));
    if (both.length) fail('ＡとＢの両方が付いている家庭は、「家庭」で「区分の表示」を入れてください：' + both.join('、'));
  }
  setSetting('Ａ・Ｂの公開', d.open ? nowStr() : '');
  log_(u.staff['氏名'], d.open ? 'Ａ・Ｂを保護者に公開' : 'Ａ・Ｂの公開をやめる', '', '');
  return { classOpen: setting('Ａ・Ｂの公開') };
}

/* ================= 保護者：連絡 ================= */

function listMessages(u) {
  var fid = u.family['家庭ID'];
  var msgs = indexBy(readTable('連絡'), '連絡ID');
  var dels = readTable('配信');
  var posts = readTable('やりとり');
  var unreadReply = {};
  var i;
  for (i = 0; i < posts.length; i++) {
    var p = posts[i];
    if (p['家庭ID'] === fid && p['書いた人の種別'] === 'スタッフ' && !p['家庭既読日時']) unreadReply[p['連絡ID']] = true;
  }
  var list = [], attention = 0;
  for (i = 0; i < dels.length; i++) {
    var dl = dels[i];
    if (dl['家庭ID'] !== fid) continue;
    var m = msgs[dl['連絡ID']];
    if (!m || m['状態'] !== '送信済み') continue;
    var needConfirm = m['確認ボタン'] === '1' && !dl['確認日時'];
    var status;
    if (unreadReply[m['連絡ID']]) status = '返信あり';
    else if (!dl['既読日時'] && m['起票'] === 'スタッフ') status = '未読';
    else if (needConfirm) status = '確認してください';
    else if (m['確認ボタン'] === '1') status = '確認済み';
    else status = '';
    var open = status === '返信あり' || status === '未読' || status === '確認してください';
    if (open) attention++;
    list.push({
      id: m['連絡ID'], fromFamily: m['起票'] === '家庭', title: m['起票'] === '家庭' ? 'スタッフへの連絡：' + m['件名'] : m['件名'],
      at: m['送信日時'], corrected: m['訂正日時'], urgent: m['至急'] === '1' && open, status: status,
      needConfirm: needConfirm, audience: m['起票'] === '家庭' ? '' : audienceFor_(m['対象種別'], m['対象'])
    });
  }
  list.sort(function (a, b) {
    if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
    return a.at < b.at ? 1 : (a.at > b.at ? -1 : 0);
  });
  var confirmCount = 0;
  for (i = 0; i < list.length; i++) if (list[i].needConfirm) confirmCount++;
  return { messages: list, attention: attention, confirmCount: confirmCount };
}

function deliveryRow(msgId, fid) {
  var rows = readTable('配信');
  for (var i = 0; i < rows.length; i++) if (rows[i]['連絡ID'] === msgId && rows[i]['家庭ID'] === fid) return rows[i];
  return null;
}

function messageFor(u, msgId) {
  var m = findBy('連絡', '連絡ID', msgId);
  var dl = m ? deliveryRow(msgId, u.family['家庭ID']) : null;
  if (!m || !dl || m['状態'] !== '送信済み') fail('この連絡は見られません。取り消されたか、宛先が変わった可能性があります。');
  return { m: m, dl: dl };
}

function getMessage(u, d) {
  var x = messageFor(u, d.id);
  var m = x.m, dl = x.dl, now = nowStr();
  if (!dl['既読日時']) updateRow('配信', dl._row, { '既読日時': now });
  var posts = threadPosts(m['連絡ID'], u.family['家庭ID'], 'family');
  var doc = null;
  if (m['資料ID']) {
    var dc = findBy('資料', '資料ID', m['資料ID']);
    if (dc && dc['状態'] !== '削除' && familyCanSee(u.family, dc['対象種別'], dc['対象'])) doc = { id: dc['資料ID'], title: dc['題名'], kind: dc['URL'] ? 'リンク' : 'ファイル', url: dc['URL'] };
  }
  return {
    id: m['連絡ID'], fromFamily: m['起票'] === '家庭', title: m['件名'], body: m['本文'], at: m['送信日時'], corrected: m['訂正日時'],
    urgent: m['至急'] === '1', needConfirmButton: m['確認ボタン'] === '1', confirmedAt: dl['確認日時'],
    sender: m['起票'] === '家庭' ? displayName(u) : setting('送信者の表示'), doc: doc, posts: posts,
    audience: m['起票'] === '家庭' ? '' : audienceFor_(m['対象種別'], m['対象'])
  };
}

// やりとりの書き込み。viewer が 'family' なら家庭の既読、'staff' ならスタッフの既読を付ける
function threadPosts(msgId, fid, viewer) {
  var rows = readTable('やりとり');
  var list = [], now = nowStr();
  var staffNames = viewer === 'staff' ? nameMap('スタッフ', 'スタッフID', '氏名') : {};
  var sender = setting('送信者の表示');
  for (var i = 0; i < rows.length; i++) {
    var p = rows[i];
    if (p['連絡ID'] !== msgId || p['家庭ID'] !== fid) continue;
    var mine = p['書いた人の種別'] === '家庭';
    if (viewer === 'family' && !mine && !p['家庭既読日時']) updateRow('やりとり', p._row, { '家庭既読日時': now });
    if (viewer === 'staff' && mine && !p['スタッフ既読日時']) updateRow('やりとり', p._row, { 'スタッフ既読日時': now });
    var label;
    if (viewer === 'family') label = mine ? 'あなた' : sender;
    else label = mine ? '保護者' : (staffNames[p['書いた人のID']] ? sender + '（' + staffNames[p['書いた人のID']] + '）' : sender);
    list.push({ id: p['書き込みID'], from: mine ? '家庭' : 'スタッフ', label: label, body: p['本文'], at: p['日時'] });
  }
  return list;
}

function confirmMessage(u, d) {
  var x = messageFor(u, d.id);
  if (x.m['確認ボタン'] !== '1') fail('この連絡には確認ボタンがありません。');
  var now = nowStr();
  var f = {};
  if (!x.dl['確認日時']) f['確認日時'] = now;
  if (!x.dl['既読日時']) f['既読日時'] = now;
  updateRow('配信', x.dl._row, f);
  return { confirmedAt: x.dl['確認日時'] || now };
}

function sendInquiry(u, d) {
  var body = String(d.body || '').trim();
  if (!body) fail('送る内容を書いてください。');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var id, now = nowStr(), fid = u.family['家庭ID'];
  try {
    id = newId('M');
    appendRow('連絡', {
      '連絡ID': id, '起票': '家庭', '送信者ID': fid, '対象種別': '家庭', '対象': fid, '件名': excerpt(body, 20), '本文': body,
      '資料ID': '', '大会ID': '', '確認ボタン': '', '至急': '', '送信予定日時': '', '送信日時': now, '訂正日時': '', '状態': '送信済み'
    });
    appendRow('配信', { '連絡ID': id, '家庭ID': fid, '通知方法': '', 'プッシュ結果': '', 'プッシュ日時': '', 'メール送信日時': '',
      '既読日時': now, '確認日時': '', '対応状況': '未対応', '対応者ID': '', '対応日時': '' });
  } finally {
    lock.releaseLock();
  }
  notifyStaff(u.family['選手名'] + ' 保護者から連絡があります', linkFor('スタッフ', 't=' + id + ':' + fid));
  return { id: id };
}

/* ================= やりとり（保護者・スタッフ共通） ================= */

function postReply(u, d) {
  var body = String(d.body || '').trim();
  if (!body) fail('返信の内容を書いてください。');
  var m, dl, fid;
  if (u.type === '家庭') {
    var x = messageFor(u, d.id);
    m = x.m; dl = x.dl; fid = u.family['家庭ID'];
  } else {
    m = findBy('連絡', '連絡ID', d.id);
    fid = d.familyId;
    dl = m ? deliveryRow(m['連絡ID'], fid) : null;
    if (!m || !dl) fail('このやりとりが見つかりません。画面を開き直してください。');
  }
  var now = nowStr();
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    appendRow('やりとり', {
      '書き込みID': newId('R'), '連絡ID': m['連絡ID'], '家庭ID': fid, '書いた人の種別': u.type,
      '書いた人のID': u.id, '本文': body, '日時': now,
      'スタッフ既読日時': u.type === 'スタッフ' ? now : '', '家庭既読日時': u.type === '家庭' ? now : ''
    });
    if (u.type === '家庭') updateRow('配信', dl._row, { '対応状況': '未対応', '対応者ID': '', '対応日時': '' });
    else updateRow('配信', dl._row, { '対応状況': '対応済み', '対応者ID': u.id, '対応日時': now });
  } finally {
    lock.releaseLock();
  }
  if (u.type === '家庭') {
    notifyStaff(u.family['選手名'] + ' 保護者から返信があります', linkFor('スタッフ', 't=' + m['連絡ID'] + ':' + fid));
  } else {
    var fam = findBy('家庭', '家庭ID', fid);
    var r = pushFamilies([fam], setting('送信者の表示') + 'から返信があります', linkFor('家庭', 'm=' + m['連絡ID']));
    if (!r.ok[fid]) updateRow('配信', dl._row, { '通知方法': 'メール' });
  }
  return { posted: true, at: now };
}

/* ================= スタッフ：ホーム・連絡作成 ================= */

function staffHome(u) {
  var inbox = listInbox(u).threads;
  var waiting = [];
  for (var i = 0; i < inbox.length; i++) if (inbox[i].status === '未対応') waiting.push(inbox[i]);
  var sent = listSent(u);
  var lowConfirm = [];
  for (i = 0; i < sent.sent.length; i++) {
    var s = sent.sent[i];
    if (s.state === '送信済み' && s.confirm && s.confirmed < s.total && lowConfirm.length < 5) lowConfirm.push(s);
  }
  return { waiting: waiting, lowConfirm: lowConfirm, drafts: sent.drafts, scheduled: sent.scheduled };
}

function composeInfo(u) {
  var fams = readTable('家庭');
  var tagsOf = familyTagMap();
  var list = [];
  for (var i = 0; i < fams.length; i++) {
    var f = fams[i];
    if (f['状態'] === '停止') continue;
    list.push({ id: f['家庭ID'], name: f['選手名'], tags: tagsOf[f['家庭ID']] || [], email: !!f['通知メール'] });
  }
  return { families: list, tags: tagList(), templates: templates(), events: eventList(false), docs: listDocs(u).docs, mailLeft: mailLeft() };
}

function templates() {
  var rows = readTable('定型文');
  rows.sort(function (a, b) { return (parseInt(a['並び順'], 10) || 99) - (parseInt(b['並び順'], 10) || 99); });
  var list = [];
  for (var i = 0; i < rows.length; i++) list.push({ id: rows[i]['定型文ID'], name: rows[i]['題名'], title: rows[i]['件名'], body: rows[i]['本文'], order: rows[i]['並び順'] });
  return list;
}

function tagList() {
  var rows = readTable('タグ');
  rows.sort(function (a, b) { return (parseInt(a['並び順'], 10) || 99) - (parseInt(b['並び順'], 10) || 99); });
  var list = [];
  for (var i = 0; i < rows.length; i++) list.push({ id: rows[i]['タグID'], name: rows[i]['タグ名'], desc: rows[i]['説明'], order: rows[i]['並び順'] });
  return list;
}

function messageFields(u, d) {
  var title = String(d.title || '').trim();
  var body = String(d.body || '').trim();
  var type = d.targetType === 'タグ' || d.targetType === '家庭' ? d.targetType : '全家庭';
  return {
    '起票': 'スタッフ', '送信者ID': u.id, '対象種別': type, '対象': type === '全家庭' ? '' : joinList(d.target),
    '件名': title, '本文': body, '資料ID': d.docId || '', '大会ID': d.eventId || '',
    '確認ボタン': d.confirm ? '1' : '', '至急': d.urgent ? '1' : ''
  };
}

function saveDraft(u, d) {
  var f = messageFields(u, d);
  f['状態'] = '下書き';
  if (d.id) {
    var m = findBy('連絡', '連絡ID', d.id);
    if (!m || (m['状態'] !== '下書き' && m['状態'] !== '予約')) fail('この下書きはもう送られたか、消されています。');
    f['送信予定日時'] = ''; // 予約していた連絡は、下書きにもどす
    updateRow('連絡', m._row, f);
    return { id: d.id };
  }
  var id = newId('M');
  f['連絡ID'] = id; f['送信予定日時'] = ''; f['送信日時'] = ''; f['訂正日時'] = '';
  appendRow('連絡', f);
  return { id: id };
}

function deleteDraft(u, d) {
  var m = findBy('連絡', '連絡ID', d.id);
  if (m && m['状態'] === '下書き') updateRow('連絡', m._row, { '状態': '下書き削除' });
  return { deleted: true };
}

function sendMessage(u, d) {
  var f = messageFields(u, d);
  if (!f['件名']) fail('件名を入れてください。');
  if (!f['本文']) fail('本文を入れてください。');
  var fams = targetFamilies(f['対象種別'], f['対象']);
  if (!fams.length) fail('宛先の家庭が０家庭です。宛先を選び直してください。');
  var at = String(d.scheduleAt || '').replace('T', ' ').replace(/-/g, '/');
  if (at && at.length === 16) at += ':00';
  if (at && at <= nowStr()) fail('送信予約の日時が過ぎています。これから先の日時を選んでください。');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var m;
  try {
    var id = d.id || '';
    var cur = id ? findBy('連絡', '連絡ID', id) : null;
    if (cur && cur['状態'] !== '下書き' && cur['状態'] !== '予約') fail('この連絡はもう送られています。送信の一覧から確かめてください。');
    f['状態'] = at ? '予約' : '送信中';
    f['送信予定日時'] = at;
    if (cur) {
      updateRow('連絡', cur._row, f);
    } else {
      id = newId('M');
      f['連絡ID'] = id; f['送信日時'] = ''; f['訂正日時'] = '';
      appendRow('連絡', f);
    }
    m = findBy('連絡', '連絡ID', id);
  } finally {
    lock.releaseLock();
  }
  if (at) {
    log_(u.staff['氏名'], '送信予約', m['連絡ID'], m['件名'] + '（' + at.slice(0, 16) + '）');
    return { id: m['連絡ID'], scheduled: at, total: fams.length };
  }
  var notice = dispatch(m);
  return { id: m['連絡ID'], notice: notice, total: notice.total };
}

// 送る：配信の行を作り、通知を送る。至急ならその場でメールも送る
function dispatch(m) {
  var now = nowStr();
  var fams = targetFamilies(m['対象種別'], m['対象']);
  var have = {};
  var dels = readTable('配信'), i;
  for (i = 0; i < dels.length; i++) if (dels[i]['連絡ID'] === m['連絡ID']) have[dels[i]['家庭ID']] = true;
  var rows = [];
  for (i = 0; i < fams.length; i++) {
    if (have[fams[i]['家庭ID']]) continue;
    rows.push({ '連絡ID': m['連絡ID'], '家庭ID': fams[i]['家庭ID'], '通知方法': '', 'プッシュ結果': '', 'プッシュ日時': '',
      'メール送信日時': '', '既読日時': '', '確認日時': '', '対応状況': '', '対応者ID': '', '対応日時': '' });
  }
  appendRows('配信', rows);
  updateRow('連絡', m._row, { '状態': '送信済み', '送信日時': now });

  var r = pushFamilies(fams, m['件名'], linkFor('家庭', 'm=' + m['連絡ID']));
  var outN = { total: fams.length, push: 0, mail: 0, none: 0, urgentMail: 0, mailLeft: null };
  var byFam = indexBy(readTable('配信').filter(function (x) { return x['連絡ID'] === m['連絡ID']; }), '家庭ID');
  var urgent = m['至急'] === '1';
  for (i = 0; i < fams.length; i++) {
    var f = fams[i], dl = byFam[f['家庭ID']];
    var upd = {};
    if (r.ok[f['家庭ID']]) { upd['通知方法'] = 'プッシュ'; upd['プッシュ結果'] = '届いた'; upd['プッシュ日時'] = now; outN.push++; }
    else if (f['通知メール']) { upd['通知方法'] = 'メール'; upd['プッシュ結果'] = r.tried[f['家庭ID']] ? '届かなかった' : ''; outN.mail++; }
    else { upd['通知方法'] = 'なし'; outN.none++; }
    if (urgent && f['通知メール'] && sendMail_(f['通知メール'], '【至急】' + m['件名'],
        f['選手名'] + ' 保護者様\n\n' + setting('送信者の表示') + 'から至急の連絡があります。\n\n・' + m['件名'] + '\n\n下のリンクから開いてご確認ください。\n' + portalLink())) {
      upd['メール送信日時'] = now; outN.urgentMail++;
    }
    if (dl) updateRow('配信', dl._row, upd);
  }
  outN.mailLeft = mailLeft();
  return outN;
}

function correctMessage(u, d) {
  var m = findBy('連絡', '連絡ID', d.id);
  if (!m || m['起票'] !== 'スタッフ' || m['状態'] !== '送信済み') fail('この連絡は訂正できません。');
  var title = String(d.title || '').trim(), body = String(d.body || '').trim();
  if (!title || !body) fail('件名と本文を入れてください。');
  var now = nowStr();
  updateRow('連絡', m._row, { '件名': title, '本文': body, '訂正日時': now });
  log_(u.staff['氏名'], '連絡の訂正', m['連絡ID'], m['件名'] + ' → ' + title);
  var n = 0;
  if (d.renotify) {
    var fams = targetFamilies(m['対象種別'], m['対象']);
    var r = pushFamilies(fams, '連絡が訂正されました：' + title, linkFor('家庭', 'm=' + m['連絡ID']));
    for (var k in r.ok) n++;
  }
  return { correctedAt: now, pushed: n };
}

function cancelMessage(u, d) {
  var m = findBy('連絡', '連絡ID', d.id);
  if (!m || m['起票'] !== 'スタッフ') fail('この連絡は取り消せません。');
  if (m['状態'] === '取り消し') return { canceled: true };
  updateRow('連絡', m._row, { '状態': '取り消し' });
  log_(u.staff['氏名'], '連絡の取り消し', m['連絡ID'], m['件名']);
  return { canceled: true };
}

function listSent(u) {
  var msgs = readTable('連絡');
  var dels = readTable('配信');
  var stat = {}, i;
  for (i = 0; i < dels.length; i++) {
    var k = dels[i]['連絡ID'];
    if (!stat[k]) stat[k] = { total: 0, read: 0, confirmed: 0 };
    stat[k].total++;
    if (dels[i]['既読日時']) stat[k].read++;
    if (dels[i]['確認日時']) stat[k].confirmed++;
  }
  var names = nameMap('スタッフ', 'スタッフID', '氏名');
  var sent = [], drafts = [], scheduled = [];
  for (i = msgs.length - 1; i >= 0; i--) {
    var m = msgs[i];
    if (m['起票'] !== 'スタッフ') continue;
    var s = stat[m['連絡ID']] || { total: 0, read: 0, confirmed: 0 };
    var item = { id: m['連絡ID'], title: m['件名'], at: m['送信日時'], scheduleAt: m['送信予定日時'], state: m['状態'],
      target: describeTarget(m['対象種別'], m['対象']), confirm: m['確認ボタン'] === '1', urgent: m['至急'] === '1',
      corrected: m['訂正日時'], by: names[m['送信者ID']] || '', total: s.total, read: s.read, confirmed: s.confirmed };
    if (m['状態'] === '下書き') drafts.push(item);
    else if (m['状態'] === '予約') scheduled.push(item);
    else if (m['状態'] === '送信済み' || m['状態'] === '取り消し') sent.push(item);
  }
  return { sent: sent, drafts: drafts, scheduled: scheduled };
}

function getDelivery(u, d) {
  var m = findBy('連絡', '連絡ID', d.id);
  if (!m) fail('この連絡が見つかりません。');
  var fams = indexBy(readTable('家庭'), '家庭ID');
  var dels = readTable('配信');
  var devs = readTable('端末');
  var pushable = {};
  for (var j = 0; j < devs.length; j++) {
    if (devs[j]['種別'] === '家庭' && devs[j]['状態'] === '有効' && devs[j]['通知'] === 'オン' && devs[j]['プッシュ用トークン']) pushable[devs[j]['持ち主ID']] = true;
  }
  var rows = [];
  for (var i = 0; i < dels.length; i++) {
    var dl = dels[i];
    if (dl['連絡ID'] !== m['連絡ID']) continue;
    var f = fams[dl['家庭ID']] || {};
    rows.push({ familyId: dl['家庭ID'], name: (f['選手名'] || '') + ' 保護者', registered: !!f['登録日時'],
      readAt: dl['既読日時'], confirmedAt: dl['確認日時'], method: pushable[dl['家庭ID']] ? '通知' : (f['通知メール'] ? 'メール' : 'なし'),
      status: dl['対応状況'] });
  }
  var needConfirm = m['確認ボタン'] === '1';
  rows.sort(function (a, b) {
    var ka = needConfirm ? (a.confirmedAt ? 2 : 0) + (a.readAt ? 1 : 0) : (a.readAt ? 1 : 0);
    var kb = needConfirm ? (b.confirmedAt ? 2 : 0) + (b.readAt ? 1 : 0) : (b.readAt ? 1 : 0);
    return ka - kb;
  });
  var doc = m['資料ID'] ? findBy('資料', '資料ID', m['資料ID']) : null;
  var by = m['送信者ID'] ? (nameMap('スタッフ', 'スタッフID', '氏名')[m['送信者ID']] || '') : '';
  return { id: m['連絡ID'], by: by, title: m['件名'], body: m['本文'], at: m['送信日時'], scheduleAt: m['送信予定日時'], state: m['状態'],
    corrected: m['訂正日時'], confirm: needConfirm, urgent: m['至急'] === '1', target: describeTarget(m['対象種別'], m['対象']),
    docTitle: doc ? doc['題名'] : '', docId: m['資料ID'], targetType: m['対象種別'] || '全家庭', targetIds: splitList(m['対象']), rows: rows };
}

// 確認がまだ（確認ボタンがない連絡は未読）の家庭にだけ、もう一度知らせる
function renotify(u, d) {
  var m = findBy('連絡', '連絡ID', d.id);
  if (!m || m['状態'] !== '送信済み') fail('この連絡は知らせ直せません。');
  var dels = readTable('配信');
  var fams = indexBy(readTable('家庭'), '家庭ID');
  var targets = [], dlOf = {};
  for (var i = 0; i < dels.length; i++) {
    var dl = dels[i];
    if (dl['連絡ID'] !== m['連絡ID']) continue;
    var pending = m['確認ボタン'] === '1' ? !dl['確認日時'] : !dl['既読日時'];
    if (pending && fams[dl['家庭ID']]) { targets.push(fams[dl['家庭ID']]); dlOf[dl['家庭ID']] = dl; }
  }
  if (!targets.length) return { total: 0, push: 0, mail: 0 };
  var r = pushFamilies(targets, 'もう一度お知らせします：' + m['件名'], linkFor('家庭', 'm=' + m['連絡ID']));
  var outN = { total: targets.length, push: 0, mail: 0 };
  for (i = 0; i < targets.length; i++) {
    var fid = targets[i]['家庭ID'];
    if (r.ok[fid]) outN.push++;
    else if (targets[i]['通知メール']) {
      // 19時のまとめメールにもう一度入れる
      updateRow('配信', dlOf[fid]._row, { '通知方法': 'メール', 'メール送信日時': '', '既読日時': m['確認ボタン'] === '1' ? dlOf[fid]['既読日時'] : '' });
      outN.mail++;
    }
  }
  log_(u.staff['氏名'], '再通知', m['連絡ID'], m['件名'] + '（' + targets.length + '家庭）');
  return outN;
}

/* ================= スタッフ：受信・やりとり ================= */

function listInbox(u) {
  var msgs = indexBy(readTable('連絡'), '連絡ID');
  var dels = readTable('配信');
  var posts = readTable('やりとり');
  var fams = indexBy(readTable('家庭'), '家庭ID');
  var names = nameMap('スタッフ', 'スタッフID', '氏名');
  var last = {}, hasFamilyPost = {}, i;
  for (i = 0; i < posts.length; i++) {
    var p = posts[i], key = p['連絡ID'] + ':' + p['家庭ID'];
    if (p['書いた人の種別'] === '家庭') hasFamilyPost[key] = true;
    if (!last[key] || p['日時'] >= last[key]['日時']) last[key] = p;
  }
  var threads = [];
  for (i = 0; i < dels.length; i++) {
    var dl = dels[i], k = dl['連絡ID'] + ':' + dl['家庭ID'];
    var m = msgs[dl['連絡ID']];
    if (!m || m['状態'] === '取り消し') continue;
    var fromFamily = m['起票'] === '家庭';
    if (!fromFamily && !hasFamilyPost[k]) continue;
    var lp = last[k];
    var f = fams[dl['家庭ID']] || {};
    threads.push({
      id: m['連絡ID'], familyId: dl['家庭ID'], name: (f['選手名'] || '') + ' 保護者', title: m['件名'], fromFamily: fromFamily,
      lastBody: excerpt(lp ? lp['本文'] : m['本文'], 40), lastAt: lp ? lp['日時'] : m['送信日時'],
      lastFrom: lp ? lp['書いた人の種別'] : '家庭', lastBy: lp && lp['書いた人の種別'] === 'スタッフ' ? (names[lp['書いた人のID']] || '') : '',
      status: dl['対応状況'] || '未対応',
      by: names[dl['対応者ID']] || '', doneAt: dl['対応日時']
    });
  }
  threads.sort(function (a, b) { return a.lastAt < b.lastAt ? 1 : (a.lastAt > b.lastAt ? -1 : 0); });
  return { threads: threads };
}

function countInbox() {
  var t = listInbox(null).threads, n = 0;
  for (var i = 0; i < t.length; i++) if (t[i].status === '未対応') n++;
  return n;
}

function getThread(u, d) {
  var m = findBy('連絡', '連絡ID', d.id);
  var dl = m ? deliveryRow(m['連絡ID'], d.familyId) : null;
  if (!m || !dl) fail('このやりとりが見つかりません。画面を開き直してください。');
  var f = findBy('家庭', '家庭ID', d.familyId) || {};
  var names = nameMap('スタッフ', 'スタッフID', '氏名');
  return {
    id: m['連絡ID'], familyId: d.familyId, name: (f['選手名'] || '') + ' 保護者', fromFamily: m['起票'] === '家庭',
    title: m['件名'], body: m['本文'], at: m['送信日時'], sentBy: m['起票'] === 'スタッフ' ? (names[m['送信者ID']] || '') : '',
    status: dl['対応状況'] || '未対応', by: names[dl['対応者ID']] || '',
    posts: threadPosts(m['連絡ID'], d.familyId, 'staff')
  };
}

function setThreadStatus(u, d) {
  var dl = deliveryRow(d.id, d.familyId);
  if (!dl) fail('このやりとりが見つかりません。');
  var done = d.status === '対応済み';
  updateRow('配信', dl._row, { '対応状況': done ? '対応済み' : '未対応', '対応者ID': done ? u.id : '', '対応日時': done ? nowStr() : '' });
  return { status: done ? '対応済み' : '未対応' };
}

/* ================= 資料 ================= */

function listDocs(u) {
  var rows = readTable('資料');
  var evs = indexBy(readTable('大会'), '大会ID');
  var names = u.type === 'スタッフ' ? nameMap('スタッフ', 'スタッフID', '氏名') : {};
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    if (r['状態'] === '削除') continue;
    if (u.type === '家庭' && !familyCanSee(u.family, r['対象種別'], r['対象'])) continue;
    var ev = evs[r['大会ID']];
    var item = { id: r['資料ID'], title: r['題名'], category: r['分類'], eventId: r['大会ID'], eventName: ev ? ev['大会名'] : '',
      eventDate: ev ? ev['開始日'] : '', kind: r['URL'] ? 'リンク' : 'ファイル', url: r['URL'], postedAt: r['掲載日'], replacedAt: r['差し替え日時'] };
    if (u.type === 'スタッフ') { item.target = describeTarget(r['対象種別'], r['対象']); item.targetType = r['対象種別']; item.targetIds = splitList(r['対象']); item.by = names[r['登録者']] || ''; }
    else item.audience = audienceFor_(r['対象種別'], r['対象']);
    list.push(item);
  }
  return { docs: list };
}

// ファイルはDriveの共有リンクを使わず、見てよいかを確かめてからGASが中身を返す
function getFile(u, d) {
  var r = findBy('資料', '資料ID', d.id);
  if (!r || r['状態'] === '削除') fail('この資料は見られません。削除されたか、差し替えられた可能性があります。');
  if (u.type === '家庭' && !familyCanSee(u.family, r['対象種別'], r['対象'])) fail('この資料は見られません。');
  if (r['URL']) return { kind: 'リンク', url: r['URL'], title: r['題名'] };
  var file = DriveApp.getFileById(r['ファイルID']);
  var blob = file.getBlob();
  return { kind: 'ファイル', title: r['題名'], name: file.getName(), mime: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) };
}

function saveDoc(u, d) {
  var title = String(d.title || '').trim();
  if (!title) fail('題名を入れてください。');
  var type = d.targetType === 'タグ' || d.targetType === '家庭' ? d.targetType : '全家庭';
  var target = type === '全家庭' ? '' : joinList(d.target);
  if (!targetFamilies(type, target).length) fail('見せる家庭が０家庭です。選び直してください。');
  var url = String(d.url || '').trim();
  if (url && !/^https?:\/\//.test(url)) fail('リンクは http から始まるURLを入れてください。');
  var fileId = '';
  if (d.base64) fileId = saveFile_(d.category, d.fileName, d.mimeType, d.base64);
  var now = nowStr();
  if (d.id) {
    var cur = findBy('資料', '資料ID', d.id);
    if (!cur || cur['状態'] === '削除') fail('この資料が見つかりません。');
    var f = { '題名': title, '分類': d.category || '', '大会ID': d.eventId || '', '対象種別': type, '対象': target };
    if (fileId || (url && url !== cur['URL'])) {
      if (fileId) { f['ファイルID'] = fileId; f['URL'] = ''; } else { f['URL'] = url; f['ファイルID'] = ''; }
      f['差し替え日時'] = now;
      if (cur['ファイルID']) renameOld_(cur['ファイルID']);
    }
    updateRow('資料', cur._row, f);
    if (!fileId && cur['ファイルID'] && (d.category || '') !== (cur['分類'] || '')) {
      try { DriveApp.getFileById(cur['ファイルID']).moveTo(docFolder_(d.category)); } catch (e) { /* 移せなくても資料はそのまま見られる */ }
    }
    log_(u.staff['氏名'], '資料の変更', d.id, title + (f['差し替え日時'] ? '（差し替え）' : ''));
    var nt1 = d.notify && f['差し替え日時'] ? notifyDoc_(u, d, d.id, title, true) : 0;
    return { id: d.id, replaced: !!f['差し替え日時'], notified: nt1 };
  }
  if (!fileId && !url) fail('ファイルを選ぶか、リンクを入れてください。');
  var id = newId('F');
  appendRow('資料', { '資料ID': id, '題名': title, '分類': d.category || '', '大会ID': d.eventId || '', 'ファイルID': fileId, 'URL': url,
    '対象種別': type, '対象': target, '掲載日': now, '差し替え日時': '', '登録者': u.id, '状態': '公開' });
  log_(u.staff['氏名'], '資料の追加', id, title);
  var nt2 = d.notify ? notifyDoc_(u, d, id, title, false) : 0;
  return { id: id, notified: nt2 };
}

// 資料を載せた（差し替えた）ことを、見せる家庭に連絡として知らせる
function notifyDoc_(u, d, id, title, replaced) {
  var r = sendMessage(u, { targetType: d.targetType, target: d.target, docId: id,
    title: title + (replaced ? 'を差し替えました' : 'を載せました'),
    body: '「' + title + '」を「資料」' + (replaced ? 'で新しいものに差し替えました' : 'に載せました') + '。下の資料を開いてご覧ください。' });
  return r.total || 0;
}

function deleteDoc(u, d) {
  var cur = findBy('資料', '資料ID', d.id);
  if (!cur) fail('この資料が見つかりません。');
  updateRow('資料', cur._row, { '状態': '削除' });
  log_(u.staff['氏名'], '資料の削除', d.id, cur['題名']);
  return { deleted: true };
}

function saveFile_(category, name, mime, b64) {
  var bytes = Utilities.base64Decode(b64);
  if (bytes.length > MAX_UPLOAD_BYTES) fail('ファイルが５MBを超えています。小さくしてから選んでください。');
  var root = DriveApp.getFolderById(setting('写真フォルダID'));
  var sub = docFolder_(category);
  var file = sub.createFile(Utilities.newBlob(bytes, mime || 'application/octet-stream', name || 'file'));
  return file.getId(); // 共有設定は変えない（GASが中身を返す）
}

// 資料のファイルは「強化指定事業システム_ファイル」の中の、分類ごとのフォルダに入れる
var DOC_FOLDERS = { '通信': '選抜通信', '予定': '予定', '参加計画・要項': '参加計画・要項' };
function docFolder_(category) {
  var root = DriveApp.getFolderById(setting('写真フォルダID'));
  return folderIn_(root, DOC_FOLDERS[category] || 'そのほか');
}

// いまある資料のファイルを、分類ごとのフォルダに移す（何度実行してもよい）
function organizeDocFolders() {
  var rows = readTable('資料'), n = 0;
  for (var i = 0; i < rows.length; i++) {
    if (!rows[i]['ファイルID'] || rows[i]['状態'] === '削除') continue;
    try { DriveApp.getFileById(rows[i]['ファイルID']).moveTo(docFolder_(rows[i]['分類'])); n++; } catch (e) { Logger.log(rows[i]['題名'] + '：移せませんでした（' + e.message + '）'); }
  }
  Logger.log(n + '件のファイルを分類ごとのフォルダに移しました');
}

function renameOld_(fileId) {
  try {
    var f = DriveApp.getFileById(fileId);
    if (f.getName().indexOf('旧版_') !== 0) f.setName('旧版_' + f.getName());
  } catch (e) { /* 見つからなくてもよい */ }
}

function folderIn_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

/* ================= 大会（第１段階は一覧と設定だけ） ================= */

function eventList(forFamily) {
  var rows = readTable('大会');
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (forFamily && r['写真の公開'] !== '保護者に公開' && r['結果の公開'] !== '保護者に公開') continue;
    list.push({ id: r['大会ID'], name: r['大会名'], start: r['開始日'], end: r['終了日'], place: r['会場'], tags: splitList(r['対象タグ']),
      scoreId: r['スコア大会ID'], photo: r['写真の公開'] || 'スタッフのみ', result: r['結果の公開'] || 'スタッフのみ', range: r['結果の範囲'] || '自分の子の試合', note: r['保護者への補足'] || '' });
  }
  list.sort(function (a, b) { return a.start < b.start ? 1 : (a.start > b.start ? -1 : 0); });
  return list;
}

function listEvents(u) {
  if (u.type === '家庭') return planFor_(u);
  return { events: eventList(false) };
}

/* ================= 記録写真（いまはスタッフだけが見る） ================= */
// ドライブ：強化指定事業システム_ファイル／写真／0111_第１回練習会／2027-01-11／20270111_143005_xxx.jpg
// 縮小版は 写真／_縮小版 にまとめる（画面の一覧用）

function photoRoot_() { return folderIn_(DriveApp.getFolderById(setting('写真フォルダID')), '写真'); }

function eventFolder_(ev) {
  if (ev['写真フォルダID']) { try { return DriveApp.getFolderById(ev['写真フォルダID']); } catch (e) { /* 消えていたら作り直す */ } }
  var st = String(ev['開始日'] || '').replace(/\//g, '');
  var f = folderIn_(photoRoot_(), (st.length === 8 ? st.slice(4) + '_' : '') + String(ev['大会名'] || '強化事業').replace(/[\\\/:*?"<>|]/g, ''));
  updateRow('大会', ev._row, { '写真フォルダID': f.getId() });
  return f;
}

function listPhotoEvents(u) {
  var evs = eventList(false), photos = readTable('写真'), cnt = {}, i;
  for (i = 0; i < photos.length; i++) if (photos[i]['表示'] !== '削除') cnt[photos[i]['大会ID']] = (cnt[photos[i]['大会ID']] || 0) + 1;
  for (i = 0; i < evs.length; i++) evs[i].photos = cnt[evs[i].id] || 0;
  evs.sort(function (a, b) { return a.start < b.start ? -1 : (a.start > b.start ? 1 : 0); });
  return { events: evs, today: nowStr().slice(0, 10) };
}

function listPhotos(u, d) {
  var ev = findBy('大会', '大会ID', d.eventId);
  if (!ev) fail('この強化事業が見つかりません。');
  var rows = readTable('写真'), names = nameMap('スタッフ', 'スタッフID', '氏名'), list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r['大会ID'] !== d.eventId || r['表示'] === '削除') continue;
    list.push({ id: r['写真ID'], date: r['撮影日'] || String(r['登録日時']).slice(0, 10), at: r['撮影日時'] || r['登録日時'],
      by: names[r['登録者']] || '', mine: r['登録者'] === u.id });
  }
  list.sort(function (a, b) { return a.at < b.at ? 1 : (a.at > b.at ? -1 : 0); });
  var folderUrl = '';
  if (u.admin) { try { folderUrl = eventFolder_(ev).getUrl(); } catch (e) { folderUrl = ''; } }
  return { event: { id: ev['大会ID'], name: ev['大会名'], start: ev['開始日'], end: ev['終了日'], place: ev['会場'] }, photos: list, canDeleteAll: !!u.admin, folderUrl: folderUrl };
}

function photoThumbs(u, d) {
  var ids = [].concat(d.ids || []).slice(0, 24), want = {}, out = {}, i;
  for (i = 0; i < ids.length; i++) want[ids[i]] = true;
  var rows = readTable('写真');
  for (i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!want[r['写真ID']] || r['表示'] === '削除') continue;
    try { out[r['写真ID']] = Utilities.base64Encode(DriveApp.getFileById(r['縮小版ファイルID'] || r['ファイルID']).getBlob().getBytes()); } catch (e) { out[r['写真ID']] = ''; }
  }
  return { thumbs: out };
}

function getPhoto(u, d) {
  var r = findBy('写真', '写真ID', d.id);
  if (!r || r['表示'] === '削除') fail('この写真は見られません。削除された可能性があります。');
  var f = DriveApp.getFileById(r['表示用ファイルID'] || r['ファイルID']);
  var name = String(r['撮影日時'] || '').replace(/[\/: ]/g, '').replace(/^(\d{8})(\d{6})$/, '$1_$2') || f.getName().replace(/\.[^.]+$/, '');
  return { name: name + '_' + r['写真ID'].slice(-3) + '.jpg', mime: 'image/jpeg', base64: Utilities.base64Encode(f.getBlob().getBytes()) };
}

function uploadPhoto(u, d) {
  var ev = findBy('大会', '大会ID', d.eventId);
  if (!ev) fail('この強化事業が見つかりません。画面を開き直してください。');
  if (!d.full) fail('写真が空でした。もう一度選んでください。');
  var full = Utilities.base64Decode(d.full);
  if (full.length > 8 * 1024 * 1024) fail('写真が大きすぎます。');
  var at = /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/.test(String(d.takenAt || '')) ? d.takenAt : nowStr();
  var day = at.slice(0, 10).replace(/\//g, '-');
  var id = newId('P');
  var base = at.replace(/[\/: ]/g, '').replace(/^(\d{8})(\d{6})$/, '$1_$2') + '_' + id.slice(-3);
  var dayFolder = folderIn_(eventFolder_(ev), day);
  var f = dayFolder.createFile(Utilities.newBlob(full, 'image/jpeg', base + '.jpg'));
  var thumbId = '';
  if (d.thumb) thumbId = folderIn_(photoRoot_(), '_縮小版').createFile(Utilities.newBlob(Utilities.base64Decode(d.thumb), 'image/jpeg', base + '_小.jpg')).getId();
  appendRow('写真', { '写真ID': id, '大会ID': ev['大会ID'], 'ファイルID': f.getId(), '縮小版ファイルID': thumbId, '登録者': u.id,
    '登録日時': nowStr(), '表示': '表示', '撮影日時': at, '撮影日': day });
  return { id: id, date: day };
}

function deletePhoto(u, d) {
  var r = findBy('写真', '写真ID', d.id);
  if (!r || r['表示'] === '削除') return { deleted: true };
  if (r['登録者'] !== u.id && !u.admin) fail('ほかの人が入れた写真は、管理者だけが削除できます。');
  updateRow('写真', r._row, { '表示': '削除' });
  try { DriveApp.getFileById(r['ファイルID']).setTrashed(true); } catch (e) { /* なくてよい */ }
  try { if (r['縮小版ファイルID']) DriveApp.getFileById(r['縮小版ファイルID']).setTrashed(true); } catch (e) { /* なくてよい */ }
  try { if (r['表示用ファイルID']) DriveApp.getFileById(r['表示用ファイルID']).setTrashed(true); } catch (e) { /* なくてよい */ }
  log_(u.staff['氏名'], '写真の削除', r['写真ID'], r['撮影日']);
  return { deleted: true };
}

// 管理者がドライブの事業フォルダに直接入れた写真を、アプリで見られるようにする（10分ごと）
// 事業フォルダの直下に入れた写真は、撮った日のフォルダに移す。縮小版と表示用（長い辺2048）はドライブの縮小画像から作る
function importDrivePhotos() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  var added = 0;
  try {
    var known = {}, rows = readTable('写真'), i;
    for (i = 0; i < rows.length; i++) known[rows[i]['ファイルID']] = true;
    var st = readTable('スタッフ'), adminId = '';
    for (i = 0; i < st.length; i++) if (st[i]['権限'] === '管理者' && st[i]['状態'] !== '停止') { adminId = st[i]['スタッフID']; break; }
    var evs = readTable('大会'), limit = 25, t0 = Date.now();
    for (i = 0; i < evs.length && added < limit && Date.now() - t0 < 240000; i++) {
      if (!evs[i]['写真フォルダID']) continue;
      var evFolder;
      try { evFolder = DriveApp.getFolderById(evs[i]['写真フォルダID']); } catch (e) { continue; }
      var targets = [], it = evFolder.getFiles();
      while (it.hasNext()) targets.push({ file: it.next(), day: '' });
      var subs = evFolder.getFolders();
      while (subs.hasNext()) {
        var sub = subs.next(), nm = sub.getName();
        var fit = sub.getFiles();
        while (fit.hasNext()) targets.push({ file: fit.next(), day: /^\d{4}-\d{2}-\d{2}$/.test(nm) ? nm : '' });
      }
      for (var j = 0; j < targets.length && added < limit; j++) {
        var f = targets[j].file;
        if (known[f.getId()] || String(f.getMimeType()).indexOf('image/') !== 0) continue;
        if (importOnePhoto_(evs[i], evFolder, f, targets[j].day, adminId)) { known[f.getId()] = true; added++; }
      }
    }
  } finally {
    lock.releaseLock();
  }
  if (added) Logger.log('ドライブの写真を ' + added + '枚 取り込みました');
  return added;
}

function importOnePhoto_(ev, evFolder, f, folderDay, adminId) {
  var meta = driveMeta_(f.getId());
  var small = meta.thumbnailLink ? driveThumb_(meta.thumbnailLink, 400) : null;
  var old = Date.now() - f.getDateCreated().getTime() > 24 * 3600 * 1000;
  if (!small && !old) return false; // ドライブの縮小画像ができるまで、次の回に回す
  var at = '';
  var tm = meta.imageMediaMetadata && meta.imageMediaMetadata.time;
  var m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(String(tm || ''));
  if (m && m[1] !== '0000') at = m[1] + '/' + m[2] + '/' + m[3] + ' ' + m[4] + ':' + m[5] + ':' + m[6];
  else if (folderDay) at = folderDay.replace(/-/g, '/') + ' 00:00:00';
  else at = Utilities.formatDate(f.getDateCreated(), TZ, 'yyyy/MM/dd HH:mm:ss');
  var day = folderDay || at.slice(0, 10).replace(/\//g, '-');
  if (!folderDay) f.moveTo(folderIn_(evFolder, day));
  var id = newId('P');
  var base = at.replace(/[\/: ]/g, '').replace(/^(\d{8})(\d{6})$/, '$1_$2') + '_' + id.slice(-3);
  var thumbs = folderIn_(photoRoot_(), '_縮小版');
  var thumbId = small ? thumbs.createFile(small.setName(base + '_小.jpg')).getId() : '';
  var big = meta.thumbnailLink ? driveThumb_(meta.thumbnailLink, 2048) : null;
  var bigId = big ? thumbs.createFile(big.setName(base + '_中.jpg')).getId() : '';
  appendRow('写真', { '写真ID': id, '大会ID': ev['大会ID'], 'ファイルID': f.getId(), '縮小版ファイルID': thumbId, '表示用ファイルID': bigId,
    '登録者': adminId, '登録日時': nowStr(), '表示': '表示', '撮影日時': at, '撮影日': day });
  return true;
}

function driveMeta_(fileId) {
  try {
    var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?fields=thumbnailLink,imageMediaMetadata(time)',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : {};
  } catch (e) { return {}; }
}

function driveThumb_(link, size) {
  try {
    var r = UrlFetchApp.fetch(String(link).replace(/=s\d+(-c)?$/, '') + '=s' + size,
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    return Utilities.newBlob(r.getBlob().getBytes(), 'image/jpeg');
  } catch (e) { return null; }
}

/* ================= 管理 ================= */

function adminListFamilies() {
  var fams = readTable('家庭');
  var tagsOf = familyTagMap();
  var devs = readTable('端末');
  var cnt = {}, push = {}, i;
  for (i = 0; i < devs.length; i++) {
    if (devs[i]['種別'] !== '家庭' || devs[i]['状態'] !== '有効') continue;
    cnt[devs[i]['持ち主ID']] = (cnt[devs[i]['持ち主ID']] || 0) + 1;
    if (devs[i]['通知'] === 'オン') push[devs[i]['持ち主ID']] = true;
  }
  var list = [];
  for (i = 0; i < fams.length; i++) {
    var f = fams[i];
    list.push({ id: f['家庭ID'], name: f['選手名'], playerId: f['選手ID'], gender: f['性別'], code: fmtCode(f['登録コード']),
      registered: !!f['登録日時'], devices: cnt[f['家庭ID']] || 0, push: !!push[f['家庭ID']], email: !!f['通知メール'],
      tags: tagsOf[f['家庭ID']] || [], status: f['状態'] || '利用中', memo: f['メモ'], classText: f['区分の表示'] || '' });
  }
  list.sort(function (a, b) {
    if (a.registered !== b.registered) return a.registered ? 1 : -1;
    return a.id < b.id ? -1 : 1;
  });
  return { families: list, tags: tagList(), limit: deviceLimit(), classOpen: setting('Ａ・Ｂの公開'), className: { A: setting('区分Ａの名前'), B: setting('区分Ｂの名前') } };
}

function adminSaveFamily(u, d) {
  var name = String(d.name || '').trim();
  if (!name) fail('選手名を入れてください。');
  var gender = d.gender === '女子' ? '女子' : (d.gender === '男子' ? '男子' : '');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var id;
  try {
    var f = { '選手名': name, '選手ID': String(d.playerId || '').trim(), '性別': gender, 'メモ': String(d.memo || ''), '状態': d.status === '停止' ? '停止' : '利用中' };
    if (d.classText !== undefined) f['区分の表示'] = String(d.classText || '').trim();
    if (d.id) {
      var cur = findBy('家庭', '家庭ID', d.id);
      if (!cur) fail('この家庭が見つかりません。');
      updateRow('家庭', cur._row, f);
      id = d.id;
      if (f['状態'] === '停止' && cur['状態'] !== '停止') stopDevices_('家庭', id);
    } else {
      id = nextId('家庭', '家庭ID', 'F', 3);
      f['家庭ID'] = id; f['登録コード'] = newCode(); f['コード状態'] = '有効';
      appendRow('家庭', f);
    }
    if (d.tags) setFamilyTags_(id, d.tags, gender);
  } finally {
    lock.releaseLock();
  }
  log_(u.staff['氏名'], d.id ? '家庭の変更' : '家庭の追加', id, name);
  return { id: id };
}

// 性別と同じ名前のタグ（男子・女子）は、性別に合わせて付け外しする
function setFamilyTags_(fid, tagIds, gender) {
  var tags = tagList();
  var want = [], i;
  for (i = 0; i < tagIds.length; i++) want.push(tagIds[i]);
  for (i = 0; i < tags.length; i++) {
    if (tags[i].name === '男子' || tags[i].name === '女子') {
      var idx = want.indexOf(tags[i].id);
      if (tags[i].name === gender && idx < 0) want.push(tags[i].id);
      if (tags[i].name !== gender && idx >= 0) want.splice(idx, 1);
    }
  }
  var rows = readTable('タグ割当'), del = [];
  for (i = 0; i < rows.length; i++) if (rows[i]['家庭ID'] === fid) del.push(rows[i]._row);
  deleteRows_('タグ割当', del);
  var add = [];
  for (i = 0; i < want.length; i++) add.push({ 'タグID': want[i], '家庭ID': fid });
  appendRows('タグ割当', add);
}

function stopDevices_(type, ownerId) {
  var devs = activeDevices(type, ownerId);
  for (var i = 0; i < devs.length; i++) updateRow('端末', devs[i]._row, { '状態': '停止', '通知': 'オフ', 'プッシュ用トークン': '' });
}

function adminIssueCode(u, d) {
  var code = newCode();
  if (d.familyId) {
    var f = findBy('家庭', '家庭ID', d.familyId);
    if (!f) fail('この家庭が見つかりません。');
    updateRow('家庭', f._row, { '登録コード': code, 'コード状態': '有効' });
    log_(u.staff['氏名'], '登録コードの再発行', f['家庭ID'], f['選手名']);
  } else {
    var s = findBy('スタッフ', 'スタッフID', d.staffId);
    if (!s) fail('このスタッフが見つかりません。');
    updateRow('スタッフ', s._row, { '登録コード': code });
    log_(u.staff['氏名'], '登録コードの再発行', s['スタッフID'], s['氏名']);
  }
  return { code: fmtCode(code) };
}

function adminListStaff() {
  var rows = readTable('スタッフ');
  var devs = readTable('端末');
  var cnt = {};
  for (var j = 0; j < devs.length; j++) if (devs[j]['種別'] === 'スタッフ' && devs[j]['状態'] === '有効') cnt[devs[j]['持ち主ID']] = (cnt[devs[j]['持ち主ID']] || 0) + 1;
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    list.push({ id: rows[i]['スタッフID'], name: rows[i]['氏名'], role: rows[i]['権限'], code: fmtCode(rows[i]['登録コード']),
      email: !!rows[i]['通知メール'], status: rows[i]['状態'] || '利用中', devices: cnt[rows[i]['スタッフID']] || 0 });
  }
  return { staff: list };
}

function adminSaveStaff(u, d) {
  var name = String(d.name || '').trim();
  if (!name) fail('氏名を入れてください。');
  var role = d.role === '管理者' ? '管理者' : 'スタッフ';
  var status = d.status === '停止' ? '停止' : '利用中';
  var f = { '氏名': name, '権限': role, '状態': status };
  // メールアドレスは画面に出さない。入れたときだけ書き換える
  if (d.email) {
    var em = String(d.email).replace(/\s/g, '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) fail('メールアドレスの形が正しくありません。');
    f['通知メール'] = em;
  }
  if (d.id) {
    var cur = findBy('スタッフ', 'スタッフID', d.id);
    if (!cur) fail('このスタッフが見つかりません。');
    if (cur['権限'] === '管理者' && (role !== '管理者' || status === '停止') && adminCount_() <= 1) fail('管理者が０人になるため変えられません。先に別の人を管理者にしてください。');
    updateRow('スタッフ', cur._row, f);
    if (status === '停止' && cur['状態'] !== '停止') stopDevices_('スタッフ', d.id);
    log_(u.staff['氏名'], 'スタッフの変更', d.id, name + '（' + role + '・' + status + '）');
    return { id: d.id };
  }
  var id = nextId('スタッフ', 'スタッフID', 'S', 3);
  f['スタッフID'] = id; f['登録コード'] = newCode();
  appendRow('スタッフ', f);
  log_(u.staff['氏名'], 'スタッフの追加', id, name);
  return { id: id };
}

// 氏名を１行に１人ずつ受け取り、権限「スタッフ」でまとめて追加する。同じ氏名がすでにいれば追加しない
function adminBulkStaff(u, d) {
  var names = d.names || [];
  if (typeof names === 'string') names = names.split(/\r?\n/);
  var have = {}, rows = readTable('スタッフ'), i;
  for (i = 0; i < rows.length; i++) have[String(rows[i]['氏名']).replace(/\s/g, '')] = true;
  var added = [], skipped = [];
  for (i = 0; i < names.length; i++) {
    var name = String(names[i] || '').replace(/^[\s　]+|[\s　]+$/g, '');
    if (!name) continue;
    var k = name.replace(/\s/g, '');
    if (have[k]) { skipped.push(name); continue; }
    if (added.length >= 50) fail('一度に追加できるのは50人までです。');
    have[k] = true;
    added.push(adminSaveStaff(u, { name: name, role: 'スタッフ' }).id);
  }
  return { added: added.length, skipped: skipped };
}

function adminCount_() {
  var rows = readTable('スタッフ'), n = 0;
  for (var i = 0; i < rows.length; i++) if (rows[i]['権限'] === '管理者' && rows[i]['状態'] !== '停止') n++;
  return n;
}

function adminSaveTag(u, d) {
  if (d.remove) {
    var t = findBy('タグ', 'タグID', d.id);
    if (!t) return { removed: true };
    deleteRows_('タグ', [t._row]);
    var rows = readTable('タグ割当'), del = [];
    for (var i = 0; i < rows.length; i++) if (rows[i]['タグID'] === d.id) del.push(rows[i]._row);
    deleteRows_('タグ割当', del);
    log_(u.staff['氏名'], 'タグの削除', d.id, t['タグ名']);
    return { removed: true };
  }
  var name = String(d.name || '').trim();
  if (!name) fail('タグ名を入れてください。');
  var f = { 'タグ名': name, '説明': String(d.desc || ''), '並び順': String(d.order || '') };
  if (d.id) {
    var cur = findBy('タグ', 'タグID', d.id);
    if (!cur) fail('このタグが見つかりません。');
    updateRow('タグ', cur._row, f);
    return { id: d.id };
  }
  var id = nextId('タグ', 'タグID', 'T', 2);
  f['タグID'] = id;
  appendRow('タグ', f);
  return { id: id };
}

// 複数の家庭にまとめてタグを付ける・外す
function adminAssignTag(u, d) {
  var ids = d.familyIds || [];
  var rows = readTable('タグ割当');
  var has = {}, i;
  for (i = 0; i < rows.length; i++) if (rows[i]['タグID'] === d.tagId) has[rows[i]['家庭ID']] = rows[i];
  if (d.mode === 'remove') {
    var del = [];
    for (i = 0; i < ids.length; i++) if (has[ids[i]]) del.push(has[ids[i]]._row);
    deleteRows_('タグ割当', del);
  } else {
    var add = [];
    for (i = 0; i < ids.length; i++) if (!has[ids[i]]) add.push({ 'タグID': d.tagId, '家庭ID': ids[i] });
    appendRows('タグ割当', add);
  }
  var t = findBy('タグ', 'タグID', d.tagId);
  log_(u.staff['氏名'], d.mode === 'remove' ? 'タグを外す' : 'タグを付ける', d.tagId, (t ? t['タグ名'] : '') + '（' + ids.length + '家庭）');
  return { done: ids.length };
}

function adminSaveTemplate(u, d) {
  if (d.remove) {
    var t = findBy('定型文', '定型文ID', d.id);
    if (t) deleteRows_('定型文', [t._row]);
    return { removed: true };
  }
  var name = String(d.name || '').trim();
  if (!name) fail('定型文の題名を入れてください。');
  var f = { '題名': name, '件名': String(d.title || ''), '本文': String(d.body || ''), '並び順': String(d.order || '') };
  if (d.id) {
    var cur = findBy('定型文', '定型文ID', d.id);
    if (!cur) fail('この定型文が見つかりません。');
    updateRow('定型文', cur._row, f);
    return { id: d.id };
  }
  var id = nextId('定型文', '定型文ID', 'P', 2);
  f['定型文ID'] = id;
  appendRow('定型文', f);
  return { id: id };
}

function adminSaveEvent(u, d) {
  var name = String(d.name || '').trim();
  var start = String(d.start || '').replace(/-/g, '/');
  if (!name) fail('大会名を入れてください。');
  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(start)) fail('開始日を入れてください。');
  var end = String(d.end || '').replace(/-/g, '/') || start;
  var f = { '大会名': name, '開始日': start, '終了日': end, '会場': String(d.place || ''), '対象タグ': joinList(d.tags),
    'スコア大会ID': String(d.scoreId || ''), '更新日時': nowStr(), '更新者': u.id };
  if (d.note !== undefined) f['保護者への補足'] = String(d.note || '').trim();
  if (d.id) {
    var cur = findBy('大会', '大会ID', d.id);
    if (!cur) fail('この大会が見つかりません。');
    updateRow('大会', cur._row, f);
    return { id: d.id };
  }
  var id = newId('E');
  f['大会ID'] = id; f['写真の公開'] = 'スタッフのみ'; f['結果の公開'] = 'スタッフのみ'; f['結果の範囲'] = '自分の子の試合';
  appendRow('大会', f);
  log_(u.staff['氏名'], '大会の追加', id, name);
  return { id: id };
}

// 動作確認で気づいたこと（スタッフが画面から送る）
function sendFeedback(u, d) {
  var checked = [].concat(d.checked || []).map(function (x) { return String(x).slice(0, 60); });
  var text = String(d.text || '').trim().slice(0, 3000);
  if (!checked.length && !text) fail('確認できたことに印を付けるか、気づいたことを書いてください。');
  if (nowStr() >= '2026/12/20 17:00:00') fail('気づいたことの受け付けは、12月20日（日）17:00で終わりました。');
  ensureSheet_('意見');
  appendRow('意見', { '日時': nowStr(), 'スタッフID': u.id, '氏名': u.staff['氏名'], '端末': String(d.device || u.device['端末の名前'] || '').slice(0, 80),
    '開き方': String(d.openMode || '').slice(0, 20), '確認できたこと': checked.join('|'), '気づいたこと': text });
  log_(u.staff['氏名'], '気づいたことの送信', u.id, text.slice(0, 40));
  return { ok: true };
}

function adminFeedback() {
  if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName('意見')) return { items: [] };
  var rows = readTable('意見'), list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    list.push({ at: rows[i]['日時'], name: rows[i]['氏名'], device: rows[i]['端末'], mode: rows[i]['開き方'], checked: String(rows[i]['確認できたこと'] || '').split('|').filter(function (x) { return !!x; }), text: rows[i]['気づいたこと'] });
  }
  return { items: list };
}

// シートがなければ作る（setup を実行し直さなくても使えるように）
function ensureSheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName(name)) return;
  var head = SHEETS[name];
  var sh = ss.insertSheet(name);
  sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@');
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  sh.setFrozenRows(1);
}

function adminLog() {
  var rows = readTable('ログ');
  var list = [];
  for (var i = rows.length - 1; i >= 0 && list.length < 200; i--) {
    list.push({ at: rows[i]['日時'], who: rows[i]['利用者'], action: rows[i]['処理'], target: rows[i]['対象'], detail: rows[i]['内容'] });
  }
  return { logs: list };
}

/* ================= 通知（Firebase Cloud Messaging） ================= */

function pushReady() {
  return !!PropertiesService.getScriptProperties().getProperty('FIREBASE_SA');
}

function rememberPortalUrl(u) {
  u = String(u || '').split('?')[0].split('#')[0];
  if (!/^https:\/\//.test(u)) return;
  u = u.replace(/[^\/]*$/, '');
  if (setting('ポータルURL') !== u) setSetting('ポータルURL', u);
}

function portalLink() {
  return (setting('ポータルURL') || '') + 'index.html?from=mail';
}

function linkFor(type, hash) {
  var base = setting('ポータルURL');
  if (!base) return '';
  return base + (type === '家庭' ? 'index.html' : 'staff.html') + (hash ? '#' + hash : '');
}

// 家庭ごとに、通知オンの端末すべてへ送る。ok[家庭ID]：１台でも届いた、tried[家庭ID]：送ろうとした
function pushFamilies(fams, body, link) {
  var devs = readTable('端末');
  var want = {}, i;
  for (i = 0; i < fams.length; i++) want[fams[i]['家庭ID']] = true;
  var list = [];
  for (i = 0; i < devs.length; i++) {
    var dv = devs[i];
    if (dv['種別'] === '家庭' && want[dv['持ち主ID']] && dv['状態'] === '有効' && dv['通知'] === 'オン' && dv['プッシュ用トークン']) list.push(dv);
  }
  var r = pushDevices(list, body, link);
  var ok = {}, tried = {};
  for (i = 0; i < list.length; i++) {
    tried[list[i]['持ち主ID']] = true;
    if (r.ok[list[i]['端末ID']]) ok[list[i]['持ち主ID']] = true;
  }
  return { ok: ok, tried: tried };
}

function notifyStaff(body, link) {
  var devs = readTable('端末');
  var st = indexBy(readTable('スタッフ'), 'スタッフID');
  var list = [];
  for (var i = 0; i < devs.length; i++) {
    var dv = devs[i];
    var s = st[dv['持ち主ID']];
    if (dv['種別'] === 'スタッフ' && s && s['状態'] !== '停止' && dv['状態'] === '有効' && dv['通知'] === 'オン' && dv['プッシュ用トークン']) list.push(dv);
  }
  try { pushDevices(list, body, link); } catch (e) { Logger.log('スタッフへの通知に失敗：' + e.message); }
}

// 端末にプッシュを送る。無効になったトークンは通知オフにする
function pushDevices(list, body, link) {
  var ok = {};
  if (!list.length || !pushReady()) return { ok: ok };
  var sa = serviceAccount_();
  var at = fcmAccessToken_();
  var reqs = [], i;
  for (i = 0; i < list.length; i++) {
    var msg = { token: list[i]['プッシュ用トークン'],
      webpush: { notification: { title: setting('通知の見出し'), body: body } } };
    if (link) {
      msg.webpush.notification.icon = setting('ポータルURL') + 'icons/icon-192.png';
      msg.webpush.fcm_options = { link: link };
    }
    reqs.push({ url: 'https://fcm.googleapis.com/v1/projects/' + sa.project_id + '/messages:send', method: 'post',
      contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + at },
      payload: JSON.stringify({ message: msg }) });
  }
  var res = UrlFetchApp.fetchAll(reqs);
  for (i = 0; i < res.length; i++) {
    var code = res[i].getResponseCode();
    if (code === 200) { ok[list[i]['端末ID']] = true; continue; }
    var text = res[i].getContentText();
    if (code === 404 || /UNREGISTERED|registration-token-not-registered|INVALID_ARGUMENT/.test(text)) {
      updateRow('端末', list[i]._row, { '通知': 'オフ', 'プッシュ用トークン': '' });
    } else {
      Logger.log('通知の送信に失敗：' + code + ' ' + text.slice(0, 200));
    }
  }
  return { ok: ok };
}

function serviceAccount_() {
  var raw = PropertiesService.getScriptProperties().getProperty('FIREBASE_SA');
  if (!raw) throw new Error('スクリプトプロパティ FIREBASE_SA がありません。');
  var sa;
  try { sa = JSON.parse(raw); } catch (e) { throw new Error('FIREBASE_SA の内容がJSONとして読めません。ファイルの中身をそのまま貼ってください。'); }
  if (!sa.client_email || !sa.private_key || !sa.project_id) throw new Error('FIREBASE_SA にサービスアカウントの情報が足りません。');
  return sa;
}

function b64url_(x) {
  return Utilities.base64EncodeWebSafe(x).replace(/=+$/, '');
}

function fcmAccessToken_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('FCM_AT');
  if (hit) return hit;
  var sa = serviceAccount_();
  var now = Math.floor(new Date().getTime() / 1000);
  var head = b64url_(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  var claim = b64url_(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  var sig = b64url_(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key));
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig } });
  if (res.getResponseCode() !== 200) throw new Error('通知の認証に失敗しました（' + res.getResponseCode() + '）：' + res.getContentText().slice(0, 200));
  var tok = JSON.parse(res.getContentText()).access_token;
  cache.put('FCM_AT', tok, 3300);
  return tok;
}

/* ================= メール ================= */

function sendMail_(to, subject, body) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) { Logger.log('メールの送信上限のため送れませんでした：' + subject); return false; }
    MailApp.sendEmail({ to: to, name: setting('通知の見出し') + '（' + setting('送信者の表示') + '）',
      subject: '【' + setting('通知の見出し') + '】' + subject,
      body: body + '\n\n※このメールは送信専用です。返信しないでください。ご質問は画面の「スタッフに連絡する」からお願いします。' });
    return true;
  } catch (e) {
    Logger.log('メールの送信に失敗：' + e.message);
    return false;
  }
}

/* ================= 時間で動く処理 ================= */

// 10分ごと：送信予定日時を過ぎた予約の連絡を送る
function sendScheduled() {
  var now = nowStr();
  var msgs = readTable('連絡');
  for (var i = 0; i < msgs.length; i++) {
    var m = msgs[i];
    if (m['状態'] === '予約' && m['送信予定日時'] && m['送信予定日時'] <= now) {
      try { dispatch(m); } catch (e) { log_('システム', '予約の送信に失敗', m['連絡ID'], e.message); }
    }
  }
}

// 毎日19時台：通知が届かなかった家庭へ、まだ読んでいない連絡とスタッフからの返信をまとめて１通
function sendDigest() {
  var props = PropertiesService.getScriptProperties();
  var now = nowStr();
  var last = props.getProperty('LAST_DIGEST') || Utilities.formatDate(new Date(new Date().getTime() - 86400000), TZ, 'yyyy/MM/dd HH:mm:ss');
  var msgs = indexBy(readTable('連絡'), '連絡ID');
  var dels = readTable('配信');
  var fams = indexBy(readTable('家庭'), '家庭ID');
  var lines = {}, mark = {}, i;
  for (i = 0; i < dels.length; i++) {
    var dl = dels[i], m = msgs[dl['連絡ID']];
    if (!m || m['状態'] !== '送信済み' || m['起票'] !== 'スタッフ') continue;
    if (dl['通知方法'] !== 'メール' || dl['メール送信日時'] || dl['既読日時']) continue;
    (lines[dl['家庭ID']] = lines[dl['家庭ID']] || []).push('・' + m['件名'] + (m['確認ボタン'] === '1' ? '（確認してください）' : ''));
    (mark[dl['家庭ID']] = mark[dl['家庭ID']] || []).push(dl._row);
  }
  // スタッフからの返信で、まだ読まれていないもの（通知が届かない家庭だけ）
  var posts = readTable('やりとり');
  var pushable = {};
  var devs = readTable('端末');
  for (i = 0; i < devs.length; i++) if (devs[i]['種別'] === '家庭' && devs[i]['状態'] === '有効' && devs[i]['通知'] === 'オン' && devs[i]['プッシュ用トークン']) pushable[devs[i]['持ち主ID']] = true;
  for (i = 0; i < posts.length; i++) {
    var p = posts[i];
    if (p['書いた人の種別'] !== 'スタッフ' || p['家庭既読日時'] || p['日時'] <= last || pushable[p['家庭ID']]) continue;
    var mm = msgs[p['連絡ID']];
    (lines[p['家庭ID']] = lines[p['家庭ID']] || []).push('・返信があります：' + (mm ? mm['件名'] : ''));
  }
  var sent = 0, skipped = 0, fid;
  for (fid in lines) {
    var f = fams[fid];
    if (!f || !f['通知メール'] || f['状態'] === '停止') continue;
    var uniq = [];
    for (i = 0; i < lines[fid].length; i++) if (uniq.indexOf(lines[fid][i]) < 0) uniq.push(lines[fid][i]);
    var ok = sendMail_(f['通知メール'], '新しい連絡があります',
      f['選手名'] + ' 保護者様\n\n' + setting('送信者の表示') + 'から、まだ読まれていない連絡があります。\n\n' + uniq.join('\n') +
      '\n\n下のリンクから開いてご確認ください。\n' + portalLink() +
      '\n\n※スマホのホーム画面の「' + setting('通知の見出し') + '」から開いている方は、そちらから開いてください。');
    if (ok) {
      sent++;
      var rowsToMark = mark[fid] || [];
      for (i = 0; i < rowsToMark.length; i++) updateRow('配信', rowsToMark[i], { 'メール送信日時': now });
    } else skipped++;
  }
  props.setProperty('LAST_DIGEST', now);
  Logger.log('まとめメール：' + sent + '家庭に送信' + (skipped ? '、' + skipped + '家庭は送れませんでした' : ''));
}

function installTriggers() {
  var ts = ScriptApp.getProjectTriggers();
  for (var i = 0; i < ts.length; i++) {
    var h = ts[i].getHandlerFunction();
    if (h === 'sendDigest' || h === 'sendScheduled' || h === 'importTsushin' || h === 'importDrivePhotos') ScriptApp.deleteTrigger(ts[i]);
  }
  var hour = parseInt(setting('まとめメールの時刻'), 10) || 19;
  ScriptApp.newTrigger('sendDigest').timeBased().atHour(hour).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('sendScheduled').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('importTsushin').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('importDrivePhotos').timeBased().everyMinutes(10).create();
  Logger.log('まとめメール：毎日' + hour + '時台、送信予約と選抜通信の取り込み：10分ごとに確かめるよう設定しました');
}

function checkFirebase() {
  var sa = serviceAccount_();
  CacheService.getScriptCache().remove('FCM_AT');
  fcmAccessToken_();
  var devs = readTable('端末'), n = 0;
  for (var i = 0; i < devs.length; i++) if (devs[i]['状態'] === '有効' && devs[i]['通知'] === 'オン') n++;
  Logger.log('Firebase OK：プロジェクト ' + sa.project_id + '、通知オンの端末 ' + n + '台');
  Logger.log('ポータルURL：' + (setting('ポータルURL') || '（まだありません。保護者ポータルか指導者ポータルを一度開くと入ります）'));
  Logger.log('今日あと送れるメール：' + mailLeft() + '件');
}

/* ================= デモ用 ================= */

// 最終選考会でスタッフに触ってもらうためのテストデータ。家庭のメモに「デモ」と入る
function seedDemo() {
  setup();
  var tags = tagList(), tid = {};
  for (var i = 0; i < tags.length; i++) tid[tags[i].name] = tags[i].id;
  var demo = [['テスト 一郎', '男子', 'A'], ['テスト 二郎', '男子', 'A'], ['テスト 三郎', '男子', 'B'],
    ['テスト 花子', '女子', 'A'], ['テスト 春香', '女子', 'B'], ['テスト 夏美', '女子', 'B']];
  var u = { staff: { '氏名': 'デモ準備' }, id: 'S001' };
  for (i = 0; i < demo.length; i++) {
    if (findBy('家庭', '選手名', demo[i][0])) continue;
    adminSaveFamily(u, { name: demo[i][0], gender: demo[i][1], memo: 'デモ', tags: [tid[demo[i][2]]] });
  }
  if (!readTable('定型文').length) {
    adminSaveTemplate(u, { name: '集合時間', title: '○月○日 集合時間のお知らせ', body: '○月○日（○）の集合は、○時○分に○○です。\n持ち物：\n\n確認したら「確認しました」を押してください。', order: 1 });
    adminSaveTemplate(u, { name: '雨天の連絡', title: '○月○日 雨天のため', body: '雨のため、○月○日（○）の練習は○○とします。', order: 2 });
    adminSaveTemplate(u, { name: '提出物', title: '提出のお願い：○○', body: '○○を、○月○日までに提出してください。', order: 3 });
  }
  if (!readTable('スタッフ').filter(function (s) { return s['氏名'] === 'テストスタッフ'; }).length) {
    adminSaveStaff(u, { name: 'テストスタッフ', role: 'スタッフ' });
  }
  Logger.log('デモの準備ができました。指導者ポータルの「その他」→「登録カードの印刷」から、テストの家庭のカードを印刷できます。テストスタッフの登録コードは「その他」→「スタッフ」で見られます。');
}

// 動作確認用：スタッフ一人ひとりに「氏名（テスト）」の家庭を作る（メモ「デモ」。deleteDemo で消える）
function seedStaffTests() {
  var staff = readTable('スタッフ'), n = 0;
  var u = { staff: { '氏名': 'デモ準備' }, id: 'S001' };
  for (var i = 0; i < staff.length; i++) {
    var st = staff[i];
    if (st['状態'] === '停止' || st['氏名'] === 'テストスタッフ') continue;
    var name = String(st['氏名']).replace(/\s/g, '') + '（テスト）';
    if (findBy('家庭', '選手名', name)) continue;
    adminSaveFamily(u, { name: name, gender: '', memo: 'デモ' });
    n++;
  }
  Logger.log('スタッフ用のテストの家庭を' + n + '件作りました。「その他」→「登録カードの印刷」で印刷できます。');
}

function deleteDemo() {
  var fams = readTable('家庭');
  var ids = {}, i;
  for (i = 0; i < fams.length; i++) if (fams[i]['メモ'] === 'デモ') ids[fams[i]['家庭ID']] = true;
  var sheets = [['家庭', '家庭ID'], ['タグ割当', '家庭ID'], ['配信', '家庭ID'], ['やりとり', '家庭ID']];
  var del;
  for (var s = 0; s < sheets.length; s++) {
    var rows = readTable(sheets[s][0]);
    del = [];
    for (i = 0; i < rows.length; i++) if (ids[rows[i][sheets[s][1]]]) del.push(rows[i]._row);
    deleteRows_(sheets[s][0], del);
  }
  var devs = readTable('端末');
  del = [];
  for (i = 0; i < devs.length; i++) if (devs[i]['種別'] === '家庭' && ids[devs[i]['持ち主ID']]) del.push(devs[i]._row);
  deleteRows_('端末', del);
  var msgs = readTable('連絡');
  del = [];
  for (i = 0; i < msgs.length; i++) if (msgs[i]['起票'] === '家庭' && ids[msgs[i]['送信者ID']]) del.push(msgs[i]._row);
  deleteRows_('連絡', del);
  Logger.log('デモの家庭と、そのやりとりを消しました。スタッフが送った連絡は残っています（連絡シートで状態を「取り消し」にしてください）。');
}

/* ================= 選抜通信の取り込み ================= */

// 送り元（坂倉）から届いたPDF付きメールを資料に載せ、宛先の家庭に知らせる。10分ごとに動く
// 件名かファイル名で分類を決める：「通信」→ 選抜通信（番号を付ける）、「予定」→ 予定、「参加計画」「要項」→ 参加計画・要項
function importTsushin() {
  var from = String(setting('資料メールの送り元') || '').split(/[,、\s]+/).filter(function (x) { return x; });
  var prefix = String(setting('通信の名前') || '').trim();
  if (!from.length || !prefix) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  var added = [], skipped = [];
  try {
    var props = PropertiesService.getScriptProperties();
    var done = JSON.parse(props.getProperty('TSUSHIN_DONE') || '[]');
    var threads = GmailApp.search('from:(' + from.join(' OR ') + ') has:attachment filename:pdf newer_than:30d', 0, 20);
    var msgs = [], i, j;
    for (i = 0; i < threads.length; i++) {
      var ms = threads[i].getMessages();
      for (j = 0; j < ms.length; j++) if (done.indexOf(ms[j].getId()) < 0 && fromMatches_(ms[j].getFrom(), from)) msgs.push(ms[j]);
    }
    msgs.sort(function (a, b) { return a.getDate() - b.getDate(); });
    for (i = 0; i < msgs.length; i++) {
      var subj = String(msgs[i].getSubject() || '');
      var atts = msgs[i].getAttachments({ includeInlineImages: false });
      for (j = 0; j < atts.length; j++) {
        var nm = String(atts[j].getName() || '');
        if (atts[j].getContentType() !== 'application/pdf' && !/\.pdf$/i.test(nm)) continue;
        var kind = docKindOf_(subj) || docKindOf_(nm);
        if (!kind) { skipped.push({ to: msgs[i].getFrom(), subject: subj, file: nm }); continue; }
        added.push(addMailDoc_(kind, prefix, atts[j]));
      }
      done.push(msgs[i].getId());
    }
    props.setProperty('TSUSHIN_DONE', JSON.stringify(done.slice(-300)));
  } finally {
    lock.releaseLock();
  }
  // 家庭への連絡は、ロックを外してから送る（sendMessage が自分でロックを取るため）
  var titles = [];
  for (var k = 0; k < added.length; k++) {
    var x = added[k];
    titles.push(x.title + (x.replaced ? '（差し替え）' : ''));
    if (targetFamilies('全家庭', '').length) {
      sendMessage(x.u, { targetType: '全家庭', title: x.title + (x.replaced ? 'を差し替えました' : 'を載せました'), docId: x.id,
        body: '「' + x.title + '」を「資料」' + (x.replaced ? 'で新しいものに差し替えました' : 'に載せました') + '。下の資料を開いてご覧ください。' });
    }
  }
  for (k = 0; k < skipped.length; k++) {
    var addr = (String(skipped[k].to).match(/[^<\s]+@[^>\s]+/) || [''])[0];
    if (addr && mailLeft() > 0) MailApp.sendEmail({ to: addr, subject: '【ICGR連絡】資料に載せられませんでした：' + skipped[k].file,
      body: '件名かファイル名に「通信」「予定」「スケジュール」「参加計画」「要項」のどれも入っていなかったため、資料に載せませんでした。\n\n' +
        '件名：' + skipped[k].subject + '\nファイル：' + skipped[k].file + '\n\n件名に分類を入れて、もう一度送ってください。（例：件名「予定」）' });
  }
  if (titles.length) Logger.log('資料に載せました：' + titles.join('、'));
  if (skipped.length) Logger.log('分類が分からず載せなかったもの：' + skipped.length + '件');
  return titles;
}

function docKindOf_(text) {
  var t = String(text || '');
  if (/通信/.test(t)) return '通信';
  if (/予定|スケジュール|日程/.test(t)) return '予定';
  if (/参加計画|要項|実施計画/.test(t)) return '参加計画・要項';
  return '';
}

// PDFの「タイトル」（Wordの文書プロパティ。PDFを開くと上に出ることがある）を title に置き換える。
// ファイルの長さを変えないように、短くなった分は空白で埋める。見つからなければそのまま返す
function cleanPdfTitle_(bytes, title) {
  var b = [], i, j, k;
  for (i = 0; i < bytes.length; i++) b.push(bytes[i] & 255);
  var asc = function (str) { var a = []; for (var x = 0; x < str.length; x++) a.push(str.charCodeAt(x)); return a; };
  var find = function (pat, from) {
    outer: for (var p = from; p <= b.length - pat.length; p++) {
      for (var q = 0; q < pat.length; q++) if (b[p + q] !== pat[q]) continue outer;
      return p;
    }
    return -1;
  };
  var put = function (at, arr, len) { for (var x = 0; x < len; x++) b[at + x] = x < arr.length ? arr[x] : 32; };
  // 情報辞書の /Title(...)
  var u16 = [0xFE, 0xFF];
  for (i = 0; i < title.length; i++) {
    var hi = title.charCodeAt(i) >> 8, lo = title.charCodeAt(i) & 255;
    if (hi === 0x28 || hi === 0x29 || hi === 0x5C) u16.push(0x5C);
    u16.push(hi);
    if (lo === 0x28 || lo === 0x29 || lo === 0x5C) u16.push(0x5C);
    u16.push(lo);
  }
  var tag = asc('/Title'), pos = 0;
  while ((pos = find(tag, pos)) >= 0) {
    k = pos + tag.length;
    while (b[k] === 32 || b[k] === 13 || b[k] === 10) k++;
    if (b[k] === 0x28) {
      var depth = 0;
      for (j = k; j < b.length; j++) {
        if (b[j] === 0x5C) { j++; continue; }
        if (b[j] === 0x28) depth++;
        if (b[j] === 0x29 && --depth === 0) break;
      }
      var rep = [0x28].concat(u16).concat([0x29]);
      if (j < b.length && rep.length <= j - k + 1) put(k, rep, j - k + 1);
    }
    pos = k;
  }
  // XMP の <dc:title>...</dc:title>
  var s0 = find(asc('<dc:title>'), 0), s1 = s0 >= 0 ? find(asc('</dc:title>'), s0) : -1;
  if (s0 >= 0 && s1 > s0) {
    var end = s1 + '</dc:title>'.length;
    var x = asc('<dc:title><rdf:Alt><rdf:li xml:lang="x-default">').concat(utf8_(title)).concat(asc('</rdf:li></rdf:Alt></dc:title>'));
    if (x.length <= end - s0) put(s0, x, end - s0);
  }
  for (i = 0; i < b.length; i++) if (b[i] > 127) b[i] -= 256;
  return b;
}

function utf8_(str) {
  var out = [];
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
    else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

function fromMatches_(fromHeader, list) {
  var f = String(fromHeader || '').toLowerCase();
  for (var i = 0; i < list.length; i++) if (f.indexOf(list[i].toLowerCase()) >= 0) return true;
  return false;
}

// 次の番号：これまでに載せた（削除していない）通信のいちばん大きい番号に１を足す
function nextTsushinNo_(prefix) {
  var rows = readTable('資料'), max = 0;
  for (var i = 0; i < rows.length; i++) {
    var t = String(rows[i]['題名'] || '');
    if (rows[i]['状態'] === '削除' || t.indexOf(prefix) !== 0) continue;
    var n = parseInt(t.slice(prefix.length), 10);
    if (!isNaN(n) && n > max) max = n;
  }
  return max + 1;
}

// メールのPDFを資料に載せる。通信は番号付きの名前、ほかはファイル名を題名にする。同じ分類・同じ題名があれば差し替える
function addMailDoc_(kind, prefix, att) {
  var title = kind === '通信' ? prefix + pad(nextTsushinNo_(prefix), 2) :
    String(att.getName() || '資料').replace(/\.pdf$/i, '').replace(/^\s+|\s+$/g, '');
  var blob = att.copyBlob();
  try { blob = Utilities.newBlob(cleanPdfTitle_(blob.getBytes(), title), 'application/pdf'); } catch (e) { Logger.log('PDFのタイトルを直せませんでした：' + e.message); }
  var file = docFolder_(kind).createFile(blob.setName(title + '.pdf'));
  var admin = null, st = readTable('スタッフ');
  for (var i = 0; i < st.length; i++) if (st[i]['権限'] === '管理者' && st[i]['状態'] !== '停止') { admin = st[i]; break; }
  var u = { type: 'スタッフ', id: admin ? admin['スタッフID'] : '', staff: { '氏名': admin ? admin['氏名'] : '自動' } };
  var now = nowStr();
  if (kind !== '通信') {
    var rows = readTable('資料');
    for (i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r['状態'] !== '削除' && r['分類'] === kind && r['題名'] === title) {
        if (r['ファイルID']) renameOld_(r['ファイルID']);
        updateRow('資料', r._row, { 'ファイルID': file.getId(), 'URL': '', '差し替え日時': now });
        log_(u.staff['氏名'], '資料の差し替え（メール）', r['資料ID'], title);
        return { title: title, id: r['資料ID'], u: u, replaced: true };
      }
    }
  }
  var id = newId('F');
  appendRow('資料', { '資料ID': id, '題名': title, '分類': kind, '大会ID': '', 'ファイルID': file.getId(), 'URL': '',
    '対象種別': '全家庭', '対象': '', '掲載日': now, '差し替え日時': '', '登録者': u.id, '状態': '公開' });
  log_(u.staff['氏名'], '資料の取り込み（メール）', id, title);
  return { title: title, id: id, u: u, replaced: false };
}

/* ================= 共通 ================= */

var _settings = null;
function setting(k) {
  if (!_settings) {
    _settings = {};
    var rows = readTable('設定');
    for (var i = 0; i < rows.length; i++) _settings[rows[i]['項目']] = rows[i]['値'];
    for (i = 0; i < DEFAULT_SETTINGS.length; i++) if (_settings[DEFAULT_SETTINGS[i][0]] === undefined) _settings[DEFAULT_SETTINGS[i][0]] = DEFAULT_SETTINGS[i][1];
  }
  return _settings[k] === undefined ? '' : _settings[k];
}
function setSetting(k, v) {
  var r = findBy('設定', '項目', k);
  if (r) updateRow('設定', r._row, { '値': v });
  else appendRow('設定', { '項目': k, '値': v, '説明': '' });
  if (_settings) _settings[k] = v;
}

function log_(who, action, target, detail) {
  appendRow('ログ', { '日時': nowStr(), '利用者': who, '処理': action, '対象': target || '', '内容': detail || '' });
}

function nowStr() { return Utilities.formatDate(new Date(), TZ, 'yyyy/MM/dd HH:mm:ss'); }
function today() { return Utilities.formatDate(new Date(), TZ, 'yyyy/MM/dd'); }
function mdStr(d) { return Utilities.formatDate(d, TZ, 'M月d日'); }
function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
function newId(prefix) { return prefix + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + String(Math.floor(Math.random() * 900) + 100); }
function excerpt(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; }
function splitList(s) {
  if (s && typeof s === 'object' && s.length !== undefined) return s;
  var a = String(s || '').split(/[|｜,、]/), outA = [];
  for (var i = 0; i < a.length; i++) { var v = a[i].trim(); if (v) outA.push(v); }
  return outA;
}
function joinList(a) { return splitList(a).join('|'); }

function nextId(sheet, col, prefix, width) {
  var rows = readTable(sheet), max = 0;
  for (var i = 0; i < rows.length; i++) {
    var id = rows[i][col] || '';
    if (id.indexOf(prefix) === 0) { var n = parseInt(id.slice(prefix.length), 10); if (!isNaN(n) && n > max) max = n; }
  }
  return prefix + pad(max + 1, width);
}

function newCode() {
  var used = {}, i;
  var fams = readTable('家庭'), st = readTable('スタッフ');
  for (i = 0; i < fams.length; i++) { used[normCode(fams[i]['登録コード'])] = true; used[normCode(fams[i]['追加用コード'])] = true; }
  for (i = 0; i < st.length; i++) used[normCode(st[i]['登録コード'])] = true;
  for (var t = 0; t < 50; t++) {
    var s = '';
    for (var j = 0; j < 8; j++) s += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    if (!used[s]) return s;
  }
  throw new Error('コードを作れませんでした。');
}

function indexBy(rows, col) {
  var m = {};
  for (var i = 0; i < rows.length; i++) m[rows[i][col]] = rows[i];
  return m;
}
function nameMap(sheet, idCol, nameCol) {
  var rows = readTable(sheet), m = {};
  for (var i = 0; i < rows.length; i++) m[rows[i][idCol]] = rows[i][nameCol];
  return m;
}
function findBy(sheet, col, val) {
  if (!val) return null;
  var rows = readTable(sheet);
  for (var i = 0; i < rows.length; i++) if (rows[i][col] === val) return rows[i];
  return null;
}

/* ================= シート読み書き（1回の処理の中ではキャッシュする） ================= */

var _tables = {};

function getSheet(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error('シート「' + name + '」がありません。GASエディタで setup を実行してください。');
  return sh;
}

function headers_(sh, name) {
  var width = sh.getLastColumn();
  var head = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
  var need = SHEETS[name];
  for (var i = 0; i < need.length; i++) {
    if (head.indexOf(need[i]) < 0) {
      // 新しく増えた列は、右端に足す
      head.push(need[i]);
      sh.getRange(1, head.length).setValue(need[i]).setFontWeight('bold');
      sh.getRange(2, head.length, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
    }
  }
  return head;
}

function readTable(name) {
  if (_tables[name]) return _tables[name].rows;
  var sh = getSheet(name);
  var head = headers_(sh, name);
  var last = sh.getLastRow();
  var rows = [];
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, head.length).getDisplayValues();
    for (var r = 0; r < values.length; r++) {
      var o = { _row: r + 2 }, empty = true;
      for (var c = 0; c < head.length; c++) {
        if (!head[c]) continue;
        o[head[c]] = String(values[r][c]);
        if (o[head[c]] !== '') empty = false;
      }
      if (!empty) rows.push(o);
    }
  }
  _tables[name] = { rows: rows, head: head };
  return rows;
}

// 行を消す（下の行から消し、キャッシュも捨てる）
function deleteRows_(name, rowNums) {
  if (!rowNums.length) return;
  var sh = getSheet(name);
  var nums = rowNums.slice().sort(function (a, b) { return b - a; });
  for (var i = 0; i < nums.length; i++) sh.deleteRow(nums[i]);
  delete _tables[name];
}

function appendRow(name, obj) {
  appendRows(name, [obj]);
}

function appendRows(name, objs) {
  if (!objs.length) return;
  var sh = getSheet(name);
  var head = headers_(sh, name);
  var data = [];
  for (var i = 0; i < objs.length; i++) {
    var row = [];
    for (var c = 0; c < head.length; c++) {
      var v = objs[i][head[c]];
      row.push(v === undefined || v === null ? '' : String(v));
    }
    data.push(row);
  }
  var start = sh.getLastRow() + 1;
  var rng = sh.getRange(start, 1, data.length, head.length);
  rng.setNumberFormat('@');
  rng.setValues(data);
  delete _tables[name];
}

function updateRow(name, rowNum, fields) {
  var sh = getSheet(name);
  var t = _tables[name];
  var head = t ? t.head : headers_(sh, name);
  for (var k in fields) {
    var c = head.indexOf(k);
    if (c < 0) continue;
    var cell = sh.getRange(rowNum, c + 1);
    cell.setNumberFormat('@');
    cell.setValue(String(fields[k] === undefined || fields[k] === null ? '' : fields[k]));
  }
  if (t) {
    for (var i = 0; i < t.rows.length; i++) {
      if (t.rows[i]._row === rowNum) { for (var f in fields) t.rows[i][f] = String(fields[f] === undefined || fields[f] === null ? '' : fields[f]); break; }
    }
  }
}
