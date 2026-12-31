import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:3147';
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  use: { baseURL: origin, viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run start -- -H 127.0.0.1 -p 3147',
    url: origin + '/api/health',
    env: {
      CLERK_SECRET_KEY: '', NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: '',
      DATABASE_URL: '', GEMINI_API_KEY: '',
    },
    timeout: 60_000,
  },
});
