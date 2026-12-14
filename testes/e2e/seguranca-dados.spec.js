// Situações do dia a dia que poderiam gravar errado ou mostrar valor errado.
const { test, expect, telaPronta } = require("./apoio/teste");

const aviso = page => page.locator(".aviso");

async function preencherDespesa(page) {
  await page.goto("/pages/despesa/cadastro_despesa.html");
  await telaPronta(page);
  await page.fill("#dataDespesa", "2026-11-05");
  await page.selectOption("#selectVeiculo", { label: "FH 400 - HSI-0965" });
  await page.selectOption("#selectMotorista", { label: "ITAMAR" });
  await page.selectOption("#selectEmpresa", { label: "POSTO TESTE" });
  await page.selectOption("#selectCondicao", { label: "PAGO" });
  await page.fill("#descricao", "PNEU");
  await page.fill("#nf", "1");
  await page.fill("#valorDespesa", "10.25");
}

test("clicar várias vezes em Cadastrar grava uma vez só", async ({ page, dados }) => {
  await preencherDespesa(page);
  await page.route("http://localhost:8080/despesa", async rota => { // sistema lento
    if (rota.request().method() === "POST") await new Promise(r => setTimeout(r, 600));
    await rota.continue();
  });
  await page.locator("button[type=submit]").click({ clickCount: 3 });
  await expect(page).toHaveURL(/listar_despesa/);
  expect(await dados.api("GET", "/despesa")).toHaveLength(1);
});

test("sistema desligado ao cadastrar: avisa, guarda o que foi digitado e deixa tentar de novo", async ({ page, dados }) => {
  await preencherDespesa(page);
  await page.route("http://localhost:8080/despesa", rota => rota.abort());
  await page.click("button[type=submit]");
  await expect(aviso(page)).toHaveText("O sistema não respondeu. Veja se ele está ligado e tente de novo.");
  await expect(page.locator("#descricao")).toHaveValue("PNEU");
  await page.unroute("http://localhost:8080/despesa");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_despesa/);
  expect(await dados.api("GET", "/despesa")).toHaveLength(1);
});

for (const [pasta, data] of [["despesa", "#dataDespesa"], ["viagem", "#dataViagem"], ["viagem", "#dataDesembarque"], ["abastecimento", "#dataAbastecimento"]]) {
  test(`${pasta}: não cadastra sem ${data} nem sem os campos de escolha`, async ({ page }) => {
    await page.goto(`/pages/${pasta}/cadastro_${pasta}.html`);
    await telaPronta(page);
    expect(await page.locator(data).evaluate(c => c.required)).toBe(true);
    for (const campo of await page.getByRole("combobox").all()) expect(await campo.evaluate(c => c.checkValidity())).toBe(false);
    expect(await page.locator("form").evaluate(f => f.checkValidity())).toBe(false);
  });
}

test("km, pedágio, adiantamento e valor da despesa aceitam centavos", async ({ page }) => {
  for (const modo of ["cadastro", "editar"]) {
    await page.goto(`/pages/viagem/${modo}_viagem.html`);
    await telaPronta(page);
    for (const campo of ["#kmPercorrido", "#valorPedagios", "#adiantamento"]) {
      await page.fill(campo, "187.25");
      expect(await page.locator(campo).evaluate(c => c.checkValidity()), `${modo} ${campo}`).toBe(true);
    }
  }
});

test("dashboard: resposta atrasada de outro mês não troca os valores", async ({ page, dados }) => {
  await dados.viagem({ dataEmbarque: "05/10/2026", km: 10, valorGastoPedagio: 0, adiantamento: 0 }); // outubro: 100
  await dados.viagem({ dataEmbarque: "05/09/2026", km: 20, valorGastoPedagio: 0, adiantamento: 0 }); // setembro: 200
  await page.goto("/index.html");
  await expect(page.locator("#valorViagens")).toHaveText("R$ 0,00");
  await page.route(/viagem\/filtro\?inicio=2026-10/, async rota => { // outubro demora
    await new Promise(r => setTimeout(r, 900));
    await rota.continue();
  });
  await page.evaluate(() => { trocarMes(-1); trocarMes(-1); });
  await expect(page.locator("#mesAtualTexto")).toHaveText("Setembro 2026");
  await page.waitForTimeout(1500);
  await expect(page.locator("#valorViagens")).toHaveText("R$ 200,00");
});

test("editar abastecimento mostra NF e desconto zerados", async ({ page, dados }) => {
  const a = await dados.abastecimento({ nf: 0, desconto: 0 });
  await page.goto(`/pages/abastecimento/editar_abastecimento.html?id=${a.id}`);
  await expect(page.locator("#litros")).toHaveValue("100");
  await expect(page.locator("#Nf")).toHaveValue("0");
  await expect(page.locator("#desconto")).toHaveValue("0");
});
