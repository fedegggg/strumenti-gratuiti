// Prove nel browser: `npm run test:e2e` dalla cartella Progetti 24
const { defineConfig, devices } = require('@playwright/test');
const { existsSync } = require('node:fs');

// WebKit solo se è installato (npx playwright install webkit).
let conWebkit = false;
try { conWebkit = existsSync(require('playwright-core').webkit.executablePath()); } catch {}

module.exports = defineConfig({
  testDir: '.',
  testMatch: '*.spec.cjs',
  use: { baseURL: 'http://127.0.0.1:8771', acceptDownloads: true },
  webServer: { command: 'python3 -m http.server 8771 --bind 127.0.0.1', cwd: '../../..', url: 'http://127.0.0.1:8771/03-pdf-locale/', reuseExistingServer: true },
  projects: [
    { name: 'chromium-telefono', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'chromium-computer', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    ...(conWebkit ? [
      { name: 'webkit-telefono', use: { ...devices['Desktop Safari'], viewport: { width: 390, height: 844 } } },
      { name: 'webkit-computer', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } }
    ] : [])
  ]
});
