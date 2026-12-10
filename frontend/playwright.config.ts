import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  use: {
    baseURL: "http://localhost:3000",
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    locale: "de-DE",
  },
  webServer: [
    {
      command: "uv run uvicorn vergabeguard.api:app --port 8000",
      cwd: "../backend",
      url: "http://localhost:8000/api/health",
      reuseExistingServer: true,
    },
    {
      command: "corepack pnpm dev",
      url: "http://localhost:3000",
      reuseExistingServer: true,
    },
  ],
});
