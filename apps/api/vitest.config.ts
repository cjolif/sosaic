import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // esbuild does not emit decorator metadata, which Nest dependency injection relies on.
  plugins: [swc.vite()],
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    coverage: {
      include: ['src/**'],
      exclude: ['src/main.ts'],
      thresholds: { lines: 80 },
    },
  },
});
