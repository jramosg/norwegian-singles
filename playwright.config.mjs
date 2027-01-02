import { defineConfig } from '@playwright/test';

const port = 4370;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  use: { baseURL },
  webServer: {
    command: `pnpm dev --ignore-lock --host 127.0.0.1 --port ${port}`,
    url: baseURL,
    timeout: 60_000,
  },
});
