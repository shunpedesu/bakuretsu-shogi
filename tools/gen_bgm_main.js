/* 爆裂将棋の本編テーマ。外部サンプルなし、和楽器を意識した加算合成で生成する。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const SR = 32000, BPM = 92, BARS = 16, BEAT = 60 / BPM;
const DURATION = BARS * 4 * BEAT, N = Math.ceil(DURATION * SR);
const left = new Float32Array(N), right = new Float32Array(N);
const scale = [50, 51, 55, 57, 60, 62, 63, 67, 69, 72, 74, 75, 79];
const freq = n => 440 * Math.pow(2, (n - 69) / 12);
const at = beat => Math.round(beat * BEAT * SR);

function add(beat, beats, sample) {
  const start = at(beat), count = Math.min(sample.length, N - start);
  if (start < 0 || count <= 0) return;
  const pan = Math.sin(beat * 0.73) * 0.16;
  const gl = Math.sqrt((1 - pan) * 0.5), gr = Math.sqrt((1 + pan) * 0.5);
  for (let i = 0; i < count; i++) { left[start + i] += sample[i] * gl; right[start + i] += sample[i] * gr; }
}
function pluck(note, seconds, amp = 0.2) {
  const f = freq(note), n = Math.floor(seconds * SR), out = new Float32Array(n);
  const harmonics = [1, 0.62, 0.36, 0.22, 0.14, 0.095, 0.06];
  for (let i = 0; i < n; i++) {
    const t = i / SR; let x = 0;
    for (let h = 1; h <= harmonics.length; h++) {
      const decay = Math.exp(-t * (2.4 + h * 1.05));
      x += harmonics[h - 1] * decay * Math.sin(2 * Math.PI * f * h * t + 0.035 * Math.sin(2 * Math.PI * 5.2 * t));
    }
    const attack = Math.min(1, t / 0.0025), body = Math.exp(-t * 1.35);
    out[i] = x * attack * body * amp;
  }
  return out;
}
function bow(note, seconds, amp = 0.1) {
  const f = freq(note), n = Math.floor(seconds * SR), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR, fade = Math.min(1, t / 0.18) * Math.min(1, (seconds - t) / 0.2);
    const vib = 1 + 0.003 * Math.sin(2 * Math.PI * 5.1 * t);
    let x = 0;
    for (let h = 1; h <= 8; h++) {
      const a = 1 / Math.pow(h, 1.35) * (0.78 + 0.22 * Math.sin(2 * Math.PI * (0.08 + h * 0.013) * t));
      x += a * Math.sin(2 * Math.PI * f * h * vib * t + h * 0.12);
    }
    out[i] = x * fade * amp;
  }
  return out;
}
function flute(note, seconds, amp = 0.13) {
  const f = freq(note), n = Math.floor(seconds * SR), out = new Float32Array(n);
  let seed = (note * 9973) >>> 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, fade = Math.min(1, t / 0.11) * Math.min(1, (seconds - t) / 0.16);
    const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 4.8 * t);
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const breath = ((seed / 0x80000000) - 1) * 0.16;
    const tone = Math.sin(2 * Math.PI * f * vib * t) + 0.24 * Math.sin(4 * Math.PI * f * vib * t + 0.2) + 0.08 * Math.sin(6 * Math.PI * f * vib * t);
    out[i] = (tone + breath) * fade * amp;
  }
  return out;
}
function taiko(seconds, amp = 0.25, high = false) {
  const n = Math.floor(seconds * SR), out = new Float32Array(n);
  let seed = 1234567;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f0 = high ? 155 : 92, f = f0 * Math.exp(-t * 8) + (high ? 70 : 37);
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const noise = (seed / 0x40000000 - 1) * Math.exp(-t * 48);
    const membrane = Math.sin(2 * Math.PI * (f * t - (f0 * Math.exp(-t * 8) - f0) / 8)) * Math.exp(-t * (high ? 13 : 8));
    const overtone = Math.sin(2 * Math.PI * f0 * 1.63 * t) * Math.exp(-t * 18) * 0.22;
    out[i] = (membrane + overtone + noise * 0.2) * amp;
  }
  return out;
}
function bell(note, seconds, amp = 0.045) {
  const f = freq(note), n = Math.floor(seconds * SR), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = (Math.sin(2 * Math.PI * f * t) + 0.42 * Math.sin(2 * Math.PI * f * 2.71 * t) + 0.2 * Math.sin(2 * Math.PI * f * 5.17 * t)) * Math.exp(-t * 2.5) * amp;
  }
  return out;
}
function noteAtDegree(d, octave = 0) { return scale[((d % scale.length) + scale.length) % scale.length] + octave * 12; }

// Low bowed fifths establish a cinematic floor; the high plucked ostinato supplies motion.
const roots = [50, 55, 57, 50, 50, 55, 60, 57, 50, 55, 57, 50, 55, 57, 60, 50];
const ost = [0, 4, 7, 4, 2, 4, 7, 9];
for (let bar = 0; bar < BARS; bar++) {
  const b = bar * 4, root = roots[bar], build = bar < 4 ? 0.65 : bar < 8 ? 0.82 : bar < 12 ? 1 : 0.9;
  add(b, 4.15, bow(root - 24, 4.25 * BEAT, 0.075 * build));
  add(b, 4.15, bow(root - 12 + 7, 4.25 * BEAT, 0.052 * build));
  if (bar % 2 === 0) add(b + 0.05, 4, bow(root, 4 * BEAT, 0.033 * build));
  for (let beat = 0; beat < 4; beat++) {
    if ((bar + beat) % 4 !== 3 || beat !== 3) {
      const d = ost[(bar * 3 + beat * 2) % ost.length];
      add(b + beat, 1.15, pluck(noteAtDegree(d) + 12, 1.15 * BEAT, 0.19 * build));
      if (beat === 1 || beat === 3) add(b + beat + 0.5, 0.8, pluck(noteAtDegree((d + 2) % 8) + 12, 0.8 * BEAT, 0.10 * build));
    }
  }
  // Taiko accents are sparse enough to feel weighty instead of game-like.
  if (bar !== 0) add(b, 0.85, taiko(0.85 * BEAT, bar % 4 === 0 ? 0.42 : 0.28, bar % 4 === 0));
  if (bar % 2 === 1) add(b + 2, 0.7, taiko(0.7 * BEAT, 0.19, false));
  if (bar % 4 === 3) add(b + 3.5, 0.5, bell(74, 1.6, 0.035));
}

// A breathy, rising Japanese flute-like lead enters after the opening, then resolves into the loop.
const phrases = [
  [[7, 1], [9, 0.5], [10, 0.5], [9, 1], [7, 1]],
  [[5, 1], [7, 1], [9, 0.5], [10, 0.5], [12, 1]],
  [[10, 1], [9, 0.5], [7, 0.5], [5, 1], [4, 1]],
  [[2, 1], [4, 1], [5, 0.5], [7, 0.5], [5, 1]],
  [[7, 0.5], [9, 0.5], [10, 1], [12, 1], [14, 1]],
  [[12, 1], [10, 0.5], [9, 0.5], [7, 1], [5, 1]],
  [[4, 1], [5, 1], [7, 1], [9, 1]],
  [[10, 1], [9, 1], [7, 2]]
];
for (let p = 0; p < phrases.length; p++) {
  const start = 16 + p * 8; let cursor = start;
  for (const [d, len] of phrases[p]) {
    const note = noteAtDegree(d, 1);
    add(cursor, len * 1.18, flute(note, len * 1.18 * BEAT, p < 2 ? 0.105 : 0.145));
    cursor += len;
  }
}
// Final cadence rings into the opening D drone.
add(60, 2.8, bell(74, 2.8 * BEAT, 0.05));

// Short stereo room reflections, kept subtle so the attack remains clear on phone speakers.
for (const [delay, gain, side] of [[0.17, 0.13, 1], [0.31, 0.085, -1], [0.49, 0.045, 1]]) {
  const offset = Math.round(delay * SR);
  for (let i = offset; i < N; i++) {
    if (side > 0) { left[i] += right[i - offset] * gain; right[i] += left[i - offset] * gain * 0.7; }
    else { right[i] += left[i - offset] * gain; left[i] += right[i - offset] * gain * 0.7; }
  }
}
// Seam crossfade helps hide the loop boundary.
const fade = Math.round(0.55 * SR);
for (let i = 0; i < fade; i++) {
  const t = i / fade, a = Math.cos(t * Math.PI / 2), b = Math.sin(t * Math.PI / 2), j = N - fade + i;
  const l = left[i], r = right[i], tailL = left[j], tailR = right[j];
  left[i] = l * b + tailL * a; right[i] = r * b + tailR * a;
  left[j] = tailL * a + l * b; right[j] = tailR * a + r * b;
}
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs((left[i] + right[i]) * 0.5));
const header = Buffer.alloc(44), dataBytes = N * 2;
header.write('RIFF', 0); header.writeUInt32LE(36 + dataBytes, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(dataBytes, 40);
const pcm = Buffer.allocUnsafe(dataBytes), gain = 0.84 / (peak || 1);
for (let i = 0; i < N; i++) {
  const mono = (left[i] + right[i]) * 0.5;
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mono * gain)) * 32767), i * 2);
}
const dest = path.join(__dirname, '..', 'audio', 'bgm_engawa.wav');
fs.writeFileSync(dest, Buffer.concat([header, pcm]));
console.log(`Created ${dest} (${DURATION.toFixed(1)}s, ${SR}Hz mono)`);
