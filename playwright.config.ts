import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 75000,
  expect: { timeout: 30000 },
  workers: 1,
  use: {
    baseURL: process.env.LAB_URL || "http://127.0.0.1:4192/",
    viewport: { width: 1360, height: 960 },
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  webServer: process.env.LAB_URL
    ? undefined
    : {
        command: "npm run preview -- --host 127.0.0.1 --port 4192 --strictPort",
        url: "http://127.0.0.1:4192",
        reuseExistingServer: !process.env.CI,
      },
});
