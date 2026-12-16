import { defineConfig } from 'vite';

// Relative paths, so the build works at a domain root and under /wirescape-gallery/ on GitHub Pages.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1200 },
  optimizeDeps: { exclude: ['three-mesh-bvh'] },
});
