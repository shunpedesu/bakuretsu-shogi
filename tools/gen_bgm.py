#!/usr/bin/env python3
# 使い方: python3 tools/gen_bgm.py <出力フォルダ> → WAVを書き出し、ffmpeg -i x.wav -b:a 128k x.mp3 でMP3にして audio/ へ置く
# 対応: 布陣=bgm_calm / 死闘=bgm_cool / 必殺=bgm_hype
"""爆裂将棋のオリジナルBGM 3曲を、外部音源を使わずコードだけで合成する。"""
import numpy as np
import wave
import struct
import sys
import os

SR = 44100

# ===== synth helpers =====
def env_adsr(n, a=0.01, d=0.08, s=0.6, r=0.1):
    out = np.ones(n)
    a_n = max(1, int(a*SR)); d_n = max(1, int(d*SR)); r_n = max(1, int(r*SR))
    a_n = min(a_n, n); d_n = min(d_n, max(1, n-a_n))
    r_n = min(r_n, max(1, n-a_n-d_n))
    out[:a_n] = np.linspace(0, 1, a_n)
    out[a_n:a_n+d_n] = np.linspace(1, s, d_n)
    sustain_n = n - a_n - d_n - r_n
    if sustain_n > 0:
        out[a_n+d_n:a_n+d_n+sustain_n] = s
    out[-r_n:] = np.linspace(s, 0, r_n)
    return out

def square(freq, n, duty=0.5):
    t = np.arange(n) / SR
    return np.where((t*freq) % 1 < duty, 1.0, -1.0)

def saw(freq, n):
    t = np.arange(n) / SR
    return 2*((t*freq) % 1) - 1

def tri(freq, n):
    t = np.arange(n) / SR
    return 2*np.abs(2*((t*freq) % 1) - 1) - 1

def sine(freq, n):
    t = np.arange(n) / SR
    return np.sin(2*np.pi*freq*t)

def noise(n):
    return np.random.uniform(-1, 1, n)

def note_freq(midi):
    return 440.0 * 2**((midi-69)/12)

def kick(n_total, pos, dur=0.15, amp=0.9):
    nn = int(dur*SR)
    t = np.arange(nn)/SR
    f = 120*np.exp(-t*25) + 40
    phase = 2*np.pi*np.cumsum(f)/SR
    body = np.sin(phase) * np.exp(-t*8) * amp
    click = noise(int(0.005*SR)) * 0.5
    body[:len(click)] += click
    place(n_total, body, pos)

def snare(n_total, pos, dur=0.12, amp=0.6):
    nn = int(dur*SR)
    t = np.arange(nn)/SR
    body = noise(nn) * np.exp(-t*18) * amp
    tone = sine(220, nn) * np.exp(-t*20) * 0.3
    place(n_total, body+tone, pos)

def hat(n_total, pos, dur=0.05, amp=0.3):
    nn = int(dur*SR)
    t = np.arange(nn)/SR
    body = noise(nn) * np.exp(-t*60) * amp
    place(n_total, body, pos)

def taiko(n_total, pos, dur=0.25, amp=1.0, pitch=70):
    nn = int(dur*SR)
    t = np.arange(nn)/SR
    f = pitch*np.exp(-t*12) + 45
    phase = 2*np.pi*np.cumsum(f)/SR
    body = np.sin(phase) * np.exp(-t*5) * amp
    body += noise(nn)*np.exp(-t*25)*0.3
    place(n_total, body, pos)

# a global buffer trick
_BUF = None
def place(n_total, snippet, pos):
    end = min(pos+len(snippet), n_total)
    _BUF[pos:end] += snippet[:end-pos]

def tone_note(freq, dur, wave_fn=saw, amp=0.3, a=0.01, d=0.1, s=0.7, r=0.08, detune=0):
    n = int(dur*SR)
    if detune:
        sig = 0.5*wave_fn(freq, n) + 0.5*wave_fn(freq*(1+detune/1000), n)
    else:
        sig = wave_fn(freq, n)
    return sig * env_adsr(n, a, d, s, r) * amp

def place_note(n_total, pos, freq, dur, wave_fn=saw, amp=0.3, a=0.01, d=0.1, s=0.7, r=0.08, detune=0):
    sig = tone_note(freq, dur, wave_fn, amp, a, d, s, r, detune)
    place(n_total, sig, pos)

def lowpass(x, cutoff):
    # simple 1-pole lowpass
    y = np.zeros_like(x)
    alpha = cutoff / (cutoff + SR/(2*np.pi))
    prev = 0.0
    for i in range(len(x)):
        prev = prev + alpha*(x[i]-prev)
        y[i] = prev
    return y

