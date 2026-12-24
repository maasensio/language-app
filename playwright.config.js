const { defineConfig, devices } = require("@playwright/test");

// Another port allows running each browser in its own terminal: PORT=8124 npx playwright test --project=iphone
const PORT = Number(process.env.PORT ?? 8123);

module.exports = defineConfig({
  testDir: "tests",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    serviceWorkers: "block", // Only the offline tests need them.
  },
  webServer: {
    command: `node tests/server.js ${PORT}`,
    port: PORT,
  },
  projects: [
    // Playwright's own Chromium, not the installed Edge: each hidden Edge causes a failed Windows sign-in,
    // and several in a row lock the account (github.com/MicrosoftEdge/WebView2Feedback/issues/5794).
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // WebKit is the engine behind Safari. It is close to an iPhone, not identical.
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
});
