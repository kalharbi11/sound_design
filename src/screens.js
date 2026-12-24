// The light the screens in the far left corner throw on everything around them. Every material includes this (src/shader.js),
// so keep it short: it runs for every pixel.
export const screenUniforms = {};

export const screenLight = /* glsl */`
  // Coloured light reaching a surface at p from the screens. soft: see facing()
  vec3 screenLightAt(vec3 p, vec3 n, float soft) { return vec3(0.0); }
  // Their reflections in a surface; bounce is the mirrored view direction
  vec3 screenGloss(vec3 p, vec3 bounce, float blur) { return vec3(0.0); }
  // Their light hanging in the haze along the view ray, for len metres
  vec3 screenHaze(vec3 ray, float len, float jitter) { return vec3(0.0); }
`;