def highpass(x, cutoff):
    y = np.zeros_like(x)
    alpha = SR/(2*np.pi) / (cutoff + SR/(2*np.pi))
    prev_in = 0.0; prev_out = 0.0
    for i in range(len(x)):
        prev_out = alpha*(prev_out + x[i] - prev_in)
        prev_in = x[i]
        y[i] = prev_out
    return y

def save_wav(path, data):
    data = np.clip(data, -1, 1)
    pcm = (data*32000).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f"  saved: {path} ({len(data)/SR:.1f}s)")

def new_buf(dur):
    global _BUF
    _BUF = np.zeros(int(dur*SR))
    return _BUF

# ===== BGM 1: 対局開始 "布陣" =====
# tempo ~96 BPM, dignified, tense start
def make_bgm1():
    print("[1/3] 布陣 (Fuyoku) — 対局開始BGM")
    BPM = 96
    beat = 60/BPM
    bar = beat*4
    total_bars = 24
    dur = bar*total_bars
    buf = new_buf(dur + 1.0)
    n_total = len(buf)

    # chord progression (Am - F - C - G variant for epic feel) in A minor
    # use midi roots
    prog = [
        (57, 'm'),  # Am
        (53, 'M'),  # F
        (60, 'M'),  # C
        (55, 'M'),  # G
    ]*6  # 24 bars

    # BASS: driving 8th note root pulses
    for bi in range(total_bars):
        root, _ = prog[bi]
        bar_start = bi*bar
        for s in range(8):
            pos = int((bar_start + s*beat/2)*SR)
            place_note(n_total, pos, note_freq(root-24), beat/2*0.9,
                       wave_fn=saw, amp=0.28, a=0.005, d=0.05, s=0.7, r=0.03, detune=5)

    # CHORDS: pad on each bar
    for bi in range(total_bars):
        root, qual = prog[bi]
        bar_start = bi*bar
        pos = int(bar_start*SR)
        if qual == 'm':
            notes = [root, root+3, root+7, root+12]
        else:
            notes = [root, root+4, root+7, root+12]
        for n_midi in notes:
            place_note(n_total, pos, note_freq(n_midi-12), bar*0.95,
                       wave_fn=tri, amp=0.08, a=0.3, d=0.5, s=0.6, r=0.3)

    # MELODY: simple rising motif every 2 bars
    # Am pentatonic: A C D E G
    melody_notes_by_chord = {
        57: [69, 72, 76, 72, 69, 67, 69, 72],  # over Am
        53: [69, 72, 74, 72, 69, 65, 69, 72],  # over F
        60: [72, 76, 79, 76, 72, 67, 72, 76],  # over C
        55: [71, 74, 79, 74, 71, 67, 71, 74],  # over G
    }
    for bi in range(total_bars):
        root, _ = prog[bi]
        mel = melody_notes_by_chord[root]
        bar_start = bi*bar
        for s, m in enumerate(mel):
            pos = int((bar_start + s*beat/2)*SR)
            amp = 0.18 if bi >= 8 else 0.12
            place_note(n_total, pos, note_freq(m), beat/2*0.85,
                       wave_fn=square, amp=amp, a=0.005, d=0.04, s=0.7, r=0.04)

    # DRUMS: taiko on 1 and 3, lighter on 2/4
    for bi in range(total_bars):
        bar_start = bi*bar
        for b in range(4):
            pos = int((bar_start + b*beat)*SR)
            if b == 0:
                taiko(n_total, pos, 0.3, amp=0.7, pitch=65)
            elif b == 2:
                taiko(n_total, pos, 0.25, amp=0.55, pitch=75)
            else:
                taiko(n_total, pos, 0.12, amp=0.3, pitch=90)
        # off-beat hats
        for b in range(8):
            pos = int((bar_start + b*beat/2 + beat/4)*SR)
            hat(n_total, pos, 0.04, amp=0.12)

    # subtle reverb tail via simple delay
    out = _BUF
    delay_s = int(0.18*SR)
    out[delay_s:] += out[:-delay_s]*0.18
    delay_s2 = int(0.34*SR)
    out[delay_s2:] += out[:-delay_s2]*0.1

    # normalize
    out = out / max(abs(out).max(), 1e-6) * 0.85
    return out

