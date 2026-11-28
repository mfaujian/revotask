import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end configuration (design §11.4, AC-NFR-TD-004.1). The suite runs against the
 * deployed application only: E2E_BASE_URL is required and may not be a local address.
 */
function deployedBaseUrl(): string {
  const value = process.env.E2E_BASE_URL;
  if (!value) {
    throw new Error("E2E_BASE_URL is required: set it to the deployed application URL.");
  }
  const host = new URL(value).hostname.replace(/^\[|\]$/g, "");
  if (/^(localhost|127(\.\d+){3}|0\.0\.0\.0|::1)$|\.localhost$/.test(host)) {
    throw new Error("E2E_BASE_URL must point to the deployed application, not to a local address.");
  }
  return value;
}

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  fullyParallel: false,
  reporter: [["html", { outputFolder: "../docs/evidence/playwright-report", open: "never" }], ["list"]],
  use: {
    baseURL: deployedBaseUrl(),
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
