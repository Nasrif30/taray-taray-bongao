import { defineConfig } from 'vite'
import { copyFileSync } from 'node:fs'

export default defineConfig({
  plugins: [
    {
      name: 'data-notices',
      buildStart() {
        for (const file of ['MAP_SOURCES.md', 'THIRD_PARTY_ASSETS.md', 'MAP_VALIDATION.md']) {
          copyFileSync(file, 'public/' + file)
        }
        copyFileSync('gis/build.py', 'public/build.py')
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
})