# ===== BGM 2: 死闘 "DEATH MATCH" =====
# tempo ~140 BPM, driving, epic battle
def make_bgm2():
    print("[2/3] 死闘 (Shitou) — 中盤バトルBGM")
    BPM = 140
    beat = 60/BPM
    bar = beat*4
    total_bars = 32
    dur = bar*total_bars
    buf = new_buf(dur + 1.0)
    n_total = len(buf)

    # Dm - Bb - F - C epic progression
    prog_8bar = [(50,'m'),(50,'m'),(46,'M'),(46,'M'),(53,'M'),(53,'M'),(48,'M'),(48,'M')]
    prog = prog_8bar * 4  # 32 bars

    # BASS: 16th note driving
    for bi in range(total_bars):
        root, _ = prog[bi]
        bar_start = bi*bar
        pattern = [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]  # steady 16ths
        for s in range(16):
            pos = int((bar_start + s*beat/4)*SR)
            amp = 0.28 if s%4==0 else 0.22
            place_note(n_total, pos, note_freq(root-24+pattern[s]), beat/4*0.9,
                       wave_fn=saw, amp=amp, a=0.002, d=0.03, s=0.6, r=0.02, detune=7)

    # POWER CHORDS: on each bar
    for bi in range(total_bars):
        root, qual = prog[bi]
        bar_start = bi*bar
        # stabs on 1, 2.5, 3, 4.5 (syncopated)
        hits = [0, 1.5, 2, 3.5]
        for h in hits:
            pos = int((bar_start + h*beat)*SR)
            notes = [root-12, root-5, root]  # power chord
            for n_midi in notes:
                place_note(n_total, pos, note_freq(n_midi), beat*0.4,
                           wave_fn=saw, amp=0.1, a=0.002, d=0.08, s=0.5, r=0.05, detune=10)

    # LEAD MELODY: dramatic, bars 8-24
    # Dm natural minor: D E F G A Bb C
    lead_patterns = {
        50: [74, 77, 81, 77, 74, 77, 81, 84, 81, 77, 74, 77, 74, 72, 74, 77],
        46: [74, 77, 81, 82, 81, 77, 74, 77, 79, 77, 74, 72, 74, 70, 74, 77],
        53: [77, 81, 84, 81, 77, 74, 77, 81, 84, 81, 77, 74, 72, 74, 77, 74],
        48: [79, 76, 72, 76, 79, 83, 79, 76, 74, 76, 79, 76, 72, 74, 76, 79],
    }
    for bi in range(8, total_bars):
        root, _ = prog[bi]
        mel = lead_patterns[root]
        bar_start = bi*bar
        for s, m in enumerate(mel):
            pos = int((bar_start + s*beat/4)*SR)
            amp = 0.22
            place_note(n_total, pos, note_freq(m), beat/4*0.9,
                       wave_fn=square, amp=amp, a=0.003, d=0.03, s=0.75, r=0.03)
        # octave echo doubling (subtle)
        for s, m in enumerate(mel):
            pos = int((bar_start + s*beat/4)*SR)
            place_note(n_total, pos, note_freq(m+12), beat/4*0.9,
                       wave_fn=tri, amp=0.08, a=0.003, d=0.03, s=0.7, r=0.03)

    # DRUMS: four-on-the-floor + snare backbeat
    for bi in range(total_bars):
        bar_start = bi*bar
        for b in range(4):
            pos = int((bar_start + b*beat)*SR)
            kick(n_total, pos, 0.14, amp=0.85)
        snare(n_total, int((bar_start + beat)*SR), 0.12, amp=0.55)
        snare(n_total, int((bar_start + 3*beat)*SR), 0.12, amp=0.55)
        for b in range(8):
            pos = int((bar_start + b*beat/2 + beat/4)*SR)
            hat(n_total, pos, 0.04, amp=0.16)
        # extra taiko fills every 4 bars
        if (bi+1) % 4 == 0:
            for i in range(4):
                pos = int((bar_start + 3*beat + i*beat/4)*SR)
                taiko(n_total, pos, 0.1, amp=0.4, pitch=80-i*10)

    out = _BUF
    # slight delay
    delay_s = int(0.09*SR)
    out[delay_s:] += out[:-delay_s]*0.15

    out = out / max(abs(out).max(), 1e-6) * 0.88
    return out

