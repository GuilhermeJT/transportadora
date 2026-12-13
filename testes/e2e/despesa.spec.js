const { test, expect } = require("./apoio/teste");

const linhas = page => page.locator("#tabelaDespesa tr");

test("cadastra uma despesa e ela aparece na lista", async ({ page, avisos }) => {
  await page.goto("/pages/despesa/cadastro_despesa.html");
  await page.waitForLoadState("networkidle");
  await page.fill("#dataDespesa", "2026-11-05");
  await page.selectOption("#selectVeiculo", { label: "FH 400 - HSI-0965" });
  await page.selectOption("#selectMotorista", { label: "ITAMAR" });
  await page.fill("#descricao", "TROCA DE ÓLEO");
  await page.selectOption("#selectEmpresa", { label: "POSTO TESTE" });
  await page.fill("#nf", "77");
  await page.fill("#valorDespesa", "350.9");
  await page.selectOption("#selectCondicao", { label: "PAGO" });
  await page.click("button[type=submit]");

  await expect(page).toHaveURL(/listar_despesa/);
  expect(avisos[0]).toMatch(/sucesso/i);
  for (const texto of ["05/11/2026", "HSI-0965", "ITAMAR", "TROCA DE ÓLEO", "POSTO TESTE", "77", "350,90", "PAGO"]) {
    await expect(linhas(page).first()).toContainText(texto);
  }
});

test("edita trocando o valor e a NF para zero", async ({ page, dados }) => {
  const d = await dados.despesa();
  await page.goto(`/pages/despesa/editar_despesa.html?id=${d.id}`);
  await expect(page.locator("#valorDespesa")).toHaveValue("1250.75");
  await page.fill("#valorDespesa", "0");
  await page.fill("#nf", "0");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_despesa/);

  const salva = await dados.api("GET", `/despesa/${d.id}`);
  expect(salva.valor).toBe(0);
  expect(salva.nf).toBe(0);
  expect(salva.descricao).toBe("TROCA DE PNEU");

  // e ao abrir de novo, o zero aparece no campo
  await page.goto(`/pages/despesa/editar_despesa.html?id=${d.id}`);
  await expect(page.locator("#valorDespesa")).toHaveValue("0");
  await expect(page.locator("#nf")).toHaveValue("0");
});

test("campo apagado na edição mantém o valor antigo, não vira zero", async ({ page, dados }) => {
  const d = await dados.despesa();
  await page.goto(`/pages/despesa/editar_despesa.html?id=${d.id}`);
  await expect(page.locator("#valorDespesa")).toHaveValue("1250.75");
  await page.locator("#valorDespesa").evaluate(e => e.removeAttribute("required"));
  await page.locator("#nf").evaluate(e => e.removeAttribute("required"));
  await page.fill("#valorDespesa", "");
  await page.fill("#nf", "");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_despesa/);
  const salva = await dados.api("GET", `/despesa/${d.id}`);
  expect([salva.valor, salva.nf]).toEqual([1250.75, 77]);
});

test("filtra por período, soma o total e exclui", async ({ page, dados }) => {
  await dados.despesa({ dataDespesa: "2026-10-31" });
  await dados.despesa({ dataDespesa: "2026-11-01", valor: 1000 });
  await dados.despesa({ dataDespesa: "2026-11-30", valor: 500.5 });
  await page.goto("/pages/despesa/listar_despesa.html");
  await expect(linhas(page)).toHaveCount(3);
  await page.fill("#dataInicio", "2026-11-01");
  await page.fill("#dataFim", "2026-11-30");
  await page.click("#btnFiltrar");
  await expect(linhas(page)).toHaveCount(2);
  await expect(page.locator("#totalDespesas")).toHaveText("Total: R$ 1.500,50");

  await linhas(page).filter({ hasText: "01/11/2026" }).getByRole("button", { name: "Excluir" }).click();
  await expect.poll(async () => (await dados.api("GET", "/despesa")).length).toBe(2);
});
