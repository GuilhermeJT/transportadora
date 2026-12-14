// "test" já preparado: banco temporário limpo, cadastros básicos, avisos da tela anotados
// e falha automática se alguma tela der erro de JavaScript ou abrir janela do navegador (alert/confirm).
const base = require("@playwright/test");
const { execFileSync } = require("node:child_process");
const { PORTA_BACK } = require("./portas");

const API = `http://127.0.0.1:${PORTA_BACK}`;

async function api(metodo, caminho, corpo) {
  const r = await fetch(API + caminho, {
    method: metodo, headers: { "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined
  });
  if (!r.ok) throw new Error(`${metodo} ${caminho} -> ${r.status}`);
  const texto = await r.text();
  return texto ? JSON.parse(texto) : null;
}

async function criar(caminho, corpo) {
  await api("POST", caminho, corpo);
  return (await api("GET", caminho)).reduce((a, b) => (a.id > b.id ? a : b));
}

function limparBanco() {
  execFileSync("docker", ["exec", process.env.E2E_CONTAINER, "psql", "-U", "teste", "-d", "e2e", "-q", "-c",
    "truncate viagem, despesa_geral, abastecimento, fazenda, municipio, veiculo, empresa, pessoa, condicao cascade"], { stdio: "pipe" });
}

const test = base.test.extend({
  // cadastros básicos + atalhos para criar lançamentos direto pela API
  dados: [async ({}, use) => {
    limparBanco();
    const d = {};
    d.pago = await criar("/condicao", { status: "PAGO" });
    d.pendente = await criar("/condicao", { status: "PENDENTE" });
    d.itamar = await criar("/usuario", { nome: "ITAMAR" });
    d.cliente = await criar("/usuario", { nome: "CLIENTE BOI GORDO" });
    d.veiculo = await criar("/veiculo", { modelo: "FH 400", placa: "HSI-0965", tipo: "CAMINHAO" });
    d.empresa = await criar("/empresa", { cnpj: "11111111111111", nomeEmpresa: "POSTO TESTE" });
    d.municipio = await criar("/municipio", { nome: "Anastácio", estado: "MS" });
    d.origem = await criar("/fazenda", { nome_fazenda: "SANTA FÉ", dono: { id: d.cliente.id }, municipio: { id: d.municipio.id } });
    d.destino = await criar("/fazenda", { nome_fazenda: "BOA VISTA", dono: { id: d.cliente.id }, municipio: { id: d.municipio.id } });

    const id = x => ({ id: x.id });
    d.api = api;
    d.viagem = extra => criar("/viagem", {
      responsavel: id(d.cliente), transportadora: id(d.empresa), motorista: id(d.itamar), veiculo: id(d.veiculo),
      origem: id(d.origem), destino: id(d.destino), quantidadeAnimais: 38, dataEmbarque: "05/11/2026", dataDesembarque: "06/11/2026",
      km: 250, valorPorKm: 10, valorGastoPedagio: 100, adiantamento: 50, condicao: id(d.pendente), ...extra
    });
    d.despesa = extra => criar("/despesa", {
      dataDespesa: "2026-11-05", veiculo: id(d.veiculo), motorista: id(d.itamar), empresa: id(d.empresa),
      descricao: "TROCA DE PNEU", nf: 77, valor: 1250.75, condicao: id(d.pendente), ...extra
    });
    d.abastecimento = extra => criar("/abastecimento", {
      data: "05/11/2026", empresa: id(d.empresa), nf: 4011, veiculo: id(d.veiculo), kmOdometro: 1000,
      litros: 100, valorUni: 6, desconto: 0, condicao: id(d.pago), ...extra
    });
    await use(d);
  }, { auto: true }],

  // guarda o texto de cada aviso que aparece na tela (js/avisos.js)
  avisos: [async ({ page }, use) => {
    const avisos = [], doNavegador = [];
    page.on("dialog", async dialogo => { doNavegador.push(dialogo.message()); await dialogo.accept(); });
    await page.exposeFunction("anotarAviso", texto => { avisos.push(texto); });
    await page.addInitScript(() => new MutationObserver(mudancas => {
      for (const m of mudancas) for (const no of m.addedNodes) if (no.classList?.contains("aviso")) window.anotarAviso(no.textContent);
    }).observe(document, { childList: true, subtree: true }));
    await use(avisos);
    base.expect(doNavegador, "janelas do navegador (alert/confirm)").toEqual([]);
  }, { auto: true }],

  semErroDeJs: [async ({ page }, use) => {
    const erros = [];
    page.on("pageerror", e => erros.push(e.message));
    await use();
    base.expect(erros, "erros de JavaScript na tela").toEqual([]);
  }, { auto: true }],

  // "hoje" é sempre 15/11/2026 para as telas
  hojeFixo: [async ({ page }, use) => {
    await page.clock.setFixedTime(new Date("2026-11-15T12:00:00-04:00"));
    await use();
  }, { auto: true }]
});

// a tela está pronta quando o menu foi montado e estilizado, e os dados pedidos apareceram.
// (não espera "a rede ficar parada": as telas buscam Bootstrap e ícones na internet, e isso oscila)
async function telaPronta(page, comDados) {
  await base.expect(page.locator("#appSidebar .active")).toBeVisible();
  await base.expect(page.locator("#appSidebar")).toHaveCSS("display", "flex");
  if (comDados) await base.expect(page.locator(comDados).first()).toBeVisible();
}

// clica em Excluir na linha e confirma na janela
async function excluir(linha) {
  await linha.getByRole("button", { name: "Excluir" }).click();
  await linha.page().getByRole("dialog").getByRole("button", { name: "Excluir" }).click();
}

module.exports = { test, telaPronta, excluir, expect: base.expect };
