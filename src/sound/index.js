// SPDX-License-Identifier: GPL-3.0-only
// Wirescape in the gallery: plays the patches in patches.js and lets other code move their knobs.
// How to use it: docs/SOUND.md. A patch with a score follows the visitor's zone; the score is in sequencer/zones.json.
import { gallery } from '../zones.js';
import processor from './processor.js?worker&url'; // bundled with the sequencer it imports
import * as settings from './patches.js';

const base = import.meta.env.BASE_URL + 'sound/';
const get = async (path) => {
  const response = await fetch(base + path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.arrayBuffer();
};
const names = Object.keys(settings.patches);

// Download while the room loads, so sound starts soon after the click.
const files = Promise.all([
  get('wirescape.wasm').then((bytes) => WebAssembly.compile(bytes)),
  ...names.map((name) => get('patches/' + settings.patches[name].file).then((bytes) => JSON.parse(new TextDecoder().decode(bytes))).catch((error) => error)), // one bad file doesn't stop the rest
]);
files.catch(() => {}); // reported by start()

const decks = new Map(); // patch name -> { node, gain, params, pause }
const warned = new Set();
let context, master;
let loaded = false;
let paused = false;
let level = settings.volume;
let current = names[0];

const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

/** Every knob of a patch by address ("4.cutoff"), and named Macro knobs by their name too. */
function listParams(patch, catalogue) {
  const params = new Map();
  for (const module of patch.modules) {
    const type = catalogue.modules.find((m) => m.id === module.module);
    const rows = module.module === 'essentials.macro' ? module.data?.labels?.rows ?? [] : [];
    type?.parameters.forEach((p, i) => {
      const macro = rows[i]?.name || '';
      const param = {
        id: `${module.id}.${p.id}`,
        macro,
        module: patch.ui?.labels?.[module.id] || type.name,
        name: macro || p.name,
        min: p.minimum, max: p.maximum, unit: p.unit, step: p.step,
        // Frequencies turn by ear (equal steps sound equal), even where Shop's knob is linear.
        log: p.minimum > 0 && (p.taper === 'log' || (p.unit === 'Hz' && p.maximum / p.minimum >= 100)),
        value: module.parameters?.[p.id] ?? p.default,
      };
      params.set(param.id, param);
      if (macro && !params.has(macro)) params.set(macro, param);
    });
  }
  return params;
}
const toTurn = ({ min, max, log }, value) => (log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min));
const toValue = ({ min, max, log }, turn) => (log ? min * (max / min) ** turn : min + (max - min) * turn);

/**
 * Groove is Wirescape's step sequencer. Shop saves steps past a track's length and leaves them out when it loads the
 * patch; the engine refuses them, so leave them out here too. Returns the Grooves' ids: they need Start pressed.
 */
function prepareGrooves(patch) {
  const grooves = patch.modules.filter((m) => m.module === 'sequencing.groove');
  for (const { config } of grooves) {
    for (const track of config?.tracks ?? []) {
      track.steps = track.steps?.slice(0, config.version === 1 ? 32 : track.length ?? 16);
    }
  }
  return grooves.map((m) => m.id);
}

async function makeDeck(name, module, patch) {
  if (patch instanceof Error) { console.error('sound:', patch); throw patch; }
  const start = prepareGrooves(patch);
  const { score, macros } = settings.patches[name];
  const music = score && { score, macros, zone: gallery.state.zone };
  const node = new AudioWorkletNode(context, 'wirescape-player', {
    numberOfInputs: 0, outputChannelCount: [2], processorOptions: { module },
  });
  const gain = new GainNode(context, { gain: 0 });
  node.connect(gain).connect(master);
  const catalogue = await new Promise((resolve, reject) => {
    node.onprocessorerror = () => reject(new Error(name + ': the audio engine stopped'));
    node.port.onmessage = ({ data }) => {
      if (data.loaded) resolve(JSON.parse(new TextDecoder().decode(data.catalogue)));
      else if (data.error) { const error = new Error(`${name}: ${data.error}`); reject(error); console.error(error); }
      else if (data.refused) console.warn(`sound: ${name} refused ${data.refused}`, data.reply);
    };
    node.port.postMessage({ load: new TextEncoder().encode(JSON.stringify({ type: 'loadGraph', patch })), start, music });
  });
  if (music) follow(node); // also for a zone entered while loading
  decks.set(name, { node, gain, params: listParams(patch, catalogue) });
}

/** Keep a patch's score in the visitor's zone. It moves there even while paused, and is heard from there on resume. */
function follow(node) {
  const go = () => node.port.postMessage({ go: gallery.state.zone });
  gallery.addEventListener('zone', go);
  go();
}

