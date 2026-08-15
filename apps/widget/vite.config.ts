import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Real embed.js — built as a single-file IIFE (no ESM/import machinery a
// third-party host page would need to understand), fixed filename (the
// backend's already-shipped embed_code snippet hardcodes `.../embed.js`, not
// a content-hashed name). `lib.name` is required by Rollup for iife/umd
// output but is otherwise unused — this script never gets `import`ed
// anywhere, it just self-executes (see src/embed.ts).
export default defineConfig({
  plugins: [react()],
  // React itself branches on `process.env.NODE_ENV` (dev-mode warnings) —
  // Vite's automatic replacement of that expression doesn't reliably reach
  // every dependency in library mode the way it does for a normal app build,
  // so this needs to be explicit here (a real "process is not defined"
  // ReferenceError at runtime otherwise, since there's no Node `process`
  // global in a browser).
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    lib: {
      entry: resolve(__dirname, 'src/embed.ts'),
      name: 'InnosWidgetEmbed',
      formats: ['iife'],
      fileName: () => 'embed.js',
    },
    rollupOptions: {
      output: {
        entryFileNames: 'embed.js',
      },
    },
  },
})
