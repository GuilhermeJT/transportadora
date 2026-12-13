const { test, expect } = require("./apoio/teste");
const { baixar, lerPdf } = require("./apoio/arquivos");

const valor = (page, id) => page.locator(`#${id}`);

test("mostra o mês atual com 10% do motorista e o lucro", async ({ page, dados }) => {
  await dados.viagem({ km: 1000, valorGastoPedagio: 0, adiantamento: 0 });                             // 10.000
  await dados.viagem({ km: 500, valorGastoPedagio: 0, adiantamento: 0, dataEmbarque: "30/11/2026" });  //  5.000
  await dados.viagem({ dataEmbarque: "31/10/2026", dataDesembarque: "02/11/2026" });                   // conta em outubro
  await dados.despesa({ valor: 1200.25 });
  await dados.abastecimento({ litros: 500 });                                                          //  3.000

  await page.goto("/");
  await expect(page.locator("#mesAtualTexto")).toHaveText("Novembro 2026");
  await expect(valor(page, "valorViagens")).toHaveText("R$ 15.000,00");
  await expect(valor(page, "subViagens")).toHaveText("2 viagens");
  await expect(valor(page, "valorAbastecimentos")).toHaveText("R$ 3.000,00");
  await expect(valor(page, "valorDespesas")).toHaveText("R$ 1.200,25");
  await expect(valor(page, "valorMotorista")).toHaveText("R$ 1.500,00");
  await expect(valor(page, "valorLucro")).toHaveText("R$ 9.299,75");
  await expect(page.locator("#cardLucro")).not.toHaveClass(/negativo/);

  await page.click("#btnMesAnterior");
  await expect(page.locator("#mesAtualTexto")).toHaveText("Outubro 2026");
  await expect(valor(page, "valorViagens")).toHaveText("R$ 2.550,00");
  await expect(valor(page, "subViagens")).toHaveText("1 viagem");
});

test("prejuízo aparece negativo e em vermelho", async ({ page, dados }) => {
  await dados.despesa({ valor: 800 });
  await page.goto("/");
  await expect(valor(page, "valorLucro")).toHaveText("- R$ 800,00");
  await expect(page.locator("#cardLucro")).toHaveClass(/negativo/);
  await expect(valor(page, "subLucro")).toHaveText("sem viagens no mês");
});

test("a troca de mês passa certo pela virada do ano", async ({ page }) => {
  await page.goto("/");
  await page.click("#btnMesSeguinte");
  await page.click("#btnMesSeguinte");
  await expect(page.locator("#mesAtualTexto")).toHaveText("Janeiro 2027");
  await page.click("#btnMesAnterior");
  await expect(page.locator("#mesAtualTexto")).toHaveText("Dezembro 2026");
});

test("backend fora do ar mostra aviso", async ({ page }) => {
  await page.route("http://localhost:8080/**", rota => rota.abort());
  await page.goto("/");
  await expect(page.locator("#dashErro")).toContainText("Não foi possível carregar");
});

test("gera a imagem do faturamento", async ({ page, dados }) => {
  await dados.viagem();
  await page.goto("/");
  await expect(valor(page, "valorViagens")).toHaveText("R$ 2.550,00");
  const arq = await baixar(page, () => page.click("#btnGerarImagem"));
  expect(arq.nome).toBe("FATURAMENTO_NOVEMBRO.png");
  expect(arq.conteudo.subarray(1, 4).toString()).toBe("PNG");
  expect([arq.conteudo.readUInt32BE(16), arq.conteudo.readUInt32BE(20)]).toEqual([1520, 1280]);
});

test("relatório de faturamento traz só os meses marcados e o total deles", async ({ page, dados }) => {
  await dados.viagem({ dataEmbarque: "05/09/2026", km: 100, valorGastoPedagio: 0, adiantamento: 0 }); // 1.000
  await dados.viagem({ dataEmbarque: "05/10/2026", km: 200, valorGastoPedagio: 0, adiantamento: 0 }); // 2.000
  await dados.viagem({ dataEmbarque: "05/11/2026", km: 400, valorGastoPedagio: 0, adiantamento: 0 }); // 4.000
  await page.goto("/");
  await page.click("#btnRelatorioFaturamento");
  await expect(page.locator(".chk-mes")).toHaveCount(3);
  await page.getByLabel("outubro de 2026").uncheck();
  const arq = await baixar(page, () => page.click("#btnGerarRelatorio"));
  expect(arq.nome).toBe("RELATORIO_FATURAMENTO_15_11_2026.pdf");
  const pdf = await lerPdf(arq.conteudo);
  expect(pdf.paisagem).toBe(false);
  expect(pdf.texto).toContain("setembro de 2026");
  expect(pdf.texto).not.toContain("outubro de 2026");
  expect(pdf.texto).toContain("R$ 5.000,00");
});