/** Fade one patch in and the others out, or all of them out when there is no name. A silent patch stops processing. */
function fadeTo(name, seconds) {
  for (const [other, deck] of decks) {
    const on = other === name;
    clearTimeout(deck.pause);
    if (on) deck.node.port.postMessage({ run: true });
    else deck.pause = setTimeout(() => deck.node.port.postMessage({ run: false }), seconds * 1000 + 200);
    deck.gain.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, Math.max(seconds, 0.02) / 6);
  }
}

async function start() {
  // Must happen inside the click. 48 kHz is the only rate every module supports.
  try { context = new AudioContext({ sampleRate: 48000 }); } catch { context = new AudioContext(); }
  if (!context.audioWorklet) throw new Error('sound needs https or localhost');
  const resumed = context.resume();
  // Phones pause sound for calls and app switches.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) context.resume(); });
  master = new GainNode(context, { gain: level });
  master.connect(context.destination);
  const [[module, ...patches]] = await Promise.all([files, context.audioWorklet.addModule(processor), resumed]);
  // Loading runs on the audio thread and can take a moment, so it all happens before anything plays.
  const results = await Promise.allSettled(names.map((name, i) => makeDeck(name, module, patches[i])));
  if (!decks.size) throw results[0].reason;
  if (!decks.has(current)) current = decks.keys().next().value;
  loaded = true;
  if (!paused) fadeTo(current, settings.fade);
}

function find(id, patch = current) {
  const param = decks.get(patch)?.params.get(id);
  const key = `${patch}: ${id}`;
  if (loaded && !param && !warned.has(key)) { warned.add(key); console.warn(`sound: no knob "${id}" in ${patch}`); }
  return param;
}
function move(param, turn, value, { glide = settings.glide, patch = current } = {}) {
  if (value === param.value) return true;
  decks.get(patch).node.port.postMessage({
    set: {
      key: param.id, module: Number(param.id.split('.')[0]), param: param.id.slice(param.id.indexOf('.') + 1),
      min: param.min, max: param.max, log: param.log,
      from: toTurn(param, param.value), to: turn, value, glide: param.step ? 0 : glide,
    },
  });
  param.value = value;
  return true;
}

export const sound = {
  /** Resolves when the patches are loaded and playing; rejects if sound can't start. */
  ready: new Promise((resolve, reject) => {
    gallery.addEventListener('enter', () => start().then(resolve, reject), { once: true });
  }),
  patches: names,
  /** The patch playing now. */
  get patch() { return current; },
  /** Crossfade to another patch. It continues from where it was last paused. */
  play(name, seconds = settings.fade) {
    if (!names.includes(name) || (loaded && !decks.has(name))) { console.warn(`sound: no patch "${name}"`); return; }
    if (name === current) return;
    current = name;
    if (loaded && !paused) fadeTo(name, seconds);
  },
  /** The knobs of a patch: [{ id, macro, module, name, min, max, unit, step, log, value }]. Empty until ready. */
  params(patch = current) { return [...new Set(decks.get(patch)?.params.values())].map((p) => ({ ...p })); },
  /** A knob's last set value (modulation inside the patch comes on top of it). */
  get(id, patch) { return find(id, patch)?.value; },
  /** Set a knob to a value in its own unit. options: { glide: seconds, patch: name }. False if it can't be set now. */
  set(id, value, options) {
    const param = find(id, options?.patch);
    if (!param || !Number.isFinite(value)) return false;
    const { min, max, step } = param;
    if (step) value = min + Math.round((value - min) / step) * step;
    value = clamp(value, min, max);
    return move(param, toTurn(param, value), value, options);
  },
  /** Turn a knob to a position, 0 (fully left) to 1 (fully right). Same options. */
  turn(id, position, options) {
    const param = find(id, options?.patch);
    return !!param && Number.isFinite(position) && sound.set(id, toValue(param, clamp(position, 0, 1)), options);
  },
  /** Fade out, then stop the engine so something else can have the processor. Works at any time, even before ready. */
  pause(seconds = settings.fade) {
    paused = true;
    if (loaded) fadeTo(null, seconds);
  },
  /** Undo pause(): continue from where the music stopped and fade back in. */
  resume(seconds = settings.fade) {
    paused = false;
    if (loaded) fadeTo(current, seconds);
  },
  /** Overall volume, 0 to 1. */
  volume(to, seconds = 0.1) {
    level = clamp(to, 0, 1);
    master?.gain.setTargetAtTime(level, context.currentTime, seconds / 3);
  },
};
sound.ready.catch((error) => console.error('sound could not start:', error));
window.sound = sound; // handy in the browser console, like window.gallery
