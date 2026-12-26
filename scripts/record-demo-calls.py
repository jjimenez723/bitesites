"""Records the example calls in the Byte and Bit demo from the lines in src/site/demo/scenes.js.

  /Volumes/Angel/dashboard-demos/.venv/bin/python scripts/record-demo-calls.py [scene ...]

Byte is read in the same ElevenLabs voice the live agent uses (functions/web-agents.js). Uses ElevenLabs credits: about
350 characters a call. Writes home/assets/calls/<scene>.mp3 and src/site/demo/calls.js (line times and loudness, for the
captions and Byte's mouth).
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, '/Volumes/Angel/dashboard-demos')
from pipeline import elevenlabs as E

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'home/assets/calls'
SR = 24000
VOICES = {'byte': 'hpp4J3VqNfWAUOO0d1Us', 'barber': 'iP95p4xoKVk53GoZ742B', 'dental': 'FGY2WhTYpPnrIDTdsKH5',
          'restaurant': 'kdmDKE6EkgrWrrykO9Qt', 'contractor': 'cjVigY5qzO86Huf0OWal', 'law': 'bIHbv24MWmeRgasZH58o'}
PHONE = 'highpass=f=320,highpass=f=320,lowpass=f=3300,lowpass=f=3300,acompressor=threshold=-20dB:ratio=3,volume=1.5'
CLEAN = 'highpass=f=90,acompressor=threshold=-20dB:ratio=2.5,volume=1.25'


def pcm(mp3, chain):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-af', chain, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], input=mp3, capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    loud = np.flatnonzero(np.abs(x) > .012)
    x = x[max(0, loud[0] - 480):loud[-1] + 1900]
    return x * (.105 / np.sqrt((x[np.abs(x) > .01] ** 2).mean()))


def ring():
    t = np.arange(int(SR * .95)) / SR
    fade = np.clip(np.minimum(t / .02, (.95 - t) / .06), 0, 1)
    return ((np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * .045 * fade).astype(np.float32)


scenes = json.loads(subprocess.run(['node', '--input-type=module', '-e', "import {SCENES} from './src/site/demo/scenes.js';console.log(JSON.stringify(SCENES))"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
target = ROOT / 'src/site/demo/calls.js'
calls = json.loads(target.read_text().split('export const CALLS = ', 1)[1].rstrip(';\n')) if target.exists() else {}
OUT.mkdir(parents=True, exist_ok=True)
for scene in scenes:
    if len(sys.argv) > 1 and scene['id'] not in sys.argv[1:]:
        continue
    parts, at, lines = [ring(), np.zeros(int(SR * .3), np.float32)], .95 + .3, []
    said = [text.replace('AI', 'A.I.') for _, text in scene['call']]
    for i, (who, _) in enumerate(scene['call']):
        voice = VOICES['byte'] if who == 'byte' else VOICES[scene['id']]
        clip = E.synthesize(said[i], voice_id=voice, model='eleven_multilingual_v2', stability=.42, similarity_boost=.8, style=.25, speed=1.06 if who == 'byte' else 1.03, seed=7, previous_text=said[i - 1] if i else None)
        x = pcm(clip.audio, CLEAN if who == 'byte' else PHONE)
        lines.append([round(at, 2), round(at + len(x) / SR, 2)])
        gap = np.zeros(int(SR * .26), np.float32)
        parts += [x, gap]
        at += (len(x) + len(gap)) / SR
    x = np.concatenate(parts)
    hop = SR // 20
    level = np.array([np.sqrt((x[i:i + hop] ** 2).mean()) for i in range(0, len(x), hop)])
    env = ''.join(str(int(min(9, v / .2 * 9 + .4))) for v in level)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'alimiter=limit=.89,loudnorm=I=-16:TP=-1.5', '-ar', '44100', '-b:a', '80k', str(OUT / f"{scene['id']}.mp3")], input=x.astype('<f4').tobytes(), check=True)
    calls[scene['id']] = {'seconds': round(len(x) / SR, 2), 'lines': lines, 'level': env}
    print(scene['id'], calls[scene['id']]['seconds'], (OUT / f"{scene['id']}.mp3").stat().st_size, flush=True)
target.write_text('// Written by scripts/record-demo-calls.py. Line times in seconds; loudness 0 to 9, 20 a second.\nexport const CALLS = ' + json.dumps(calls) + ';\n')
