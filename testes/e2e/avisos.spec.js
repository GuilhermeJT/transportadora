// Avisos do sistema: nenhuma janela do navegador, cor certa, e a exclusão mostra o que vai ser apagado.
const { test, expect, telaPronta } = require("./apoio/teste");

const aviso = page => page.locator(".aviso");
const janela = page => page.getByRole("dialog");
const fundo = alvo => alvo.evaluate(e => getComputedStyle(e).backgroundColor);
const VIAGENS = "/pages/viagem/listar_viagem.html";
const COR = { sucesso: "rgb(11, 74, 85)", erro: "rgb(179, 38, 30)", atencao: "rgb(255, 213, 128)" };

test("falta de data: avisa, leva ao campo que falta e some quando o filtro funciona", async ({ page, dados }) => {
  await dados.viagem();
  for (const [width, height] of [[1366, 650], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto(VIAGENS);
    await telaPronta(page, "#areaTabela tbody button");
    await page.fill("#dataInicio", "2026-11-01");
    await page.click("#btnFiltrar");
    await expect(aviso(page)).toHaveText("Selecione a data de início e a data final.");
    await expect(aviso(page)).toBeInViewport({ ratio: 1 });
    expect(await fundo(aviso(page))).toBe(COR.atencao);
    await expect(page.locator("#dataFim")).toBeFocused();
    if (width === 1366) expect((await aviso(page).boundingBox()).x).toBeGreaterThan(210); // não entra no menu
    await page.click("#btnFiltrar"); // repetir não empilha
    await expect(aviso(page)).toHaveCount(1);
    await page.fill("#dataFim", "2026-11-30");
    await page.click("#btnFiltrar");
    await expect(page.locator("#faturamentoViagens")).toBeVisible();
    await expect(aviso(page)).toHaveCount(0);
  }
});

test("salvou: o aviso aparece na tela seguinte e some sozinho", async ({ page, dados }) => {
  const v = await dados.viagem();
  await page.goto(`/pages/viagem/editar_viagem.html?id=${v.id}`);
  await expect(page.locator("#kmPercorrido")).toHaveValue("250");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_viagem/);
  await expect(aviso(page)).toHaveText("Viagem atualizada com sucesso!");
  expect(await fundo(aviso(page))).toBe(COR.sucesso);
  await expect(aviso(page)).toHaveCount(0, { timeout: 8000 });
  await page.reload();
  await telaPronta(page, "#areaTabela tbody button");
  await expect(aviso(page)).toHaveCount(0); // não repete
});

test("erro fica na tela até fechar e não mostra código do servidor", async ({ page, dados }) => {
  const v = await dados.viagem();
  await page.goto(`/pages/viagem/editar_viagem.html?id=${v.id}`);
  await expect(page.locator("#kmPercorrido")).toHaveValue("250");
  await page.route(`http://localhost:8080/viagem/${v.id}`, r => r.fulfill({
    status: 500, json: { status: 500, trace: "java.lang" }, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "*", "Access-Control-Allow-Headers": "*" }
  }));
  await page.click("button[type=submit]");
  await expect(aviso(page)).toHaveText("Erro ao editar viagem. Verifique os dados e tente novamente.");
  expect(await fundo(aviso(page))).toBe(COR.erro);
  await page.waitForTimeout(7000);
  await expect(aviso(page)).toBeVisible();
  await page.getByRole("button", { name: "Fechar aviso" }).click();
  await expect(aviso(page)).toHaveCount(0);
});

