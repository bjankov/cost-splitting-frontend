import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Sigurnosna zaglavlja (ZAP: CSP, anti-clickjacking, X-Content-Type-Options).
// CSP vrijedi samo za "vite preview" (produkcijski build): dev server ubacuje inline skriptu
// za Hot Reload koju bi stroga politika blokirala.
const basicHeaders = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
}
const previewHeaders = {
  ...basicHeaders,
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
}

// Requests to /api are forwarded to the Spring Boot backend, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    headers: basicHeaders,
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  preview: {
    headers: previewHeaders,
  },
  // Konfiguracija testova (projektni zadatak: unit + integration testovi, pokrivenost >= 80 %).
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    clearMocks: true,
    // "default" za konzolu, "junit" je strojno čitljiv izvještaj koji CI objavljuje kao artefakt.
    reporters: ['default', 'junit'],
    outputFile: { junit: './reports/junit.xml' },
    coverage: {
      provider: 'v8',
      // html = izvještaj za obranu (coverage/index.html), lcov i json-summary za alate i CI sažetak.
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx samo pokreće React u pravom DOM-u; types.ts sadrži samo tipove (nema izvršnog koda).
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/types.ts', 'src/vite-env.d.ts'],
      // Ako pokrivenost padne ispod 80 %, "npm run test:coverage" (pa i CI) završava s greškom.
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})