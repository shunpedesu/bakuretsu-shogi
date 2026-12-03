#!/usr/bin/env python3
# 使い方: python3 tools/gen_bgm_slow.py <出力フォルダ>
#   → bgm_engawa.wav（縁側）と bgm_tsukimi.wav（月見）を書き出す。ffmpeg -i x.wav -b:a 128k x.mp3 で MP3 にして audio/ へ
"""爆裂将棋のオリジナルBGM（ゆっくりの2曲）を、外部音源を使わずコードだけで合成する。
   縁側：66 BPM。陽音階の琴のゆったりした分散和音、やわらかい持続音、低い弦。打楽器なし。
   月見：54 BPM。都節音階。尺八風の息まじりの笛の長い旋律、間をあけた琴、低い持続音、遠くの鈴。
   どちらも切れ目なくくり返せるよう、終わりの響きを曲の頭に重ねてある。"""
import numpy as np, wave, sys, os

SR = 44100
rng = np.random.default_rng(20261203)

def midi(m): return 440.0 * 2 ** ((m - 69) / 12)

def koto(f, dur, amp):
    n = int(dur * SR); t = np.arange(n) / SR
    bend = 1 + 0.012 * np.exp(-t * 40)                    # はじいた直後に少し高い
    ph = 2 * np.pi * np.cumsum(f * bend) / SR
    sig = np.zeros(n)
    for k, (a, dec) in enumerate([(1.0, 2.2), (0.5, 3.4), (0.28, 5.0), (0.16, 7.0), (0.08, 9.0)], start=1):
        sig += a * np.sin(ph * k * (1 + 0.0007 * k)) * np.exp(-t * dec)
    att = np.minimum(1, t / 0.004)
    pick = rng.uniform(-1, 1, n) * np.exp(-t * 120) * 0.15
    return (sig * att + pick) * amp

def pad(freqs, dur, amp, attack=1.6, release=1.8):
    n = int(dur * SR); t = np.arange(n) / SR
    sig = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.11):
            ff = f * 2 ** (det / 12)
            sig += np.sin(2 * np.pi * ff * t + rng.uniform(0, 6.28)) + 0.18 * np.sin(4 * np.pi * ff * t)
    env = np.minimum(1, t / attack) * np.minimum(1, (dur - t) / release)
    return sig / (3 * max(1, len(freqs))) * np.clip(env, 0, 1) * amp

def flute(f, dur, amp):
    n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.9)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    tone = np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    br = rng.uniform(-1, 1, n)
    br = np.convolve(br, np.ones(24) / 24, mode='same')     # 息の音（高い音をけずる）
    env = np.minimum(1, t / 0.28) * np.minimum(1, (dur - t) / 0.6)
    swell = 0.85 + 0.15 * np.sin(np.pi * np.clip(t / dur, 0, 1))
    return (tone * 0.85 + br * 0.35) * np.clip(env, 0, 1) * swell * amp

def bell(f, dur, amp):
    n = int(dur * SR); t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 1.5) + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 3)
    return sig * np.exp(-t * 1.1) * np.minimum(1, t / 0.002) * amp

def bass(f, dur, amp):
    n = int(dur * SR); t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 2)
    env = np.minimum(1, t / 0.03) * np.exp(-t * 0.9)
    return sig * env * amp

def put(buf, pos_s, sig):
    i = int(pos_s * SR); j = min(len(buf), i + len(sig))
    if i < len(buf): buf[i:j] += sig[:j - i]

def reverb(x, secs=2.6, mix=0.28):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = rng.uniform(-1, 1, n) * np.exp(-t * 3.2)
    ir[0] = 0
    L = len(x) + n; size = 1 << (L - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:len(x)]
    wet = wet / (np.abs(wet).max() + 1e-9) * np.abs(x).max()
    return x * (1 - mix) + wet * mix

def finish(buf, loop_len):
    """曲の長さぴったりで切り、はみ出した響きを頭に重ねて切れ目なくくり返せるようにする"""
    n = int(loop_len * SR)
    out = buf[:n].copy(); tail = buf[n:]
    out[:len(tail)] += tail[:n]
    out = out / (np.abs(out).max() + 1e-9) * 0.82
    return out

