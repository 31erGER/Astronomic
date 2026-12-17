import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'

/** Only in the build: the dev server needs inline scripts and a WebSocket. */
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: "default-src 'self'" }
    }
  ]
}

export default defineConfig({
  main: {},
  preload: {
    build: {
      // Sandboxed preload scripts have to be CommonJS.
      rolldownOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } }
    }
  },
  renderer: {
    plugins: [react(), contentSecurityPolicy],
    build: {
      minify: true,
      assetsInlineLimit: 0,
      rolldownOptions: {
        input: {
          editor: 'src/renderer/editor.html',
          launcher: 'src/renderer/launcher.html'
        }
      }
    }
  }
})