test("excluir mostra o que vai ser apagado; Cancelar e Esc não apagam", async ({ page, dados }) => {
  await dados.viagem();
  await dados.viagem({ km: 100, dataEmbarque: "10/11/2026" });
  await page.goto(VIAGENS);
  const linhas = page.locator("#tabelaViagens tr");
  const excluir = linhas.filter({ hasText: "10/11/2026" }).getByRole("button", { name: "Excluir" });

  await excluir.click();
  await expect(janela(page)).toContainText("Excluir esta viagem?");
  for (const texto of ["CLIENTE BOI GORDO", "SANTA FÉ", "BOA VISTA", "10/11/2026", "R$ 1.050,00"]) await expect(janela(page)).toContainText(texto);
  await expect(janela(page).getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Enter"); // Enter sem querer não apaga
  await expect(janela(page)).toHaveCount(0);
  await excluir.click();
  await page.keyboard.press("Escape");
  await expect(janela(page)).toHaveCount(0);
  expect(await dados.api("GET", "/viagem")).toHaveLength(2);

  await excluir.click();
  expect(await fundo(janela(page).getByRole("button", { name: "Excluir" }))).toBe(COR.erro);
  await janela(page).getByRole("button", { name: "Excluir" }).click();
  await expect(aviso(page)).toHaveText("Viagem excluída com sucesso!");
  await expect(linhas).toHaveCount(1);
  expect((await dados.api("GET", "/viagem")).map(v => v.dataEmbarque)).toEqual(["05/11/2026"]);
});

const EXCLUIR = {
  despesa: ["esta despesa", "05/11/2026", "POSTO TESTE", "TROCA DE PNEU", "R$ 1.250,75"],
  abastecimento: ["este abastecimento", "05/11/2026", "POSTO TESTE", "R$ 600,00"],
  usuario: ["este usuário", "ITAMAR"],
  veiculo: ["este veículo", "FH 400", "HSI-0965"],
  fazenda: ["esta fazenda", "SANTA FÉ", "CLIENTE BOI GORDO", "Anastácio"],
  empresa: ["esta empresa", "POSTO TESTE", "11111111111111"],
  municipio: ["este município", "Anastácio", "MS"]
};
for (const [pasta, textos] of Object.entries(EXCLUIR)) {
  test(`excluir ${pasta}: a janela mostra os dados da linha`, async ({ page, dados }) => {
    if (dados[pasta] instanceof Function) await dados[pasta]();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/pages/${pasta}/listar_${pasta}.html`);
    await telaPronta(page);
    await page.locator("#areaTabela tbody tr").first().getByRole("button", { name: "Excluir" }).click();
    for (const texto of textos) await expect(janela(page)).toContainText(texto);
    await expect(janela(page)).toBeInViewport({ ratio: 1 });
  });
}

test("nome com sinais de HTML aparece como texto na janela", async ({ page, dados }) => {
  await dados.api("POST", "/veiculo", { modelo: "&lt;img src=x&gt;", placa: "AAA-0000" });
  await page.goto("/pages/veiculo/listar_veiculo.html");
  await page.locator("#areaTabela tbody tr").filter({ hasText: "AAA-0000" }).getByRole("button", { name: "Excluir" }).click();
  await expect(janela(page)).toContainText("<img src=x>");
  await expect(janela(page).locator("img")).toHaveCount(0);
});

test("dashboard: o aviso aparece por cima da janela do relatório", async ({ page, dados }) => {
  await dados.viagem();
  await page.goto("/index.html");
  await page.click("#btnRelatorioFaturamento");
  await page.click("#linkDesmarcarTodos");
  await page.click("#btnGerarRelatorio");
  await expect(aviso(page)).toHaveText("Marque pelo menos um mês.");
  const [a, j] = [await aviso(page).boundingBox(), await page.locator("#modalRelatorio .modal-content").boundingBox()];
  expect(a.y).toBeGreaterThan(j.y + j.height); // sem cobrir a janela
  await page.getByRole("button", { name: "Fechar aviso" }).click();
  await expect(aviso(page)).toHaveCount(0);
});

test("sistema desligado: um aviso só, dizendo o que fazer", async ({ page }) => {
  await page.route("http://localhost:8080/**", rota => rota.abort());
  await page.goto("/pages/viagem/cadastro_viagem.html");
  await telaPronta(page);
  await expect(aviso(page)).toHaveText(["O sistema não respondeu. Veja se ele está ligado e atualize a página."]);
  await page.goto(VIAGENS); // aqui só uma busca falha: diz qual
  await expect(aviso(page)).toHaveText(["Não foi possível carregar as viagens."]);
});
