import {defineConfig, configDefaults} from 'vitest/config';

// Fix 16: Separate Vitest from Node built-in `node:test` scripts (`scripts/*.test.mjs`).
export default defineConfig({
  test: {
    exclude: [
      ...configDefaults.exclude,
      '**/load-templates/**',
      '**/.test-work/**',
      '**/videos/**',
      'scripts/*.test.mjs',
    ],
  },
});
