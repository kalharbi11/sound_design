# SPDX-License-Identifier: GPL-3.0-only
"""Builds the two patches the zone designer plays. Run again only to start over: it overwrites patches/."""
import json, pathlib
here = pathlib.Path(__file__).parent
MACROS = json.loads((here / 'zones.json').read_text(encoding='utf8'))['macros']

def row(label, pattern, kind='cv', low=0.0, high=1.0, smooth=0):
    return dict(pattern=pattern, argument=0, kind=kind, input_min=low, input_max=high, output_min=low, output_max=high,
                smoothing_ms=smooth, timeout_ms=0, stale='hold', label=label)
def osc(id, rows): return dict(id=id, module='osc.in', version=1, parameters={}, config=dict(version=1, port=9050, lan=False, rows=rows))
OFF = dict(row('', '/zones/unused'), enabled=False)
NOTES = [row('Root pitch', '/zones/root/pitch', low=-5, high=5), row('Root gate', '/zones/root/gate', 'gate'),
         row('Chord pitch', '/zones/chord/pitch/*', low=-5, high=5), row('Chord gate', '/zones/chord/gate/*', 'gate'),
         row('Melody pitch', '/zones/melody/pitch/*', low=-5, high=5), row('Melody gate', '/zones/melody/gate/*', 'gate'),
         row('Melody velocity', '/zones/melody/velocity/*'), OFF]

class Patch:
    def __init__(self, base): self.p = base
    def add(self, id, module, at, label=None, version=1, **parameters):
        self.p['modules'].append(dict(id=id, module=module, version=version, parameters=parameters)); self.place(id, at, label)
    def place(self, id, at, label=None):
        self.p['ui']['positions'][str(id)] = list(at)
        if label: self.p['ui']['labels'][str(id)] = label
    def cable(self, a, out, b, into): self.p['connections'].append(dict(kind='signal', **{'from': dict(module=a, port=out), 'to': dict(module=b, port=into)}))
    def turn(self, a, out, b, param, amount): self.p['connections'].append(dict(kind='modulation', **{'from': dict(module=a, port=out), 'to': dict(module=b, port=param)}, amount=amount))
    def sequencer(self, x, y):
        """OSC In for the notes (101), OSC In for the macros (102) and the Macros they turn (103)."""
        self.p['modules'] += [osc(101, NOTES), osc(102, [row(f'Macro {i + 1}', f'/zones/macro/{i + 1}', smooth=30) for i in range(8)]),
            dict(id=103, module='essentials.macro', version=1, parameters={f'knob{i + 1}': 0 for i in range(8)},
                 data=dict(labels=dict(page='Zones', rows=[dict(name=n) for n in MACROS])))]
        self.place(101, (x, y), 'Sequencer'); self.place(102, (x, y + 900), 'Macros from the zones'); self.place(103, (x + 800, y + 900), 'Zones')
        for i in range(8): self.turn(102, f'row{i + 1}', 103, f'knob{i + 1}', 1.0)
    def voices(self, x, y):
        """A soft chord voice (110-113) and a struck melody voice (120-122). Both levels are macros."""
        self.add(110, 'ports.macro_oscillator', (x, y), 'Chord voice', model=1, coarse=0, harmonics=0.35, timbre=0.3, morph=0.4, fm_amount=0, timbre_amount=0, morph_amount=0, decay=0.5, lpg_colour=0.5)
        self.add(111, 'essentials.adsr', (x, y + 760), 'Chord envelope', 2, attack=1.6, decay=1.5, sustain=0.75, release=4.0)
        self.add(112, 'essentials.ladder', (x + 900, y), 'Chord filter', 2, cutoff=500, resonance=0.1, drive=0.2)
        self.add(113, 'essentials.vca', (x + 1600, y), 'Chord level', 2, gain=0)
        self.cable(101, 'row3', 110, 'pitch'); self.cable(101, 'row4', 111, 'gate')
        self.cable(110, 'main', 112, 'audio'); self.cable(112, 'audio', 113, 'audio'); self.cable(111, 'envelope', 113, 'gain_cv')
        self.add(120, 'ports.macro_oscillator', (x, y + 1400), 'Melody voice', model=11, coarse=0, harmonics=0.3, timbre=0.35, morph=0.7, fm_amount=0, timbre_amount=0, morph_amount=0, decay=0.7, lpg_colour=0.4)
        self.add(121, 'essentials.vca', (x + 900, y + 1400), 'Melody level', 2, gain=0)
        self.cable(101, 'row5', 120, 'pitch'); self.cable(101, 'row6', 120, 'trigger'); self.cable(101, 'row7', 121, 'gain_cv')
        self.cable(120, 'main', 121, 'audio')
        # An input takes one cable: Stereo Tool makes each voice mono (chord left, melody right), then a Mixer joins them.
        self.add(124, 'essentials.stereo_tool', (x + 2300, y + 700), 'Voices to mono')
        self.mixer(125, (x + 3000, y + 700), 'Chord + melody', (124, 'left'), (124, 'right'))
        self.cable(113, 'audio', 124, 'left'); self.cable(121, 'audio', 124, 'right')
        self.turn(103, 'out6', 113, 'gain', 0.3); self.turn(103, 'out7', 121, 'gain', 0.5); self.turn(103, 'out1', 112, 'cutoff', 0.12)
    def mixer(self, id, at, label, a, b):
        self.add(id, 'essentials.mixer', at, label, level_a=1, level_b=1)
        self.cable(*a, id, 'a'); self.cable(*b, id, 'b')
    def save(self, name):
        text = json.dumps(self.p, indent=1, ensure_ascii=False) + '\n'
        (here / 'patches' / name).write_text(text, encoding='utf8', newline='\n')

