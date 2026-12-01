import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Requests to /api are forwarded to the Spring Boot backend, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
