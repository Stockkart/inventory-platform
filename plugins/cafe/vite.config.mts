/// <reference types='vitest' />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  cacheDir: '../../node_modules/.vite/plugins/cafe',
  // The package builds through tsc (jsx: react-jsx in tsconfig.lib.json); vitest transforms
  // its own files with esbuild, which defaults to the classic runtime and would need React
  // in scope of every component spec.
  esbuild: { jsx: 'automatic' },
  // IngredientSearchCard imports the schema package, which is not linked into this package's
  // node_modules; resolve it from source so specs that render the card can load.
  resolve: {
    alias: {
      '@inventory-platform/schema': fileURLToPath(
        new URL('../../platform/schema/src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    name: '@inventory-platform/plugin-cafe',
    watch: false,
    globals: false,
    // Component specs opt into jsdom with a `@vitest-environment jsdom` docblock; the pure
    // logic modules that make up most of this package do not need a DOM.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    reporters: ['default'],
  },
});
