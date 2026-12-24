/*
  Uso, desde la raíz del repositorio:
    /opt/node-tools/node_modules/.bin/playwright test -c pruebas/lotus-rose/playwright.config.mjs --trace off
*/
import { defineConfig } from '/opt/node-tools/node_modules/playwright/test.mjs';

const tamano = (name, width, height, testMatch) => ({ name, testMatch, use: { viewport: { width, height } } });

export default defineConfig({
  testDir: '.',
  outputDir: './capturas/resultados',
  timeout: 120000,
  workers: 2,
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
    tamano('360', 360, 740, /(tamanos|funciones|caballo|recorrido|tresd|tresd-funciones|clima-b-c|clima-d-e|extras|arboles)\.spec\.mjs/),
    tamano('768', 768, 1024, /(tamanos|caballo|recorrido|tresd)\.spec\.mjs/),
    tamano('1440', 1440, 900, /(tamanos|caballo|recorrido|tresd)\.spec\.mjs/),
  ],
});
