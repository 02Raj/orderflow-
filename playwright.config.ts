import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const chromeExe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edgeExe = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const useSystemChrome = existsSync(chromeExe);
const useSystemEdge = !useSystemChrome && existsSync(edgeExe);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:43124',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(useSystemChrome
          ? { channel: 'chrome' }
          : useSystemEdge
            ? { channel: 'msedge' }
            : {}),
      },
    },
  ],
  webServer: [{
    // Fake RapidAPI + LLM for the admin outreach flow (e2e/admin-outreach.spec.ts).
    command: 'node e2e/mock-providers.mjs 43125',
    url: 'http://127.0.0.1:43125/health',
    reuseExistingServer: false,
    timeout: 30_000,
  }, {
    command: 'node node_modules/next/dist/bin/next dev --webpack -p 43124 -H 127.0.0.1',
    url: 'http://127.0.0.1:43124/api/health',
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      NEXT_DIST_DIR: '.next-e2e',
      DATABASE_URL: '',
      PGLITE_PATH: `.data/e2e-pglite-${Date.now()}`,
      JWT_SECRET: 'e2e-test-jwt-secret-change-me-32-chars',
      TRIAL_DAYS: '45',
      APP_PUBLIC_URL: 'http://127.0.0.1:43124',
      NEXT_PUBLIC_PAYMENTS_ENABLED: 'false',
      PLATFORM_ADMIN_EMAIL: 'admin@e2e.test',
      PLATFORM_ADMIN_PASSWORD: 'e2e-admin-password-123',
      PLATFORM_ADMIN_SESSION_SECRET: 'e2e-platform-admin-session-secret-0123456789',
      RAPIDAPI_KEY: 'e2e-rapidapi-key',
      RAPIDAPI_LOCAL_BUSINESS_HOST: 'http://127.0.0.1:43125',
      RAPIDROUTER_API_KEY: 'e2e-llm-key',
      RAPIDROUTER_MODEL: 'e2e/mock-model',
      RAPIDROUTER_BASE_URL: 'http://127.0.0.1:43125/v1',
    },
  }],
});
