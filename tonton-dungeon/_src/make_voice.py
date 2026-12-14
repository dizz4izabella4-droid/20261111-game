"""英語アナウンサーの声を作る（2026-12-05）。
Kokoro-82M v1.0（Apache-2.0）の am_adam。声の高さを変える加工はしない。
使い方：
  pip install kokoro-onnx soundfile  （ffmpeg も必要）
  モデル2つ（kokoro-v1.0.onnx・voices-v1.0.bin）を
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1 から /tmp/tts/models/ に置く
  python3 tonton-dungeon/_src/make_voice.py
出力：tonton-dungeon/assets/voice/<名前>.mp3（S・G・T で共用）"""
import os, subprocess, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

M = os.environ.get('KOKORO_DIR', '/tmp/tts/models')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'voice')
VOICE, SPEED = 'am_adam', 0.9
# 名前: 読ませる文（'/' で始まるものは発音記号で読ませる）
LINES = {
    'round_1': 'Round one!', 'round_2': 'Round two!', 'round_3': 'Round three!',
    'round_4': 'Round four!', 'round_5': 'Round five!', 'final_round': 'Final round!',
    'fight': 'Fight!', 'ko': '/kˌeɪˈoʊ!', 'double_ko': '/dˈʌbəl kˌeɪˈoʊ!',
    'time_up': 'Time up!', 'perfect': 'Perfect!', 'draw': 'Draw game.',
    'you_win': 'You win!', 'you_lose': 'You lose.',
    'p1_wins': 'Player one wins!', 'p2_wins': 'Player two wins!',
    'counter': 'Counter!', 'punish_counter': 'Punish counter!', 'first_attack': 'First attack!',
    'crush': 'Crush!', 'wall_splat': 'Wall splat!',
}

def trim(a, th=0.01):
    i = np.where(np.abs(a) > th)[0]
    return a[max(i[0] - 240, 0):i[-1] + 2400] if len(i) else a

def main():
    k = Kokoro(os.path.join(M, 'kokoro-v1.0.onnx'), os.path.join(M, 'voices-v1.0.bin'))
    v = k.get_voice_style(VOICE)
    os.makedirs(OUT, exist_ok=True)
    for name, text in LINES.items():
        ph = text.startswith('/')
        a, sr = k.create(text[1:] if ph else text, voice=v, speed=SPEED, lang='en-us', is_phonemes=ph)
        a = trim(a); a = a / np.max(np.abs(a)) * 0.89
        with tempfile.NamedTemporaryFile(suffix='.wav') as w:
            sf.write(w.name, a, sr)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w.name, '-ar', '24000', '-ac', '1', '-b:a', '48k', os.path.join(OUT, name + '.mp3')], check=True)
        print(name, round(len(a) / sr, 2), 's')

if __name__ == '__main__':
    main()
