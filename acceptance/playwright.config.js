const { defineConfig, devices } = require('@playwright/test');

// one seed for the whole run; every worker process inherits it. ACCEPTANCE_SEED=<n> plays a run's dice again
process.env.ACCEPTANCE_SEED = process.env.ACCEPTANCE_SEED || String(Math.floor(Math.random() * 1e9));

module.exports = defineConfig({
  testDir: 'specs',
  outputDir: 'results',
  fullyParallel: true,
  workers: 5,          // each test is two or three pages drawing at 60 a second: too many at once and frames starve
  retries: 0,          // a flake is a finding
  timeout: 60_000,
  expect: { timeout: 15_000 },
  metadata: { seed: process.env.ACCEPTANCE_SEED },
  reporter: 'list',
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  // the project is what the phones are; the TV is always Chromium, as real ones are
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
});
