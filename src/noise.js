import { Data3DTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping } from 'three';
import { randomizer } from './plan.js';

// The noise pictures the space's materials share, made when the page loads.

// Seamlessly repeating smooth noise, 0..1, with the given number of cells across the tile.
function tileNoise(size, cells, random) {
  const grid = Float32Array.from({ length: cells * cells }, random);
  const out = new Float32Array(size * size);
  const ease = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * cells, y0 = Math.floor(gy), ty = ease(gy - y0), r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cells, x0 = Math.floor(gx), tx = ease(gx - x0), x1 = (x0 + 1) % cells;
      const top = grid[r0 + x0] * (1 - tx) + grid[r0 + x1] * tx;
      const low = grid[r1 + x0] * (1 - tx) + grid[r1 + x1] * tx;
      out[y * size + x] = top * (1 - ty) + low * ty;
    }
  }
  return out;
}

// r: fine concrete grain, g: soft clouds, b: blotches
export function grainTexture(renderer) {
  const size = 512, random = randomizer(11);
  const mixes = [[[16, 0.2], [40, 0.2], [100, 0.2], [230, 0.25], [512, 0.15]], [[3, 0.4], [7, 0.3], [17, 0.18], [43, 0.12]], [[6, 0.4], [14, 0.3], [37, 0.3]]];
  const data = new Uint8Array(size * size * 4).fill(255);
  mixes.forEach((octaves, channel) => {
    const sum = new Float32Array(size * size);
    for (const [cells, weight] of octaves) tileNoise(size, cells, random).forEach((v, i) => { sum[i] += v * weight; });
    sum.forEach((v, i) => { data[i * 4 + channel] = Math.max(0, Math.min(1, 0.5 + (v - 0.5) * 1.9)) * 255; });
  });
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

export function driftTexture() {
  const size = 32, random = randomizer(5), data = new Uint8Array(size ** 3);
  const ease = (t) => t * t * (3 - 2 * t);
  const octaves = [[4, 0.6], [8, 0.4]].map(([cells, weight]) => ({ cells, weight, grid: Float32Array.from({ length: cells ** 3 }, random) }));
  for (let i = 0; i < data.length; i++) {
    const at = [i % size, Math.floor(i / size) % size, Math.floor(i / size / size)];
    let sum = 0;
    for (const { cells, weight, grid } of octaves) {
      for (let corner = 0; corner < 8; corner++) {
        let share = weight, index = 0, stride = 1;
        for (let axis = 0; axis < 3; axis++) {
          const g = (at[axis] / size) * cells, g0 = Math.floor(g), t = ease(g - g0), hi = (corner >> axis) & 1;
          share *= hi ? t : 1 - t;
          index += ((g0 + hi) % cells) * stride;
          stride *= cells;
        }
        sum += grid[index] * share;
      }
    }
    data[i] = Math.max(0, Math.min(1, 0.5 + (sum - 0.5) * 1.6)) * 255;
  }
  const texture = new Data3DTexture(data, size, size, size);
  texture.format = RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}
