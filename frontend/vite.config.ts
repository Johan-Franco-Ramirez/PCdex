import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3000', timeout: 135000, proxyTimeout: 135000 },
      '/health': 'http://127.0.0.1:3000',
    },
  },
})
