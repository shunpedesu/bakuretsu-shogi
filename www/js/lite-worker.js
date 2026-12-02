/* 自作AI（保険）を別スレッドで動かす */
importScripts('shogi.js', 'engine-lite.js');
onmessage = e => {
  const { id, sfen, depth, time, multipv } = e.data;
  let res = { lines: [], depth: 0 };
  try {
    const a = Engine.analyze(sfen, { depth, time });
    res = { depth: a.depth, lines: a.moves.slice(0, multipv || 1).map(x => ({ usi: Shogi.moveUsi(x.m), score: x.s, pv: [Shogi.moveUsi(x.m)] })) };
  } catch (err) { }
  postMessage(Object.assign({ id }, res));
};
