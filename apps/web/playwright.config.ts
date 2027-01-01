import { defineConfig, devices } from '@playwright/test';

const PORT = 4183;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'test',
  testMatch: '**/*.e2e-spec.ts',
  outputDir: 'node_modules/.tmp/playwright',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm preview --port ${PORT} --strictPort`,
    url: baseURL,
  },
});
