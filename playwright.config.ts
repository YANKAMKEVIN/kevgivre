import { defineConfig, devices } from '@playwright/test';

const exe = process.env.PW_CHROMIUM_PATH;
const launchOptions = exe ? { executablePath: exe } : {};
// Port du serveur de prévisualisation (E2E_PORT pour éviter un conflit sur une machine partagée).
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${port}`, launchOptions },
  // Machine partagée : ne jamais réutiliser un serveur déjà lancé (ce pourrait être un autre jeu).
  webServer: { command: `npx vite preview --port ${port} --strictPort`, port, reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions } },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions } },
  ],
});