# ===== BGM 3: 必殺 "FINAL BLOW" =====
# tempo ~160 BPM, climactic, heroic/dramatic
def make_bgm3():
    print("[3/3] 必殺 (Hissatsu) — 終盤クライマックスBGM")
    BPM = 160
    beat = 60/BPM
    bar = beat*4
    total_bars = 32
    dur = bar*total_bars
    buf = new_buf(dur + 1.0)
    n_total = len(buf)

    # Em - C - G - D (epic power ballad in Em)
    prog = [(52,'m'),(48,'M'),(55,'M'),(50,'M')] * 8  # 32 bars

    # BASS: pumping 8ths with octave jumps
    for bi in range(total_bars):
        root, _ = prog[bi]
        bar_start = bi*bar
        for s in range(8):
            jump = 12 if s%2==1 else 0
            pos = int((bar_start + s*beat/2)*SR)
            place_note(n_total, pos, note_freq(root-24+jump), beat/2*0.85,
                       wave_fn=saw, amp=0.3, a=0.003, d=0.04, s=0.65, r=0.03, detune=8)

    # BIG CHORDS: strings-like pad
    for bi in range(total_bars):
        root, qual = prog[bi]
        bar_start = bi*bar
        pos = int(bar_start*SR)
        if qual == 'm':
            notes = [root, root+3, root+7, root+10, root+12]
        else:
            notes = [root, root+4, root+7, root+11, root+12]
        for n_midi in notes:
            # layered tri + saw for lush
            place_note(n_total, pos, note_freq(n_midi), bar*0.95,
                       wave_fn=tri, amp=0.07, a=0.15, d=0.3, s=0.7, r=0.3, detune=5)
            place_note(n_total, pos, note_freq(n_midi+12), bar*0.95,
                       wave_fn=tri, amp=0.04, a=0.2, d=0.3, s=0.6, r=0.3)

    # STABS: short hits on offbeats for intensity
    for bi in range(total_bars):
        root, qual = prog[bi]
        bar_start = bi*bar
        for h in [1.5, 3.5]:
            pos = int((bar_start + h*beat)*SR)
            notes = [root+7, root+12]
            for n_midi in notes:
                place_note(n_total, pos, note_freq(n_midi), 0.15,
                           wave_fn=square, amp=0.1, a=0.002, d=0.05, s=0.3, r=0.05)

    # LEAD MELODY: soaring, heroic
    # Em pentatonic emphasis: E G A B D
    melody_by_chord = {
        52: [76, 79, 83, 79, 76, 83, 86, 83, 79, 76, 74, 76, 79, 83, 79, 76],
        48: [76, 79, 84, 79, 76, 72, 76, 79, 84, 88, 84, 79, 76, 79, 76, 72],
        55: [79, 83, 86, 83, 79, 86, 91, 86, 83, 79, 83, 86, 83, 79, 83, 79],
        50: [74, 78, 81, 78, 74, 78, 81, 86, 83, 81, 78, 74, 78, 81, 78, 74],
    }
    # lead comes in from bar 4
    for bi in range(4, total_bars):
        root, _ = prog[bi]
        mel = melody_by_chord[root]
        bar_start = bi*bar
        for s, m in enumerate(mel):
            pos = int((bar_start + s*beat/4)*SR)
            amp = 0.25
            # main lead
            place_note(n_total, pos, note_freq(m), beat/4*0.9,
                       wave_fn=square, amp=amp, a=0.003, d=0.03, s=0.78, r=0.03)
            # harmony a fifth below
            place_note(n_total, pos, note_freq(m-7), beat/4*0.9,
                       wave_fn=tri, amp=0.09, a=0.003, d=0.03, s=0.7, r=0.03)

    # DRUMS: heavy rock + taiko accents
    for bi in range(total_bars):
        bar_start = bi*bar
        for b in range(4):
            pos = int((bar_start + b*beat)*SR)
            kick(n_total, pos, 0.14, amp=0.9)
        snare(n_total, int((bar_start + beat)*SR), 0.13, amp=0.6)
        snare(n_total, int((bar_start + 3*beat)*SR), 0.13, amp=0.6)
        # driving 16th hats
        for b in range(16):
            pos = int((bar_start + b*beat/4)*SR)
            amp = 0.18 if b%2==0 else 0.11
            hat(n_total, pos, 0.03, amp=amp)
        # big taiko on bar 1
        taiko(n_total, int(bar_start*SR), 0.35, amp=0.6, pitch=55)
        # fills every 4 bars
        if (bi+1) % 4 == 0:
            for i in range(4):
                pos = int((bar_start + 3.5*beat + i*beat/8)*SR)
                taiko(n_total, pos, 0.08, amp=0.45, pitch=90-i*12)

    out = _BUF
    delay_s = int(0.075*SR)
    out[delay_s:] += out[:-delay_s]*0.18
    delay_s2 = int(0.22*SR)
    out[delay_s2:] += out[:-delay_s2]*0.1

    out = out / max(abs(out).max(), 1e-6) * 0.9
    return out


def main():
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    np.random.seed(42)

    tracks = [
        ('bgm_fuyoku',  '布陣 — 対局開始',    make_bgm1),
        ('bgm_shitou',  '死闘 — 中盤戦',      make_bgm2),
        ('bgm_hissatsu','必殺 — 終盤クライマックス', make_bgm3),
    ]
    for slug, title, fn in tracks:
        audio = fn()
        wav_path = os.path.join(out_dir, f'{slug}.wav')
        save_wav(wav_path, audio)

if __name__ == '__main__':
    main()
