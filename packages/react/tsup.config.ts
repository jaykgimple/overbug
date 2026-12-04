import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'es2021',
  external: ['react'],
  // Bundle @overbug/widget in; keep react as peer.
  noExternal: [/@overbug\//],
})
