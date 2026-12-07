import { defineConfig, devices } from '@playwright/test'

// E2E hanya alur kritis: login, mulai ambil, catat, bayar, skip, offline lalu sinkron.
// Jalur dasar mengarah ke dev server lokal; perluas saat bertahap menuju staging.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: process.env.CI !== undefined,
  retries: process.env.CI !== undefined ? 2 : 0,
  reporter: process.env.CI !== undefined ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    viewport: { width: 360, height: 780 }, // mobile-first: viewport kecil dulu
  },
  projects: [{ name: 'chromium', use: { ...devices['Pixel 8'] } }],
  webServer: [
    {
      command:
        'cd ../backend && npx prisma migrate deploy && npx ts-node prisma/seed.ts && npm run start:dev',
      url: 'http://localhost:3000',
      reuseExistingServer: false,
      env: {
        DATABASE_URL:
          'postgresql://postgres:postgres@localhost:5435/bersihku_test_db?schema=public',
        NODE_ENV: 'test',
        PORT: '3000',
        STORAGE_DIR: './uploads-test',
        CORS_ORIGIN: 'http://localhost:5173',
        JWT_SECRET: 'test-secret-key',
        CSRF_SECRET: 'test-csrf-secret',
      },
    },
    {
      command: 'npm run dev -- --mode test',
      url: 'http://localhost:5173',
      reuseExistingServer: false,
      env: { VITE_API_URL: 'http://localhost:3000' },
    },
  ],
})
