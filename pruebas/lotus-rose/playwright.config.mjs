/*
  Uso, desde la raíz del repositorio:
    /opt/node-tools/node_modules/.bin/playwright test -c pruebas/lotus-rose/playwright.config.mjs --trace off
*/
import { defineConfig } from '/opt/node-tools/node_modules/playwright/test.mjs';

export default defineConfig({
  testDir: '.',
  outputDir: './capturas/resultados',
  timeout: 45000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    deviceScaleFactor: 1,
    trace: 'off',
    launchOptions: {
      executablePath: '/opt/pw-browsers/chromium',
      /*
        Sin red: page.route simula los terceros, pero Chromium abre conexiones por adelantado (y
        hace sus propias llamadas) sin pasar por ahí. Solo se resuelve el servidor local.
      */
      args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    },
  },
  webServer: {
    command: 'node servidor.mjs',
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'esencial', testIgnore: /fluidez/, use: { viewport: { width: 390, height: 844 } } },
    /* La fluidez se mide sola, al final, con la máquina libre. */
    { name: 'fluidez', testMatch: /fluidez/, dependencies: ['esencial'], use: { viewport: { width: 390, height: 844 } } },
  ],
});
