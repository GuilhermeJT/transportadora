const { test, expect } = require("./apoio/teste");

const LISTA = "/pages/viagem/listar_viagem.html";
const linhas = page => page.locator("#tabelaViagens tr");

test("cadastra uma viagem com km quebrado e ela aparece na lista", async ({ page, dados, avisos }) => {
  await page.goto("/pages/viagem/cadastro_viagem.html");
  await page.waitForLoadState("networkidle");
  await page.selectOption("#selectResponsavel", { label: "CLIENTE BOI GORDO" });
  await page.selectOption("#selectTransportadora", { label: "POSTO TESTE" });
  await page.selectOption("#selectMotorista", { label: "ITAMAR" });
  await page.selectOption("#selectVeiculo", { label: "FH 400 - HSI-0965" });
  await page.selectOption("#selectOrigem", { label: "SANTA FÉ" });
  await page.selectOption("#selectDestino", { label: "BOA VISTA" });
  await page.fill("#quantidadeAnimais", "38");
  await page.fill("#dataViagem", "2026-11-05");
  await page.fill("#dataDesembarque", "2026-11-06");
  await page.fill("#kmPercorrido", "250.5");
  await page.fill("#valorPorKm", "10");
  await page.fill("#valorPedagios", "100");
  await page.fill("#adiantamento", "50");
  await page.selectOption("#selectCondicao", { label: "PENDENTE" });
  await page.click("button[type=submit]");

  await expect(page).toHaveURL(/listar_viagem/);
  expect(avisos[0]).toMatch(/sucesso/i);
  await expect(linhas(page)).toHaveCount(1);
  for (const texto of ["CLIENTE BOI GORDO", "ITAMAR", "HSI-0965", "SANTA FÉ", "BOA VISTA", "05/11/2026", "250,5", "2555", "PENDENTE"]) {
    await expect(linhas(page).first()).toContainText(texto);
  }
});

test("sem preencher os campos obrigatórios não envia nada", async ({ page, dados }) => {
  await page.goto("/pages/viagem/cadastro_viagem.html");
  await page.waitForLoadState("networkidle");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/cadastro_viagem/);
  expect(await dados.api("GET", "/viagem")).toEqual([]);
});

test("cadastro incompleto avisa o erro e não grava", async ({ page, dados, avisos }) => {
  await page.goto("/pages/viagem/cadastro_viagem.html");
  await page.waitForLoadState("networkidle");
  for (const campo of ["quantidadeAnimais", "kmPercorrido", "valorPorKm", "valorPedagios", "adiantamento"]) await page.fill(`#${campo}`, "1");
  await page.click("button[type=submit]"); // sem datas nem motorista
  await expect.poll(() => avisos.join()).toMatch(/Erro ao cadastrar/);
  await expect(page).toHaveURL(/cadastro_viagem/);
  expect(await dados.api("GET", "/viagem")).toEqual([]);
});

test("edita: abre tudo preenchido, muda o km e refaz o total", async ({ page, dados, avisos }) => {
  const v = await dados.viagem();
  await page.goto(LISTA);
  await page.getByRole("button", { name: "Editar" }).click();
  await expect(page.locator("#kmPercorrido")).toHaveValue("250");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#selectMotorista")).toHaveValue(String(dados.itamar.id));
  await expect(page.locator("#selectResponsavel")).toHaveValue(String(dados.cliente.id));
  await expect(page.locator("#selectTransportadora")).toHaveValue(String(dados.empresa.id));
  await expect(page.locator("#selectVeiculo")).toHaveValue(String(dados.veiculo.id));
  await expect(page.locator("#selectOrigem")).toHaveValue(String(dados.origem.id));
  await expect(page.locator("#selectDestino")).toHaveValue(String(dados.destino.id));
  await expect(page.locator("#dataViagem")).toHaveValue("2026-11-05");

  await page.fill("#kmPercorrido", "100.5");
  await page.selectOption("#selectCondicao", { label: "PAGO" });
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_viagem/);
  expect(avisos.join()).toMatch(/atualizada com sucesso/);

  const salva = await dados.api("GET", `/viagem/${v.id}`);
  expect(salva.km).toBe(100.5);
  expect(salva.total).toBe(1055);
  expect(salva.condicao.status).toBe("PAGO");
  expect(salva.motorista.nome).toBe("ITAMAR");
});

