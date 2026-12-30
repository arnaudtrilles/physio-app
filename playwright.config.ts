import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    actionTimeout: 8_000,
  },
  webServer: [
    {
      command: 'npm run dev:test',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // Version de production avec comptes activés (Supabase factice) : le mode
      // hors ligne et la connexion n'existent pas sur le serveur de développement.
      command: 'npx vite build --outDir node_modules/.tmp/e2e-dist --emptyOutDir && npx vite preview --outDir node_modules/.tmp/e2e-dist --port 4174 --strictPort',
      url: 'http://localhost:4174',
      env: { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: 'factice' },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
  projects: [
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
})
