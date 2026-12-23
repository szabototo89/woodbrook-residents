import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/content-editor',
  use: {
    browserName: 'chromium',
    deviceScaleFactor: 2,
    trace: 'retain-on-failure',
  },
});
