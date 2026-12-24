const { defineConfig, devices } = require("@playwright/test");

const PORT = 8123;

module.exports = defineConfig({
  testDir: "tests",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: `python -m http.server ${PORT} --bind 127.0.0.1`,
    port: PORT,
    stderr: "ignore",
  },
  projects: [
    // Uses the Edge browser that comes with Windows.
    { name: "desktop", use: { ...devices["Desktop Edge"], channel: "msedge" } },
    // WebKit is the engine behind Safari. It is close to an iPhone, not identical.
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
});
