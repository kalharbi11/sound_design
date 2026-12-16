// SPDX-License-Identifier: GPL-3.0-only
// Runs one Wirescape engine (wirescape.wasm) with one patch, on the browser's audio thread.
// src/sound/index.js makes one of these per patch and talks to it through the port:
//   { load: bytes, start: ids }   the loadGraph command, as UTF-8, and the Groove modules to start
//                                 -> { loaded: true, catalogue } or { error }
//   { run: boolean }  a paused patch costs nothing and continues where it stopped
//   { set: {...} }    move a knob; gliding happens here so it stays smooth between messages
/* global sampleRate, currentTime, registerProcessor, AudioWorkletProcessor */
const STEP = 2; // blocks between glide steps: 256 frames, just longer than the engine's own 5 ms smoothing

class WirescapePlayer extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.running = false;
    this.block = 0;
    this.moving = new Map(); // knobs on their way: key -> { at, to, ... } in knob travel, 0 to 1
    this.knobs = new Map(); // every knob set so far, by key
    this.port.onmessage = ({ data }) => {
      try {
        if (data.load) this.load(processorOptions.module, data.load, data.start);
        else if (data.set) this.aim(data.set);
        else this.running = data.run;
      } catch (error) { this.fail(error); }
    };
  }
  fail(error) {
    this.engine = null;
    this.port.postMessage({ error: String(error?.message ?? error) });
  }
  load(module, command, start = []) {
    const view = () => new DataView(this.engine.memory.buffer);
    const none = (count, size) => { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return 0; };
    // The few system calls the engine imports. None reach files or devices.
    const system = {
      clock_time_get: (_id, _precision, at) => { view().setBigUint64(at, BigInt(Math.round(currentTime * 1e9)), true); return 0; },
      random_get: (at, length) => {
        const bytes = new Uint8Array(this.engine.memory.buffer, at, length);
        for (let i = 0; i < length; i++) bytes[i] = Math.random() * 256;
        return 0;
      },
      fd_write: (_file, list, count, written) => {
        let total = 0;
        for (let i = 0; i < count; i++) total += view().getUint32(list + i * 8 + 4, true);
        view().setUint32(written, total, true);
        return 0;
      },
      environ_sizes_get: none,
      args_sizes_get: none,
      proc_exit: (code) => { throw new Error('engine exit ' + code); },
    };
    const imports = {};
    for (const { module: from, name, kind } of WebAssembly.Module.imports(module)) {
      if (kind === 'function') (imports[from] ??= {})[name] = system[name] ?? (() => 0);
    }
    this.engine = new WebAssembly.Instance(module, imports).exports;
    this.engine._initialize?.();
    if (!this.engine.wsw_init(sampleRate)) throw new Error('the engine refused the sample rate ' + sampleRate);
    const reply = this.command(command);
    if (!reply.includes('"ok":true')) throw new Error(reply);
    // A Groove always loads stopped. Its Start button works on the press, so the engine must see it up (one block) first.
    if (start.length) this.engine.wsw_render(128);
    for (const id of start) this.set(id, 'run', 1);
    this.port.postMessage({ loaded: true, catalogue: this.bytes(this.engine.wsw_catalogue()) });
  }
  bytes(at) {
    const heap = new Uint8Array(this.engine.memory.buffer);
    return heap.slice(at, heap.indexOf(0, at));
  }
  command(bytes) {
    const at = this.engine.wsw_alloc(bytes.length + 1);
    if (!at) throw new Error('out of memory');
    const heap = new Uint8Array(this.engine.memory.buffer);
    heap.set(bytes, at);
    heap[at + bytes.length] = 0;
    const reply = this.bytes(this.engine.wsw_command(at));
    this.engine.wsw_free(at);
    let text = '';
    for (const byte of reply) text += String.fromCharCode(byte);
    return text;
  }
  set(moduleId, paramId, value) {
    const text = JSON.stringify({ type: 'setParam', moduleId, paramId, value });
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return this.command(bytes);
  }
  aim({ key, ...next }) {
    const knob = { at: next.from, ...this.knobs.get(key), ...next };
    if (!this.running || !next.glide) knob.at = knob.to;
    this.knobs.set(key, knob);
    this.moving.set(key, knob);
  }
  glide() {
    for (const [key, knob] of this.moving) {
      // Three time constants in `glide` seconds: 95% of the way there by then.
      if (knob.at !== knob.to) knob.at += (knob.to - knob.at) * (1 - Math.exp(-3 * STEP * 128 / sampleRate / knob.glide));
      if (Math.abs(knob.to - knob.at) < 1e-4) knob.at = knob.to;
      const arrived = knob.at === knob.to;
      const { min, max, log } = knob;
      const value = arrived ? knob.value : log ? min * (max / min) ** knob.at : min + (max - min) * knob.at;
      const reply = this.set(knob.module, knob.param, value);
      const busy = reply.includes('"busy"'); // the engine's queue is full: try again next step
      if (!busy && !reply.includes('"ok":true')) this.port.postMessage({ refused: key, reply });
      if (arrived && !busy) this.moving.delete(key);
    }
  }
  process(_inputs, [[left, right]]) {
    if (!this.engine || !this.running) return true;
    try {
      if (this.block++ % STEP === 0 && this.moving.size) this.glide();
      const at = this.engine.wsw_render(left.length);
      if (at) {
        left.set(new Float32Array(this.engine.memory.buffer, at, left.length));
        right?.set(new Float32Array(this.engine.memory.buffer, this.engine.wsw_right(), left.length));
      }
    } catch (error) { this.fail(error); }
    return true;
  }
}
registerProcessor('wirescape-player', WirescapePlayer);
