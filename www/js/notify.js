/* 毎日の稽古のお知らせ（iPhone/Android アプリ版だけ。Capacitor のローカル通知を使う。サーバーには何も送らない）
   これから7日分を予約し直す。今日の稽古が済んでいれば今日の分は出さない */
(function () {
  'use strict';
  const LN = () => window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications;
  const native = () => !!(window.Capacitor && (Capacitor.isNativePlatform ? Capacitor.isNativePlatform() : true) && LN());
  const IDS = [7001, 7002, 7003, 7004, 7005, 7006, 7007];
  const MSG = [
    n => n > 1 ? n + '日連続中じゃ。今日の一手で、記録をのばそうぞ。' : '今日の稽古、10分だけやってみんか。',
    () => '駒の精たちが待っとるぞ。今日も一手ずつじゃ。',
    () => '詰将棋を5問だけ。それだけで筋は育つ。',
    n => n > 1 ? '連続' + n + '日。ここで切らすのはもったいないぞ。' : '昨日の自分より、一手だけ強くなろう。'
  ];
  const tr = s => window.I18N ? I18N.t(s) : s; /* 英語設定なら通知も英語 */
  const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  async function cancel() { try { await LN().cancel({ notifications: IDS.map(id => ({ id })) }); } catch (e) { } }
  async function sync(save) {
    if (!native()) return;
    const st = save.settings || {}; await cancel();
    if (!st.notify) return;
    try {
      const perm = await LN().checkPermissions(); if (perm.display !== 'granted') return;
      const [h, m] = (st.ntime || '20:00').split(':').map(Number), now = new Date(), list = [];
      const doneToday = save.streak && save.streak.last === dayKey(now);
      for (let i = 0; i < 7; i++) {
        const d = new Date(now); d.setDate(now.getDate() + i); d.setHours(h, m, 0, 0);
        if (i === 0 && (doneToday || d <= now)) continue;
        const n = save.streak ? save.streak.n : 0;
        list.push({ id: IDS[i], title: tr('爆裂将棋'), body: tr(MSG[(d.getDate() + i) % MSG.length](n + (doneToday ? 0 : 0))), schedule: { at: d, allowWhileIdle: true } });
      }
      if (list.length) await LN().schedule({ notifications: list });
    } catch (e) { }
  }
  /* オンにするときだけ許可を求める */
  async function enable() {
    if (!native()) return false;
    try { let p = await LN().checkPermissions(); if (p.display !== 'granted') p = await LN().requestPermissions(); return p.display === 'granted'; } catch (e) { return false; }
  }
  window.Notify = { available: native, sync, enable, cancel };
})();
