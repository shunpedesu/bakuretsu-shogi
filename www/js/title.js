/* タイトル画面：ロゴと駒の精の集合。起動時に一度だけ出し、タップでホームへ */
(function () {
  'use strict';
  const el = document.getElementById('title'); if (!el) return;
  /* x=中心の横位置(%) y=下からの高さ(枠の高さに対する%) w=幅(枠の幅に対する%) */
  const CREW = [
    ['ryuo', 9, 44, 21], ['hisha', 27, 47, 19], ['gyoku', 50, 46, 25], ['kaku', 73, 47, 19], ['ryuma', 91, 44, 21],
    ['narikyo', 11, 22, 19], ['kei', 30, 24, 18], ['kin', 50, 23, 19], ['gin', 70, 24, 18], ['narikei', 89, 22, 19],
    ['kyo', 9, 0, 20], ['tokin', 28, 1, 20], ['fu', 50, 0, 25], ['narigin', 72, 1, 20], ['kaya', 91, 0, 21]
  ];
  const crew = document.getElementById('ttCrew');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  CREW.forEach(([k, x, y, w], i) => {
    const d = document.createElement('i');
    d.className = 'tt-c'; d.dataset.k = k;
    d.style.cssText = `left:${x - w / 2}%;bottom:${y}%;width:${w}%;z-index:${y < 10 ? 3 : y < 30 ? 2 : 1};background-image:url("chars/${k}.webp");--d:${(i * 0.07).toFixed(2)}s;--b:${(1.6 + (i % 4) * 0.23).toFixed(2)}s`;
    crew.appendChild(d);
  });
  const ver = document.getElementById('ttVer');
  const verText = () => '　Ver.' + (window.RELEASE ? RELEASE.version : '') + (window.__app && __app.save().tester ? '［テスターモード］' : '');
  ver.textContent = verText();
  /* テスターモード：バージョン表記を7回続けてタップで切りかえ（ここをタップしてもゲームは始まらない） */
  let taps = 0, tapT = 0;
  ver.addEventListener('click', e => {
    e.stopPropagation();
    const now = Date.now(); taps = now - tapT < 1500 ? taps + 1 : 1; tapT = now;
    if (taps < 7 || !window.__app || typeof __app.toggleTester !== 'function') return; taps = 0; /* テスターモードは課金の安全のため廃止済み。関数がなければ何もしない */
    const on = __app.toggleTester(); ver.textContent = verText() + (on ? '　上限なしで使えます' : '　テスターモードを切りました');
  });
  document.body.classList.add('titling');
  let gone = false;
  function start() {
    if (gone) return; gone = true;
    try { FX.initAudio(); FX.sfx('start'); } catch (e) { }
    crew.querySelectorAll('.tt-c').forEach(c => c.classList.add('go'));
    const r = document.getElementById('ttStart').getBoundingClientRect();
    try { if (!reduce) { FX.boom(r.left + r.width / 2, r.top + r.height / 2, 2); FX.stamp('レッツばくしょう！', Math.floor(Math.min(innerWidth * .92, 520) / 9.6), -6, 1000); } } catch (e) { }
    setTimeout(() => { el.classList.add('out'); document.body.classList.remove('titling'); }, reduce ? 0 : 650);
    setTimeout(() => { el.remove(); if (window.__app && __app.onboard) __app.onboard(); }, reduce ? 50 : 1100);
  }
  el.addEventListener('click', start);
  addEventListener('keydown', e => { if (!gone && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); start(); } });
  window.Title = { start };
})();
