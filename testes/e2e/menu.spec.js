const { test, expect, telaPronta } = require("./apoio/teste");

const LISTA = "/pages/viagem/listar_viagem.html";

test("o menu não repete tela e marca a tela aberta", async ({ page }) => {
  await page.goto("/pages/despesa/listar_despesa.html");
  const menu = page.locator("#appSidebar");
  await expect(menu.locator(".active")).toHaveText("Despesas");
  await expect(menu).not.toContainText("Relatório");
  const destinos = await menu.locator("nav a").evaluateAll(as => as.map(a => new URL(a.href).pathname));
  expect(new Set(destinos).size).toBe(destinos.length);
});

test("link antigo de relatório continua abrindo a tela, com o menu marcado", async ({ page }) => {
  await page.goto(LISTA + "?menu=relatorio-viagens");
  await expect(page.locator("#appSidebar .active")).toHaveText("Viagens");
});

test("rodapé do menu mostra quem desenvolveu, sem cobrir os itens", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(LISTA);
  await telaPronta(page);
  const credito = page.locator("#appSidebar .sidebar-credito");
  await expect(credito).toHaveText("Desenvolvido porGT Soluções Digitais");
  const caixa = await credito.boundingBox();
  expect(caixa.y + caixa.height).toBeGreaterThan(900 - 30); // no pé da tela

  // tela baixa com todos os grupos abertos: o menu rola e o rodapé vem depois do último item
  await page.setViewportSize({ width: 1366, height: 560 });
  for (const grupo of await page.locator("[data-sidebar-toggle]").all()) await grupo.click();
  const ultimo = await page.locator("#appSidebar nav a:visible").last().boundingBox();
  expect((await credito.boundingBox()).y).toBeGreaterThanOrEqual(ultimo.y + ultimo.height);
  await credito.scrollIntoViewIfNeeded();
  await expect(credito).toBeInViewport({ ratio: 1 });
});

test("nenhum item do menu passa da borda", async ({ page }) => {
  await page.goto("/pages/abastecimento/listar_abastecimento.html");
  await telaPronta(page);
  for (const grupo of await page.locator("[data-sidebar-group]:not(.is-open) [data-sidebar-toggle]").all()) await grupo.click();
  const passando = await page.locator("#appSidebar nav a:visible").evaluateAll(as => {
    const limite = document.querySelector("#appSidebar nav").getBoundingClientRect().right;
    return as.filter(a => a.getBoundingClientRect().right > limite + 0.5 || a.scrollWidth > a.clientWidth).map(a => a.innerText);
  });
  expect(passando).toEqual([]);
});

test("em notebook, com Cadastros aberto, o menu inteiro e o rodapé cabem na tela", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto("/pages/municipio/listar_municipio.html");
  await telaPronta(page);
  await expect(page.locator("#appSidebar .active")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".sidebar-credito")).toBeInViewport({ ratio: 1 });
});
