/*
 * アプリ通知（Firebase）の設定。保護者ポータルと firebase-messaging-sw.js の両方が読み込む。
 * Firebaseコンソール「プロジェクトの設定」の値を貼り付ける（公開しても問題ない値）。
 * 空のままなら、アプリ通知の案内は出ず、通知は19時のまとめメールだけになる。
 */
var PUSH_CONFIG = {
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  },
  // 「Cloud Messaging」→「ウェブプッシュ証明書」の鍵ペア
  vapidKey: ''
};