test("edição não perde motorista, responsável e transportadora quando a lista demora a carregar", async ({ page, dados }) => {
  const v = await dados.viagem();
  // a primeira busca de cada lista chega atrasada, depois de a tela já estar preenchida
  for (const lista of ["usuario", "empresa"]) {
    let primeira = true;
    await page.route(`http://localhost:8080/${lista}`, async rota => {
      if (primeira) { primeira = false; await new Promise(r => setTimeout(r, 1500)); }
      await rota.continue();
    });
  }
  await page.goto(`/pages/viagem/editar_viagem.html?id=${v.id}`);
  await page.waitForTimeout(2500);
  await expect(page.locator("#kmPercorrido")).toHaveValue("250");
  expect(await page.locator("#selectMotorista").inputValue()).toBe(String(dados.itamar.id));
  expect(await page.locator("#selectResponsavel").inputValue()).toBe(String(dados.cliente.id));
  expect(await page.locator("#selectTransportadora").inputValue()).toBe(String(dados.empresa.id));
});

test("marcar como PAGO não muda o total, mesmo com R$/km quebrado", async ({ page, dados }) => {
  // 2500 / 260 = 9,6153846...: o banco guarda 9,62, mas o total combinado é 2.500,00
  const v = await dados.viagem({ km: 260, valorPorKm: 9.615384615384615, valorGastoPedagio: 0, adiantamento: 0 });
  expect([v.valorPorKm, v.total]).toEqual([9.62, 2500]);
  await page.goto(`/pages/viagem/editar_viagem.html?id=${v.id}`);
  await expect(page.locator("#valorPorKm")).toHaveValue("9.62");
  await page.selectOption("#selectCondicao", { label: "PAGO" });
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_viagem/);
  const salva = await dados.api("GET", `/viagem/${v.id}`);
  expect([salva.condicao.status, salva.total]).toEqual(["PAGO", 2500]);
});

test("exclui só a viagem escolhida", async ({ page, dados, avisos }) => {
  await dados.viagem({ dataEmbarque: "01/11/2026" });
  await dados.viagem({ dataEmbarque: "20/11/2026" });
  await page.goto(LISTA);
  await expect(linhas(page)).toHaveCount(2);
  await linhas(page).filter({ hasText: "01/11/2026" }).getByRole("button", { name: "Excluir" }).click();
  await expect(linhas(page)).toHaveCount(1);
  await expect(linhas(page)).toContainText("20/11/2026");
  expect(avisos[0]).toMatch(/Tem certeza/);
});

test("filtro por período soma o faturamento e limpar volta tudo", async ({ page, dados }) => {
  await dados.viagem({ dataEmbarque: "31/10/2026" });
  await dados.viagem({ dataEmbarque: "01/11/2026" });
  await dados.viagem({ dataEmbarque: "30/11/2026" });
  await page.goto(LISTA);
  await expect(linhas(page)).toHaveCount(3);
  await page.fill("#dataInicio", "2026-11-01");
  await page.fill("#dataFim", "2026-11-30");
  await page.click("#btnFiltrar");
  await expect(linhas(page)).toHaveCount(2);
  await expect(page.locator("#faturamentoViagens")).toHaveText("Faturamento Viagens: R$ 5.100,00");

  await page.fill("#filtroMotorista", "NINGUEM");
  await page.click("#btnFiltrar");
  await expect(linhas(page)).toHaveCount(1);
  await expect(linhas(page)).toContainText("Nenhuma viagem no intervalo");

  await page.click("#btnLimpar");
  await expect(linhas(page)).toHaveCount(3);
  await expect(page.locator("#faturamentoViagens")).toBeHidden();
});

test("filtro recusa período vazio ou invertido", async ({ page, avisos }) => {
  await page.goto(LISTA);
  await expect(linhas(page)).toContainText("Nenhuma viagem cadastrada");
  await page.click("#btnPdf");
  expect(avisos.at(-1)).toMatch(/Selecione a data/);
  await page.fill("#dataInicio", "2026-11-30");
  await page.fill("#dataFim", "2026-11-01");
  await page.click("#btnFiltrar");
  expect(avisos.at(-1)).toMatch(/não pode ser maior/);
});
