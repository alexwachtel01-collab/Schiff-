import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 20 * 60_000,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174', trace: 'off' },
  webServer: { command: 'npm run build && npx vite preview --port 4174 --strictPort --bypass-lock', port: 4174, reuseExistingServer: false, timeout: 120_000 },
  projects: [
    { name: 'pc', use: { viewport: { width: 960, height: 540 } } },
    { name: 'handy', use: { ...devices['iPhone 13 landscape'], defaultBrowserType: 'chromium', browserName: 'chromium' } },
  ],
});
