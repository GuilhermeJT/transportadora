const { defineConfig } = require("@playwright/test");
const { PORTA_FRONT, PORTA_BACK } = require("./e2e/apoio/portas");

// As telas chamam http://localhost:8080 (fixo no código). Dentro do navegador dos testes, esse endereço
// e o do front são desviados para as portas de teste. Assim o E2E nunca fala com o sistema real,
// mesmo que ele esteja aberto. O ambiente.js confere isso antes de começar.
module.exports = defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/apoio/ambiente.js",
  workers: 1,               // todos os testes usam o mesmo banco temporário
  timeout: 30000,
  forbidOnly: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:5500",
    locale: "pt-BR",
    timezoneId: "America/Campo_Grande",
    viewport: { width: 1400, height: 900 },
    screenshot: "only-on-failure",
    launchOptions: {
      args: [`--host-resolver-rules=MAP localhost:8080 127.0.0.1:${PORTA_BACK}, MAP localhost:5500 127.0.0.1:${PORTA_FRONT}`]
    }
  }
});
