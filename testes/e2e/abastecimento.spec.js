const { test, expect } = require("./apoio/teste");

const linhas = page => page.locator("#tabelaAbastecimento tr");

test("cadastra sem informar o km", async ({ page, dados, avisos }) => {
  await dados.abastecimento({ data: "01/11/2026" }); // já existe um anterior com km
  await page.goto("/pages/abastecimento/cadastro_abastecimento.html");
  await page.waitForLoadState("networkidle");
  await page.fill("#dataAbastecimento", "2026-11-05");
  await page.selectOption("#selectEmpresa", { label: "POSTO TESTE" });
  await page.fill("#Nf", "4012");
  await page.selectOption("#selectVeiculo", { label: "FH 400 - HSI-0965" });
  await page.fill("#litros", "200.5");
  await page.fill("#valorUni", "6");
  await page.fill("#desconto", "3");
  await page.selectOption("#selectCondicao", { label: "PAGO" });
  await page.click("button[type=submit]");

  await expect(page).toHaveURL(/listar_abastecimento/);
  expect(avisos[0]).toMatch(/sucesso/i);
  const nova = linhas(page).filter({ hasText: "05/11/2026" });
  await expect(nova).toContainText("1.200,00");
  await expect(nova).not.toContainText("null");
});

test("a lista não tem mais a média e as colunas batem com os títulos", async ({ page, dados }) => {
  await dados.abastecimento();
  await page.goto("/pages/abastecimento/listar_abastecimento.html");
  await expect(linhas(page)).toHaveCount(1);
  const titulos = await page.locator("thead th").allTextContents();
  expect(titulos.map(t => t.trim())).toEqual(
    ["Data", "Empresa", "NF", "Placa", "Km odômetro", "Litros", "R$/litro", "Desconto", "Total", "Condição", "Ações"]);
  await expect(linhas(page).locator("td")).toHaveCount(titulos.length);
  await expect(linhas(page).locator("td").nth(8)).toHaveText("600,00");
});

test("edição abre com empresa, veículo e condição mesmo com as listas lentas", async ({ page, dados }) => {
  const a = await dados.abastecimento();
  await page.route(/localhost:8080\/(empresa|veiculo|condicao)$/, async rota => {
    await new Promise(r => setTimeout(r, 1000));
    await rota.continue();
  });
  await page.goto(`/pages/abastecimento/editar_abastecimento.html?id=${a.id}`);
  await page.waitForTimeout(2000);
  await expect(page.locator("#litros")).toHaveValue("100");
  expect(await page.locator("#selectEmpresa").inputValue()).toBe(String(dados.empresa.id));
  expect(await page.locator("#selectVeiculo").inputValue()).toBe(String(dados.veiculo.id));
  expect(await page.locator("#selectCondicao").inputValue()).toBe(String(dados.pago.id));
});

test("edita os litros e refaz o total", async ({ page, dados }) => {
  const a = await dados.abastecimento({ desconto: 10 });
  await page.goto(`/pages/abastecimento/editar_abastecimento.html?id=${a.id}`);
  await expect(page.locator("#litros")).toHaveValue("100");
  await page.fill("#litros", "50");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_abastecimento/);
  const salvo = await dados.api("GET", `/abastecimento/${a.id}`);
  expect(salvo.total).toBe(290);
  expect(salvo.empresa.nomeEmpresa).toBe("POSTO TESTE");
  expect(salvo.kmOdometro).toBe(1000);
});

test("filtra por período e placa, soma o total e exclui", async ({ page, dados }) => {
  await dados.abastecimento({ data: "31/10/2026" });
  await dados.abastecimento({ data: "01/11/2026" });
  await dados.abastecimento({ data: "30/11/2026", litros: 200 });
  await page.goto("/pages/abastecimento/listar_abastecimento.html");
  await expect(linhas(page)).toHaveCount(3);
  await page.fill("#dataInicio", "2026-11-01");
  await page.fill("#dataFim", "2026-11-30");
  await page.fill("#filtroPlaca", "hsi");
  await page.click("#btnFiltrar");
  await expect(linhas(page)).toHaveCount(2);
  await expect(page.locator("#totalAbastecimento")).toHaveText("Total: R$ 1.800,00");

  await page.fill("#filtroPlaca", "ZZZ");
  await page.click("#btnFiltrar");
  await expect(linhas(page)).toHaveCount(1);
  await expect(linhas(page)).toContainText("Nenhum abastecimento no intervalo");

  await page.click("#btnLimpar");
  await expect(linhas(page)).toHaveCount(3);
  await linhas(page).filter({ hasText: "31/10/2026" }).getByRole("button", { name: "Excluir" }).click();
  await expect(linhas(page)).toHaveCount(2);
});
