"""Original soft instrumental table loops; no samples or downloaded recordings.

Run with Python 3. All notes, synthesis and arrangement are authored for this
project. Generated PCM WAV files are checked in for broadly compatible playback.
"""
import array
import math
import random
import wave
from pathlib import Path

RATE = 22050
ROOT = Path(__file__).resolve().parents[1] / "public/activity/game-audio/room-v2"

# key, tempo, chord roots relative to key, melody contours
THEMES = {
    "landlord": (60, 104, [0, 5, 7, 0, 0, 9, 5, 7], [4, 7, 9, 7, 4, 2, 0, 2]),
    "shuangkou": (62, 100, [0, 7, 9, 5, 0, 5, 7, 0], [7, 9, 11, 14, 9, 7, 4, 2]),
    "mahjong": (65, 86, [0, 9, 5, 7, 0, 9, 5, 7], [0, 2, 4, 7, 9, 7, 4, 2]),
    "relay": (60, 112, [0, 5, 9, 7, 0, 5, 9, 7], [0, 7, 12, 9, 4, 7, 9, 11]),
    "holdem": (55, 88, [0, 9, 2, 7, 0, 5, 2, 7], [7, 11, 14, 12, 9, 7, 4, 2]),
    "duel": (57, 96, [0, 5, 0, 7, 0, 9, 5, 7], [2, 4, 7, 4, 9, 11, 7, 2]),
}


def render(name, theme):
    key, bpm, roots, melody = theme
    beat = 60 / bpm
    length = round(32 * beat * RATE)
    left, right = array.array("f", [0]) * length, array.array("f", [0]) * length
    rng = random.Random(name)

    def note(midi, start, duration, volume, pan=0, color="keys"):
        freq = 440 * 2 ** ((midi - 69) / 12)
        start = round(start * beat * RATE)
        duration = round(duration * beat * RATE)
        decay = {"keys": 4.5, "bass": 2.3, "bell": 6.5, "brush": 20}[color]
        for n in range(duration):
            t = n / RATE
            phase = math.tau * freq * t
            env = min(1, t / .018) * math.exp(-decay * t) * min(1, (duration - n) / (RATE * .06))
            if color == "brush":
                sample = (rng.random() * 2 - 1) * .35
            elif color == "bass":
                sample = math.sin(phase) + .12 * math.sin(2 * phase)
            elif color == "bell":
                sample = math.sin(phase) + .18 * math.sin(phase * 2.01) * math.exp(-8 * t)
            else:
                sample = math.sin(phase + .35 * math.sin(phase * 2) * math.exp(-5 * t))
                sample += .16 * math.sin(phase * 3) * math.exp(-10 * t)
            sample *= env * volume
            idx = (start + n) % length
            left[idx] += sample * math.sqrt((1 - pan) / 2)
            right[idx] += sample * math.sqrt((1 + pan) / 2)

    for bar, root in enumerate(roots):
        offset = bar * 4
        third = 3 if root in (2, 9) else 4
        chord = [key + root, key + root + third, key + root + 7, key + root + 10]
        for n, pitch in enumerate(chord):
            note(pitch, offset + n * .08, 2.75, .075, -.35 + n * .22)
        for n, pitch in enumerate(chord[1:]):
            note(pitch, offset + 2 + n * .07, 1.8, .035, -.25 + n * .25)
        note(key + root - 24, offset, 2.0, .14, color="bass")
        note(key + root - 17, offset + 2.5, 1.35, .08, color="bass")
        for step in (1, 3):
            note(60, offset + step, .30, .024, .4, color="brush")
        # Sparse phrase, with a little stereo echo. Avoid continuous busy melody.
        for index, step in enumerate((.5, 1.5, 3.0) if name == "relay" else (.5, 2.5)):
            pitch = key + 12 + melody[(bar + index * 2) % len(melody)]
            note(pitch, offset + step, 1.35, .065, -.2, color="bell")
            note(pitch, offset + step + .28, 1.15, .013, .55, color="bell")
    peak = max(max(map(abs, left)), max(map(abs, right)))
    gain = .65 / max(peak, .01)
    pcm = array.array("h")
    for a, b in zip(left, right):
        pcm.extend((int(a * gain * 32767), int(b * gain * 32767)))
    with wave.open(str(ROOT / (name + ".wav")), "wb") as output:
        output.setparams((2, 2, RATE, length, "NONE", "not compressed"))
        output.writeframes(pcm.tobytes())


if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    for game, theme in THEMES.items():
        render(game, theme)
