import { Vector3, Vector4 } from 'three';
import { CORNER } from './plan.js';

// The light the screens in the far left corner throw on everything around them. Every material includes this (src/shader.js),
// so it is short: it runs for every pixel. The thirty screens are taken together as four lights, whose places and colours
// src/corner-tubes.js works out from what the screens show.

// ---- Numbers to tune ----------------------------------------------------------------------------------------------
const LIGHT = 13;    // light reaching floor, walls, cables and plants
const GLOSS = 22;    // their reflection, mostly on the floor
const HAZE = 2.6;    // light hanging in the haze in front of them, close by
const FAR = 3;       // times as much from across the hall, where eyes have got used to the dark
const REACH = 17;    // metres from the corner where it has faded to nothing, so the rest of the hall can skip it
// -------------------------------------------------------------------------------------------------------------------

const f = (n) => Number(n).toFixed(4);
export const LIGHTS = 4;
export const screenUniforms = {
  uScreenAt: { value: Array.from({ length: LIGHTS }, () => new Vector4(CORNER.x + 1, 1, CORNER.z + 1, 0.3)) }, // w: how big it is, squared
  uScreenAim: { value: Array.from({ length: LIGHTS }, () => new Vector3(0.7, 0, 0.7)) },
  uScreenGlow: { value: Array.from({ length: LIGHTS }, () => new Vector3()) }, // colour times strength
  uScreenAir: { value: 1 }, // see FAR
};

/** How much stronger the screens glow in the haze for someone this many metres from the corner */
export const farGlow = (distance) => { const t = Math.min(1, Math.max(0, (distance - 7) / 15)); return 1 + (FAR - 1) * t * t * (3 - 2 * t); };

export const screenLight = /* glsl */`
  uniform vec4 uScreenAt[${LIGHTS}];
  uniform vec3 uScreenAim[${LIGHTS}];
  uniform vec3 uScreenGlow[${LIGHTS}];
  uniform float uScreenAir;
  const vec3 PILE = vec3(${f(CORNER.x + 1.6)}, 1.5, ${f(CORNER.z + 1.6)});

  // Coloured light reaching a surface at p from the screens. soft: see facing()
  vec3 screenLightAt(vec3 p, vec3 n, float soft) {
    vec3 sum = vec3(0.0);
    #ifndef OWN_SCREENS // the pile itself has its light worked out screen by screen (src/corner-light.js)
      vec3 away = p - PILE;
      float far = dot(away, away) / ${f(REACH * REACH)};
      if (far > 1.0) return sum;
      for (int i = 0; i < ${LIGHTS}; i++) {
        vec3 L = uScreenAt[i].xyz - p;
        float r2 = dot(L, L) + uScreenAt[i].w, r = sqrt(r2);
        float ahead = max(0.22 - 0.78 * dot(L, uScreenAim[i]) / r, 0.03); // most of a screen's light goes straight out of it
        sum += uScreenGlow[i] * (ahead * facing(dot(L, n) + 0.12 * r, r, soft) / (r2 * r) * exp(-SIGMA * r));
      }
      sum *= ${f(LIGHT)} * (1.0 - far) * (1.0 - far);
    #endif
    return sum;
  }
  // Their reflections in a surface; bounce is the mirrored view direction
  vec3 screenGloss(vec3 p, vec3 bounce, float blur) {
    vec3 sum = vec3(0.0), away = p - PILE;
    float far = dot(away, away) / ${f(REACH * REACH)};
    if (far > 1.0) return sum;
    for (int i = 0; i < ${LIGHTS}; i++) {
      vec3 L = uScreenAt[i].xyz - p;
      float r2 = dot(L, L), along = max(dot(L, bounce), 0.0), r = sqrt(r2);
      float ahead = max(0.1 - 0.9 * dot(L, uScreenAim[i]) / r, 0.0);
      float wide = blur * (0.6 + 0.12 * r2) + uScreenAt[i].w * 0.6, miss = (r2 - along * along) / wide;
      sum += uScreenGlow[i] * (ahead * exp(-SIGMA * r) / ((1.0 + miss) * (1.0 + miss) * (0.4 + wide)));
    }
    return sum * ${f(GLOSS)} * (1.0 - far);
  }
  // Their light hanging in the haze along the view ray, for len metres
  vec3 screenHaze(vec3 ray, float len, float jitter) {
    vec3 sum = vec3(0.0), v = cameraPosition - PILE;
    float t = clamp(-dot(v, ray), 0.0, len);
    v += ray * t;
    float far = dot(v, v) / 100.0; // passes the corner by more than ten metres: nothing to see
    if (far > 1.0) return sum;
    for (int i = 0; i < ${LIGHTS}; i++) {
      v = cameraPosition - uScreenAt[i].xyz;
      float B = dot(ray, v), h2 = max(dot(v, v) - B * B, 0.0) + uScreenAt[i].w, h = sqrt(h2), near = clamp(-B, 0.0, len);
      vec3 at = v + ray * near;
      float ahead = 0.35 + 0.65 * dot(at, uScreenAim[i]) / sqrt(dot(at, at) + uScreenAt[i].w);
      sum += uScreenGlow[i] * (max(ahead, 0.05) * (atan((len + B) / h) - atan(B / h)) / h * exp(-SIGMA * (near + h)));
    }
    return sum * uScreenAir * ${f(HAZE)} * (1.0 - far) * (1.0 - far);
  }
`;
