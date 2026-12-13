// Passa por todas as telas do sistema: abre, carrega o menu e não dá erro.
// Tela nova em pages/ entra aqui sozinha.
const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("./apoio/teste");

const PAGINAS = path.join(__dirname, "../../transportadora-front/pages");
const telas = ["/index.html", ...fs.readdirSync(PAGINAS, { recursive: true })
  .filter(f => f.endsWith(".html") && f !== "menu.html").map(f => "/pages/" + f.split(path.sep).join("/")).sort()];

for (const tela of telas) {
  test(`abre ${tela}`, async ({ page, dados, avisos }) => {
    const quebrados = [];
    page.on("response", r => { if (r.status() >= 400 && r.url().startsWith("http://localhost") && !r.url().endsWith("/favicon.ico")) quebrados.push(`${r.status()} ${r.url()}`); });
    await page.goto(tela);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("#menu-container [data-menu-match]").first()).toBeAttached();
    expect(quebrados).toEqual([]);
    expect(avisos).toEqual([]);
  });
}

test("todos os links do menu levam a telas que existem", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#menu-container a").first()).toBeAttached();
  const links = await page.locator("#menu-container a[href]").evaluateAll(as => as.map(a => a.href).filter(h => h.startsWith(location.origin) && !h.endsWith("#")));
  expect(links.length).toBeGreaterThan(5);
  const quebrados = await page.evaluate(async urls => {
    const ruins = [];
    for (const u of urls) if (!(await fetch(u)).ok) ruins.push(u);
    return ruins;
  }, links);
  expect(quebrados).toEqual([]);
});
