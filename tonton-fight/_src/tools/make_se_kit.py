import subprocess, numpy as np, wave, sys, os, json
RAW, OUT = sys.argv[1], sys.argv[2]
SR = 44100
P = {'impact': 'Impact Sounds', 'iface': 'Interface Sounds', 'rpg': 'RPG Audio'}
def find(name):
    for d in P:
        for root, _, fs in os.walk(os.path.join(RAW, d)):
            if name + '.ogg' in fs: return d, os.path.join(root, name + '.ogg')
    raise SystemExit('missing ' + name)
def load(path):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)
def rate(x, r):
    if r == 1: return x
    n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
# 種類: [[(素材, 速さ, 音量, 遅れ秒), ...] 1つ目, 2つ目]
S = {
 'swing0': [[('cloth1', 1.3, 1, 0)], [('cloth2', 1.35, 1, 0)]],
 'swing1': [[('cloth3', 1.05, 1, 0)], [('cloth4', 1.0, 1, 0)]],
 'swing2': [[('clothBelt', .8, 1, 0), ('cloth3', .7, .6, 0)], [('clothBelt2', .8, 1, 0), ('cloth4', .7, .6, 0)]],
 'block0': [[('impactWood_light_000', 1, 1, 0), ('impactSoft_medium_000', 1.1, .6, 0)], [('impactWood_light_001', 1, 1, 0), ('impactSoft_medium_001', 1.1, .6, 0)]],
 'block1': [[('impactWood_heavy_000', .9, 1, 0), ('impactSoft_heavy_000', .9, .8, 0)], [('impactWood_heavy_001', .9, 1, 0), ('impactSoft_heavy_001', .9, .8, 0)]],
 'grab': [[('cloth1', .9, .9, 0), ('impactSoft_medium_002', .9, 1, .02)], [('cloth2', .9, .9, 0), ('impactSoft_medium_003', .9, 1, .02)]],
 'tech': [[('impactGeneric_light_000', 1.1, 1, 0), ('impactGeneric_light_001', 1.0, .9, .05)], [('impactGeneric_light_002', 1.1, 1, 0), ('impactGeneric_light_003', 1.0, .9, .05)]],
 'land': [[('footstep_concrete_000', .9, 1, 0)], [('footstep_concrete_001', .9, 1, 0)]],
 'fall': [[('impactSoft_heavy_002', .8, 1, 0), ('impactPlank_medium_000', .8, .5, .03)], [('impactSoft_heavy_003', .8, 1, 0), ('impactPlank_medium_001', .8, .5, .03)]],
 'crush': [[('impactPunch_heavy_000', .75, 1, 0), ('impactSoft_heavy_004', .6, .8, 0), ('impactPlank_medium_002', .7, .4, .01)], [('impactPunch_heavy_001', .75, 1, 0), ('impactSoft_heavy_002', .6, .8, 0), ('impactPlank_medium_003', .7, .4, .01)]],
 'gong': [[('impactBell_heavy_000', .5, 1, 0)], [('impactBell_heavy_001', .5, 1, 0)]],
 'decide': [[('select_002', 1, 1, 0)], [('select_003', 1, 1, 0)]],
 'cancel': [[('back_001', 1, 1, 0)], [('back_002', 1, 1, 0)]],
 'cursor': [[('tick_002', 1, 1, 0)], [('tick_004', 1, 1, 0)]],
 'tick': [[('tick_001', 1, 1, 0)], [('tick_001', 1.02, 1, 0)]],
 'beep': [[('click_002', 1, 1, 0)], [('click_003', 1, 1, 0)]],
 'stamp': [[('drop_002', 1, 1, 0), ('impactPunch_medium_000', .8, .5, 0)], [('drop_003', 1, 1, 0), ('impactPunch_medium_001', .8, .5, 0)]],
}
used = {}
for k, vs in S.items():
    for i, layers in enumerate(vs):
        mix = np.zeros(1)
        for name, r, g, dl in layers:
            d, p = find(name); used[name] = d
            x = rate(load(p), r) * g; off = int(dl * SR)
            if len(mix) < off + len(x): mix = np.pad(mix, (0, off + len(x) - len(mix)))
            mix[off:off + len(x)] += x
        a = np.abs(mix); thr = a.max() * 10 ** (-50 / 20); nz = np.nonzero(a > thr)[0]
        mix = mix[max(0, nz[0] - 20): nz[-1] + 1]
        f = min(len(mix), int(.015 * SR)); mix[-f:] *= np.linspace(1, 0, f)
        mix = mix / np.abs(mix).max() * 10 ** (-1 / 20)
        with wave.open(os.path.join(OUT, f'{k}_{i + 1}.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
json.dump({'map': {k: [[l[0] for l in v] for v in vs] for k, vs in S.items()}, 'src': used}, open(os.path.join(OUT, '..', 'map.json'), 'w'), ensure_ascii=False)
print('ok', len(S) * 2)
