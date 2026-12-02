/* 師匠カヤじい と 駒の精 の仮の絵（ChatGPTで描いた本番の絵が届いたら差し替える） */
(function () {
  'use strict';
  const EYES = {
    calm: '<path d="M-24 -6 Q-19 -2 -14 -6" fill="none" stroke="#15130f" stroke-width="2.6" stroke-linecap="round"/><path d="M14 -6 Q19 -2 24 -6" fill="none" stroke="#15130f" stroke-width="2.6" stroke-linecap="round"/>',
    happy: '<path d="M-24 -4 Q-19 -10 -14 -4" fill="none" stroke="#15130f" stroke-width="2.6" stroke-linecap="round"/><path d="M14 -4 Q19 -10 24 -4" fill="none" stroke="#15130f" stroke-width="2.6" stroke-linecap="round"/>',
    sharp: '<path d="M-26 -10 L-12 -5" stroke="#15130f" stroke-width="3" stroke-linecap="round"/><circle cx="-18" cy="-2" r="3" fill="#15130f"/><path d="M26 -10 L12 -5" stroke="#15130f" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="-2" r="3" fill="#15130f"/>',
    cry: '<path d="M-24 -4 Q-19 -10 -14 -4" fill="none" stroke="#15130f" stroke-width="2.6" stroke-linecap="round"/><path d="M14 -4 Q19 -10 24 -4" fill="none" stroke="#15130f" stroke-width="2.6" stroke-linecap="round"/><path d="M-19 0 q-3 8 0 12 q3 -4 0 -12" fill="#9cc7e8"/><path d="M19 0 q-3 8 0 12 q3 -4 0 -12" fill="#9cc7e8"/>'
  };
  function kaya(mood) {
    if (window.Chars && Chars.has('kaya')) { const d = Chars.art('kaya', mood === 'sharp' ? 1 : mood === 'cry' ? 2 : 0); return d.outerHTML; }
    return '<svg viewBox="-60 -70 120 130" role="img" aria-label="師匠のカヤじい">' +
      '<ellipse cx="-20" cy="-48" rx="17" ry="10" fill="#6fa35a" stroke="#15130f" stroke-width="2"/><ellipse cx="20" cy="-48" rx="17" ry="10" fill="#6fa35a" stroke="#15130f" stroke-width="2"/><ellipse cx="0" cy="-57" rx="17" ry="11" fill="#7bb661" stroke="#15130f" stroke-width="2"/>' +
      '<rect x="-42" y="-42" width="84" height="82" rx="12" fill="#e3b873" stroke="#15130f" stroke-width="3"/>' +
      '<path d="M-42 -14 H42 M-42 14 H42 M-14 -42 V40 M14 -42 V40" stroke="#b88e50" stroke-width="1.2" opacity=".5"/>' +
      '<path d="M-30 -16 Q-21 -24 -10 -16" fill="none" stroke="#fffcf5" stroke-width="5" stroke-linecap="round"/><path d="M10 -16 Q21 -24 30 -16" fill="none" stroke="#fffcf5" stroke-width="5" stroke-linecap="round"/>' +
      (EYES[mood] || EYES.calm) +
      '<path d="M-24 6 Q-15 34 0 36 Q15 34 24 6 Q11 13 0 11 Q-11 13 -24 6 Z" fill="#fffcf5" stroke="#15130f" stroke-width="1.5"/>' +
      (mood === 'sharp' ? '<path d="M-6 18 h12" stroke="#15130f" stroke-width="2.5"/>' : '') +
      '</svg>';
  }
  /* 駒の精（相手AIの顔）。級位で駒が変わる */
  const AVK = ['歩', '歩', '香', '香', '桂', '桂', '銀', '銀', '金', '金', '角', '角', '飛', '飛', '龍', '玉'];
  function spirit(level) {
    const PT = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 14, 8][Math.max(0, Math.min(15, level))];
    if (window.Chars && Chars.has(PT)) return Chars.art(PT, 0).outerHTML;
    const k = AVK[Math.max(0, Math.min(15, level))];
    return '<svg viewBox="-40 -46 80 90" role="img" aria-label="駒の精">' +
      '<path d="M0 -42 L28 -22 L36 38 L-36 38 L-28 -22 Z" fill="#f3e2bc" stroke="#15130f" stroke-width="3"/>' +
      '<circle cx="-11" cy="-2" r="4" fill="#15130f"/><circle cx="11" cy="-2" r="4" fill="#15130f"/>' +
      '<ellipse cx="-20" cy="8" rx="5" ry="3" fill="#f2a7a7"/><ellipse cx="20" cy="8" rx="5" ry="3" fill="#f2a7a7"/>' +
      '<path d="M-5 7 Q0 12 5 7" fill="none" stroke="#15130f" stroke-width="2" stroke-linecap="round"/>' +
      '<text x="0" y="31" text-anchor="middle" font-size="15" font-weight="900" fill="#15130f" font-family="serif">' + k + '</text></svg>';
  }
  window.Art = { kaya, spirit };
})();