# ===== 縁側（ゆったり）=====
def engawa():
    bpm = 66; beat = 60 / bpm; bars = 16; L = bars * 4 * beat
    buf = np.zeros(int((L + 6) * SR))
    # 陽音階 D E G A B（D=62）
    yo = [62, 64, 67, 69, 71]
    deg = lambda d: yo[d % 5] + 12 * (d // 5)
    # 4小節ごとの和音の流れ（根音の度数）
    prog = [0, 2, 3, 1, 0, 2, 4, 3, 0, 2, 3, 1, 2, 3, 1, 0]
    for b in range(bars):
        r = prog[b]; t0 = b * 4 * beat
        chord = [deg(r - 5), deg(r - 3), deg(r - 1)]
        put(buf, t0, pad([midi(m) for m in chord], 4 * beat + 1.8, 0.16))
        put(buf, t0, bass(midi(deg(r) - 24), 4 * beat, 0.30))
        # 琴：8分の分散和音（ときどき休む）
        pat = [0, 2, 4, 2, 5, 4, 2, 4] if b % 2 == 0 else [0, 2, 4, 5, 7, 5, 4, 2]
        for i, p in enumerate(pat):
            if b % 4 == 3 and i >= 6: continue
            amp = 0.20 if i % 2 == 0 else 0.13
            put(buf, t0 + i * beat / 2, koto(midi(deg(r + p)), 2.8, amp))
        # 4小節に1回、上でゆっくり旋律
        if b % 4 in (1, 2):
            mel = [deg(r + 7), deg(r + 6), deg(r + 5)] if b % 4 == 1 else [deg(r + 5), deg(r + 6), deg(r + 4)]
            for k, m in enumerate(mel):
                put(buf, t0 + k * 1.33 * beat, koto(midi(m), 3.2, 0.12))
    x = reverb(buf, 2.8, 0.30)
    return finish(x, L), bpm, L

# ===== 月見（しずか）=====
def tsukimi():
    bpm = 54; beat = 60 / bpm; bars = 12; L = bars * 4 * beat
    buf = np.zeros(int((L + 7) * SR))
    # 都節音階 D Eb G A Bb（D=62）
    iy = [62, 63, 67, 69, 70]
    deg = lambda d: iy[d % 5] + 12 * (d // 5)
    # 低い持続音（D と A）
    put(buf, 0, pad([midi(38), midi(45)], L + 3, 0.20, attack=3.0, release=3.0))
    # 笛の旋律：（度数, 長さ[拍]）。休みは None
    phrase = [(5, 3), (7, 1), (6, 4), (None, 2), (5, 2), (3, 2), (4, 4), (None, 4),
              (7, 2), (8, 2), (7, 2), (5, 2), (6, 6), (None, 2), (5, 3), (4, 1), (3, 4), (None, 4)]
    t = 0.0
    for d, ln in phrase:
        if d is not None:
            put(buf, t * beat, flute(midi(deg(d)), ln * beat + 0.5, 0.22))
        t += ln
    # 琴：2拍ごとに1音、ときどき2音
    for b in range(bars * 2):
        if b % 4 == 3: continue
        d = [0, 3, 2, 4, 1, 3, 0, 2][b % 8]
        put(buf, b * 2 * beat, koto(midi(deg(d)), 3.6, 0.16))
        if b % 3 == 1: put(buf, b * 2 * beat + beat, koto(midi(deg(d + 2)), 3.0, 0.10))
    # 遠くの鈴：4小節に1回
    for b in range(0, bars, 4):
        put(buf, b * 4 * beat + 0.02, bell(midi(86), 4.0, 0.06))
    x = reverb(buf, 3.4, 0.36)
    return finish(x, L), bpm, L

def save_wav(path, data):
    pcm = (np.clip(data, -1, 1) * 32000).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(out, exist_ok=True)
    for slug, fn in [('bgm_engawa', engawa), ('bgm_tsukimi', tsukimi)]:
        data, bpm, L = fn()
        save_wav(os.path.join(out, slug + '.wav'), data)
        print(f'{slug}: {bpm} BPM, {L:.1f}s')
