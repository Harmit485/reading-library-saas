import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke-test config. Points at the Vite dev server (which proxies /api to the
 * gateway on :8080), so a run exercises the real stack end to end: browser →
 * gateway → services → Mongo/Redis/Kafka.
 *
 * `webServer` starts Vite automatically unless one is already running
 * (reuseExistingServer). The backend (docker compose + the four services) must
 * be up separately — see DEPLOYMENT.md / the smoke test's skip guard.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
