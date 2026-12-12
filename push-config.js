/*
 * アプリ通知（Firebase）の設定。保護者ポータルと firebase-messaging-sw.js の両方が読み込む。
 * Firebaseコンソール「プロジェクトの設定」の値を貼り付ける（公開しても問題ない値）。
 * 空のままなら、アプリ通知の案内は出ず、通知は19時のまとめメールだけになる。
 */
var PUSH_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyB__YMlpFaX58tkupNYkmjc3UgJo_apzWQ',
    authDomain: 'kyoka-shitei.firebaseapp.com',
    projectId: 'kyoka-shitei',
    storageBucket: 'kyoka-shitei.firebasestorage.app',
    messagingSenderId: '578810723087',
    appId: '1:578810723087:web:bf02f241809a9c515bdc7a'
  },
  // 「Cloud Messaging」→「ウェブプッシュ証明書」の鍵ペア
  vapidKey: 'BOQtJuTA1pAbfPui_VtltEe4zBKgtXvrZCP_Q95-uEBm5PeFhxz3Imx98XgX9YWhlzAc5KhpRgE2dDgQmL4uo08'
};
