import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const api = { target: 'https://api.melofin.tech', changeOrigin: true }

// A API só libera CORS para https://melofin.tech; em desenvolvimento usamos proxy.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': api, '/healthz': api } },
})
