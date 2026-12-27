import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Sends API calls to the backend while developing. Change the port here if
    // you change PORT in Backend/.env.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
