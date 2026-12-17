# SPDX-License-Identifier: GPL-3.0-only
"""Plays both patches from the zone designer on a real engine, silently, and checks that notes and macros arrive.

    python check.py <path to wirescape-engine.exe>

Opens no audio or MIDI device and leaves zones.json and Shop's settings alone. Close Shop and the designer first: they use
the same OSC port."""
import json, os, pathlib, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.request

here = pathlib.Path(__file__).resolve().parent
engine = str(pathlib.Path(sys.argv[1]).resolve())
try:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s: s.bind(('127.0.0.1', 9050))
except OSError: sys.exit('Port 9050 is in use: close Wirescape Shop first.')
tmp = pathlib.Path(tempfile.mkdtemp(prefix='zones-'))
(tmp / 'settings.json').write_text('{}')
shutil.copy(here / 'zones.json', tmp / 'zones.json')
failed = False

def web(path, body=None):
    data = None if body is None else json.dumps(body).encode()
    return json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:5299/' + path, data=data), timeout=5))

for name in ('zones-c-minor-slow', 'zones-blank'):
    latest, reply = {}, {}
    run = subprocess.Popen([engine, '--null-audio', '--settings', str(tmp / 'settings.json')], stdin=subprocess.PIPE,
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding='utf8')
    def read():
        for line in run.stdout:
            try: m = json.loads(line)
            except ValueError: continue
            if m.get('type') == 'telemetry': latest.update(m['telemetry'])
            elif m.get('re') == 'load': reply.update(m)
    threading.Thread(target=read, daemon=True).start()
    patch = json.loads((here / 'patches' / f'{name}.json').read_text(encoding='utf8'))
    run.stdin.write(json.dumps(dict(v=0, id='load', type='loadGraph', patch=patch)) + '\n'); run.stdin.flush()
    script = None
    try:
        for _ in range(100):
            if reply: break
            time.sleep(0.1)
        if not reply.get('ok'): print(f'FAIL {name}: refused: {reply.get("message", "no answer")}'); failed = True; continue
        script = subprocess.Popen(['node', 'designer.mjs'], cwd=here, stdout=subprocess.DEVNULL,
                                  env={**os.environ, 'ZONES': str(tmp / 'zones.json'), 'PORT': '5299'})
        time.sleep(2)
        for zone in web('score')['score']['zones']:
            web('go', dict(zone=zone, now=True))
            time.sleep(8)
            now, pitch = web('now'), latest.get('effective_pitch', {})
            knobs = latest.get('effective', {}).get('103', {})
            macros = all(isinstance(knobs.get(f'knob{i + 1}'), (int, float)) and abs(knobs[f'knob{i + 1}'] - v) < 0.03 for i, v in enumerate(now['macros']))
            root = round(pitch.get('14', pitch.get('130', -99) + 12)) == now['sounding']['root']
            print(f'{"ok  " if macros and root else "FAIL"} {name}, {zone}: macros {"arrive" if macros else knobs}, root {"right" if root else pitch}')
            failed |= not (macros and root)
    finally:
        if script: script.kill(); script.wait()
        run.stdin.close(); run.wait(20)
shutil.rmtree(tmp, ignore_errors=True)
print('Something failed' if failed else 'All good')
sys.exit(failed)
