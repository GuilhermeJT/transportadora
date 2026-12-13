const { test, expect } = require("./apoio/teste");
const { baixar, lerPdf, lerExcel } = require("./apoio/arquivos");

async function abrirComPeriodo(page, tela) {
  await page.goto(tela);
  await page.fill("#dataInicio", "2026-11-01");
  await page.fill("#dataFim", "2026-11-30");
}
const FRETE = "/pages/viagem/listar_viagem.html";
const DESPESA = "/pages/despesa/listar_despesa.html";
const ABASTECIMENTO = "/pages/abastecimento/listar_abastecimento.html";

test.describe("PDF de frete", () => {
  test("traz emitente, cliente, viagens e total, sem os dados de pagamento", async ({ page, dados }) => {
    await dados.viagem({ km: 250.5 });
    await dados.viagem();
    await dados.viagem({ dataEmbarque: "01/12/2026" }); // fora do período
    await abrirComPeriodo(page, FRETE);
    await expect(page.locator("#chkDadosPagamento")).not.toBeChecked();
    const arq = await baixar(page, () => page.click("#btnPdf"));
    expect(arq.nome).toBe("FRETES_15_11_2026.pdf");
    const pdf = await lerPdf(arq.conteudo);
    expect(pdf.paisagem).toBe(true);
    expect(pdf.paginas).toHaveLength(1);
    for (const texto of ["ITAMAR ALVES DA SILVA", "65.180.219/0001-65", "CLIENTE BOI GORDO", "SANTA FÉ", "250,5", "R$ 5.105,00"]) {
      expect(pdf.texto).toContain(texto);
    }
    expect(pdf.texto).not.toContain("DADOS PARA PAGAMENTO");
    expect(pdf.texto).not.toContain("01/12/2026");
  });

  test("com a opção marcada, mostra banco e PIX", async ({ page, dados }) => {
    await dados.viagem();
    await abrirComPeriodo(page, FRETE);
    await page.check("#chkDadosPagamento");
    const pdf = await lerPdf((await baixar(page, () => page.click("#btnPdf"))).conteudo);
    for (const texto of ["DADOS PARA PAGAMENTO", "Bradesco (237)", "174", "42686", "PIX (CNPJ): 65.180.219/0001-65"]) {
      expect(pdf.texto).toContain(texto);
    }
  });

  test("35 viagens cabem em uma página, com ou sem pagamento, e 36 não", async ({ page, dados }) => {
    for (let i = 0; i < 35; i++) await dados.viagem();
    await abrirComPeriodo(page, FRETE);
    let pdf = await lerPdf((await baixar(page, () => page.click("#btnPdf"))).conteudo);
    expect(pdf.paginas).toHaveLength(1);
    expect(pdf.texto).toContain("R$ 89.250,00");
    await page.check("#chkDadosPagamento");
    pdf = await lerPdf((await baixar(page, () => page.click("#btnPdf"))).conteudo);
    expect(pdf.paginas).toHaveLength(1);

    await dados.viagem();
    pdf = await lerPdf((await baixar(page, () => page.click("#btnPdf"))).conteudo);
    expect(pdf.paginas.length).toBeGreaterThan(1);
    expect(pdf.texto).toContain("R$ 91.800,00");
  });
});

test("PDF de despesas: total certo e sem dados de pagamento", async ({ page, dados }) => {
  await dados.despesa({ valor: 1000 });
  await dados.despesa({ valor: 250.75, descricao: "BORRACHARIA" });
  await abrirComPeriodo(page, DESPESA);
  const arq = await baixar(page, () => page.click("#btnPdf"));
  expect(arq.nome).toBe("DESPESAS_15_11_2026.pdf");
  const pdf = await lerPdf(arq.conteudo);
  expect(pdf.paginas).toHaveLength(1);
  for (const texto of ["RELATÓRIO DE DESPESAS", "BORRACHARIA", "05/11/2026", "R$ 1.250,75"]) expect(pdf.texto).toContain(texto);
  expect(pdf.texto).not.toContain("PIX");
});

test("PDF de abastecimento: total certo, sem média e sem dados de pagamento", async ({ page, dados }) => {
  await dados.abastecimento({ kmOdometro: null });
  await dados.abastecimento({ litros: 200, desconto: 50 });
  await abrirComPeriodo(page, ABASTECIMENTO);
  const arq = await baixar(page, () => page.click("#btnPdf"));
  expect(arq.nome).toBe("ABASTECIMENTOS_15_11_2026.pdf");
  const pdf = await lerPdf(arq.conteudo);
  expect(pdf.paginas).toHaveLength(1);
  for (const texto of ["POSTO TESTE", "HSI-0965", "PAGO", "R$ 1.750,00"]) expect(pdf.texto).toContain(texto);
  for (const texto of ["MEDIA", "PIX", "null", "undefined"]) expect(pdf.texto).not.toContain(texto);
});

test("Excel de frete, despesas e abastecimento com os totais certos", async ({ page, dados }) => {
  await dados.viagem({ km: 250.5 });
  await dados.despesa();
  await dados.abastecimento();

  await abrirComPeriodo(page, FRETE);
  let arq = await baixar(page, () => page.click("#btnExcel"));
  expect(arq.nome).toBe("FRETES_15_11_2026.xlsx");
  let t = lerExcel(arq.conteudo);
  expect(t[1][t[0].indexOf("KM")]).toBe(250.5);
  expect(t[1][t[0].indexOf("TOTAL")]).toBe(2555);
  expect(t.at(-1).slice(0, 2)).toEqual(["TOTAL", 2555]);

  await abrirComPeriodo(page, DESPESA);
  t = lerExcel((await baixar(page, () => page.click("#btnExcel"))).conteudo);
  expect(t[1][t[0].indexOf("VALOR")]).toBe(1250.75);
  expect(t.at(-1).slice(0, 2)).toEqual(["TOTAL", 1250.75]);

  await abrirComPeriodo(page, ABASTECIMENTO);
  t = lerExcel((await baixar(page, () => page.click("#btnExcel"))).conteudo);
  expect(t[0]).toEqual(["DATA", "EMPRESA", "NF", "PLACA", "KM ODOMETRO", "LITROS", "VALOR", "DESCONTO", "TOTAL", "SITUAÇÃO"]);
  expect(t[1]).toEqual(["05/11/2026", "POSTO TESTE", 4011, "HSI-0965", 1000, 100, 6, 0, 600, "PAGO"]);
  expect(t.at(-1).slice(0, 2)).toEqual(["TOTAL", 600]);
});

test("período sem lançamentos avisa em vez de baixar arquivo vazio", async ({ page, avisos }) => {
  for (const tela of [FRETE, DESPESA, ABASTECIMENTO]) {
    for (const botao of ["#btnPdf", "#btnExcel"]) {
      await abrirComPeriodo(page, tela);
      avisos.length = 0;
      await page.click(botao);
      await expect.poll(() => avisos.join()).toMatch(/Nenhum.* no período informado/);
    }
  }
});
