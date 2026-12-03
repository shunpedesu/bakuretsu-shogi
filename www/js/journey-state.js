/* Additive migration: old saves retain all progress and settings. */
(function (root) {
  const migrate = save => {
    if (!save.journey || save.journey.v !== 1) save.journey = { v: 1, stage: 0, daily: {}, firsts: {}, answers: 0, checkpoint: null, language: 'ja' };
    return save;
  };
  function record(save, id, date, piece, skill) {
    migrate(save); const j = save.journey;
    if (j.daily[date] && j.daily[date].includes(id)) return false;
    (j.daily[date] || (j.daily[date] = [])).push(id); j.answers++;
    if (piece && !j.firsts[piece]) j.firsts[piece] = { date, skill };
    return true;
  }
  const api = { migrate, record };
  if (typeof module !== 'undefined') module.exports = api; else root.JourneyState = api;
})(typeof window !== 'undefined' ? window : globalThis);
