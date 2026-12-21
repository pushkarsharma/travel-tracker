import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Everything is inlined so dist/index.html can be opened directly from disk.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
})