# 1. The hall's own patch. The sequencer takes Groove's place; the original sound is unchanged otherwise.
p = json.loads((here / '../public/sound/patches/c-minor-slow.json').read_text(encoding='utf8'))
p['name'] = 'Zones - C minor slow'
p['description'] = 'C minor slow, played by the zone designer (sequencer/README.md) instead of Groove.'
p['modules'] = [m for m in p['modules'] if m['module'] != 'sequencing.groove']
p['ui'].pop('groove', None); p['ui']['positions'].pop('15')
for m in p['modules']:
    if m['module'] == 'essentials.quantizer': m['parameters']['scale'] = 0  # chromatic: they held every note in C minor
for c in p['connections']:
    if c['from']['module'] == 15: c['from'] = dict(module=101, port={'t1_pitch': 'row1', 't1_gate': 'row2'}[c['from']['port']])
a = Patch(p)
a.sequencer(-2600, 2400)
a.voices(-200, 5200)
for id, side, at in ((126, 'left', (2900, -620)), (127, 'right', (2220, 1400))):  # the voices join the echo
    cable = next(c for c in p['connections'] if c['to'] == dict(module=11, port=side))
    p['connections'].remove(cable)
    a.mixer(id, at, f'Into the echo, {side}', (cable['from']['module'], cable['from']['port']), (125, 'audio'))
    a.cable(id, 'audio', 11, side)
drive = {m['id']: m for m in p['modules']}
def lean(knob, module, param, amount, start):  # the macro adds to a knob that now starts lower
    drive[module]['parameters'][param] = start; a.turn(103, f'out{knob}', module, param, amount)
lean(1, 28, 'cutoff', 0.35, 400); lean(2, 11, 'mix', 0.8, 0.0); lean(3, 19, 'mix', 1.0, 0.0); lean(4, 16, 'mix', 1.0, 0.0)
lean(5, 22, 'gain', 0.45, 0.0); lean(8, 29, 'depth', 0.4, 0.0)
p['ui']['view'] = dict(x=690, y=-500, zoom=0.25)
a.save('zones-c-minor-slow.json')

# 2. A bare one to design a new sound on: three simple voices, echo and reverb.
b = Patch(dict(format='wirescape.native.patch', version=2, **{'SPDX-License-Identifier': 'GPL-3.0-only'}, name='Zones - blank',
    description='Three plain voices played by the zone designer (sequencer/README.md). Replace them with your own.',
    settings=dict(sample_rate=48000, max_block_frames=128, max_channels=16, feedback_block=32, seed=7, timing_mode='immediate'),
    modules=[], connections=[], outputs=[dict(module=142, port='out1', bus_channel=0), dict(module=142, port='out2', bus_channel=1)],
    ui=dict(positions={}, labels={}, view=dict(x=40, y=60, zoom=0.3))))
b.sequencer(0, 0)
b.voices(1700, 0)
b.add(130, 'ports.macro_oscillator', (1700, 2200), 'Root voice', model=0, coarse=-12, harmonics=0.2, timbre=0.3, morph=0.3, fm_amount=0, timbre_amount=0, morph_amount=0, decay=0.5, lpg_colour=0.5)
b.add(131, 'essentials.adsr', (1700, 2960), 'Root envelope', 2, attack=2.0, decay=1.0, sustain=0.9, release=5.0)
b.add(132, 'essentials.vcf', (2600, 2200), 'Root filter', 2, cutoff=180, resonance=0.1)
b.add(133, 'essentials.vca', (3300, 2200), 'Root level', 2, gain=0)
b.cable(101, 'row1', 130, 'pitch'); b.cable(101, 'row2', 131, 'gate'); b.cable(130, 'main', 132, 'audio'); b.cable(132, 'low24', 133, 'audio'); b.cable(131, 'envelope', 133, 'gain_cv')
b.add(134, 'essentials.lfo', (2600, 2960), 'Slow movement', 2, rate=0.07, depth=0, offset=0)
b.turn(134, 'control', 132, 'cutoff', 0.15); b.turn(134, 'control', 110, 'timbre', 0.3); b.turn(103, 'out8', 134, 'depth', 1.0)
b.add(139, 'essentials.saturator', (6100, 700), 'Grit', 1, drive=14, shape=0, tone=-0.2, output=-6, mix=0)
b.add(140, 'fx.delay', (6800, 700), 'Echo', 1, time=0.75, feedback=0.45, tone=-0.3, mode=1, mix=0)
b.add(141, 'fx.reverb', (7500, 700), 'Space', 1, size=0.8, decay=6, damping=0.5, predelay=0.03, width=1, motion=0.3, mix=0)
b.add(142, 'essentials.multi_output', (8900, 700), 'Out', 1)
b.add(143, 'essentials.limiter', (8200, 700), 'Limiter', 1, input_gain=0, ceiling=-1, release=120)
b.mixer(138, (5400, 1400), 'Root + voices', (133, 'audio'), (125, 'audio'))
for side, port in (('left', 'in1'), ('right', 'in2')):
    b.cable(138, 'audio', 139, side)
    for one, two in ((139, 140), (140, 141), (141, 143)): b.cable(one, side, two, side)
    b.cable(143, side, 142, port)
for knob, module, param, amount in ((1, 132, 'cutoff', 0.3), (2, 140, 'mix', 0.6), (3, 141, 'mix', 0.7), (4, 139, 'mix', 1.0), (5, 133, 'gain', 0.4)):
    b.turn(103, f'out{knob}', module, param, amount)
b.save('zones-blank.json')
