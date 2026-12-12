import { defineConfig, devices } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

// With E2E_BASE_URL the tests run against a deployed site. Without it they start
// their own servers on separate ports, with a temporary database and a mock AI.
const remoteUrl = process.env.E2E_BASE_URL;

const run = Date.now();
const database = path.join(os.tmpdir(), `pos-e2e-${run}.sqlite`);
const mockLog = path.join(os.tmpdir(), `pos-e2e-${run}-ai.json`);
// Never written: the mock then answers normally
const mockControl = path.join(os.tmpdir(), `pos-e2e-${run}-mode.json`);

const localServers = [
  {
    command: 'php -S 127.0.0.1:8097 mock_ai_service.php',
    cwd: '../backend/tests/fixtures',
    url: 'http://127.0.0.1:8097/health',
    env: { MOCK_AI_CONTROL: mockControl, MOCK_AI_LOG: mockLog },
  },
  {
    command: 'php -S 127.0.0.1:8010 -t public',
    cwd: '../backend',
    url: 'http://127.0.0.1:8010/api/health',
    env: {
      DB_CONNECTION: 'sqlite',
      DB_SQLITE_PATH: database,
      AI_SERVICE_URL: 'http://127.0.0.1:8097',
      AI_INTERNAL_KEY: 'e2e-local-key',
    },
  },
  {
    command: 'npm run dev -- --host 127.0.0.1 --port 5180 --strictPort',
    cwd: '../frontend',
    url: 'http://127.0.0.1:5180',
    env: { VITE_API_BASE_URL: 'http://127.0.0.1:8010/api' },
  },
];

export default defineConfig({
  testDir: './tests',
  // The tests share one database
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 30_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: remoteUrl ?? 'http://127.0.0.1:5180',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    screenshot: 'on',
    trace: 'retain-on-failure',
  },
  webServer: remoteUrl
    ? undefined
    : localServers.map((server) => ({ ...server, reuseExistingServer: false })),
});
