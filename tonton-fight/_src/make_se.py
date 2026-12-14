#!/usr/bin/env python3
"""打撃の効果音を作る：_src/se の素材を重ね、軽く歪ませて assets/se に書き出す（要 numpy）。
使い方：python3 crime-fight/_src/make_se.py　（配合は下の MIX）"""
import os
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT, RATE = os.path.join(HERE, 'se'), os.path.join(HERE, '..', 'assets', 'se'), 48000

# 名前: (歪みの強さ, 仕上がりの最大値, [(素材, 音量)])。{n} は 1・2（2通り作って交互に鳴らす）
MIX = {
    'hit0':  (1.3, .50, [('light_{n}', .8), ('sharp', .30)]),
    'hit1':  (1.6, .66, [('light_{n}', .8), ('sharp', .50)]),
    'hit':   (1.7, .66, [('heavy_{n}', .5), ('sharp', .45)]),
    'hit2':  (1.9, .76, [('heavy_{n}', .55), ('sharp', .40), ('critical_{n}', .35)]),
    'hit3':  (2.0, .84, [('heavy_{n}', .5), ('critical_{n}', .75), ('sharp', .20)]),
    'hit4':  (2.2, .95, [('big_critical', .6), ('heavy_{n}', .3), ('critical_{n}', .55)]),
    'hitC':  (2.2, .92, [('big_heavy', .35), ('critical_{n}', .85), ('sharp', .30)]),
    'heavy': (1.8, .78, [('heavy_{n}', .6), ('big_heavy', .35), ('sharp', .15)]),
}


def load(name):
    with wave.open(os.path.join(SRC, name + '.wav')) as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (RATE, 1, 2), name
        return np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32768


def render(drive, peak, layers, n):
    parts = [load(name.format(n=n)) * gain for name, gain in layers]
    mix = np.zeros(max(map(len, parts)))
    for p in parts:
        mix[:len(p)] += p
    mix = np.tanh(drive * mix / np.abs(mix).max())
    mix *= peak / np.abs(mix).max()
    fade = int(RATE * .008)
    mix[-fade:] *= np.linspace(1, 0, fade)
    return mix


def main():
    os.makedirs(OUT, exist_ok=True)
    for kind, (drive, peak, layers) in MIX.items():
        for n in (1, 2):
            data = (render(drive, peak, layers, n) * 32767).astype('<i2')
            with wave.open(os.path.join(OUT, f'{kind}_{n}.wav'), 'wb') as w:
                w.setnchannels(1)
                w.setsampwidth(2)
                w.setframerate(RATE)
                w.writeframes(data.tobytes())


if __name__ == '__main__':
    main()
