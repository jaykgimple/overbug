import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs', 'iife'],
  globalName: 'Overbug',
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'es2021',
  minify: false,
  // Bundle the sibling @overbug packages into one artifact; nothing external at runtime.
  noExternal: [/@overbug\//],
})
