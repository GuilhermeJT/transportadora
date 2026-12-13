const { test } = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

// backend falso: devolve a lista conforme o endpoint e anota as chamadas
function backend({ viagens = [], despesas = [], abastecimentos = [], ok = true }) {
  const chamadas = [];
  const fetchFalso = async url => {
    chamadas.push(url);
    const corpo = url.includes("/viagem/") ? viagens : url.includes("/despesa/") ? despesas : abastecimentos;
    return { ok, json: async () => corpo };
  };
  return { fetchFalso, chamadas };
}

test("lucro = viagens - abastecimentos - despesas - 10% do motorista", async () => {
  const { fetchFalso } = backend({
    viagens: [{ total: 10000 }, { total: 5000.5 }],
    despesas: [{ valor: 1200.25 }, { valor: 300 }],
    abastecimentos: [{ total: 4000 }]
  });
  const r = await carregar("dashboard.js", fetchFalso).calcularResumoDoMes(2026, 10);
  assert.equal(r.totalViagens.toFixed(2), "15000.50");
  assert.equal(r.totalDespesas.toFixed(2), "1500.25");
  assert.equal(r.totalAbastecimentos.toFixed(2), "4000.00");
  assert.equal(r.motorista.toFixed(2), "1500.05");
  assert.equal(r.lucro.toFixed(2), "8000.20");
  assert.deepEqual([r.qtdViagens, r.qtdDespesas, r.qtdAbastecimentos], [2, 2, 1]);
});

test("lucro fica negativo quando gasta mais do que fatura", async () => {
  const { fetchFalso } = backend({ viagens: [{ total: 1000 }], despesas: [{ valor: 2000 }] });
  const r = await carregar("dashboard.js", fetchFalso).calcularResumoDoMes(2026, 10);
  assert.equal(r.lucro, -1100);
});

test("mês vazio e valores nulos contam como zero", async () => {
  const vazio = await carregar("dashboard.js", backend({}).fetchFalso).calcularResumoDoMes(2026, 10);
  assert.deepEqual([vazio.totalViagens, vazio.motorista, vazio.lucro], [0, 0, 0]);
  const nulos = await carregar("dashboard.js", backend({ viagens: [{ total: null }, { total: 100 }] }).fetchFalso).calcularResumoDoMes(2026, 10);
  assert.equal(nulos.lucro, 90);
});

test("pede ao backend só o mês escolhido, nos três endpoints", async () => {
  const { fetchFalso, chamadas } = backend({});
  await carregar("dashboard.js", fetchFalso).calcularResumoDoMes(2026, 10);
  assert.equal(chamadas.length, 3);
  for (const url of chamadas) assert.ok(url.endsWith("/filtro?inicio=2026-11-01&fim=2026-11-30"), url);
});

test("erro no backend não vira resumo zerado", async () => {
  const { fetchFalso } = backend({ ok: false });
  await assert.rejects(() => carregar("dashboard.js", fetchFalso).calcularResumoDoMes(2026, 10), /Erro ao buscar/);
});

test("primeiro e último dia de cada mês, inclusive fevereiro bissexto", () => {
  const d = carregar("dashboard.js");
  const fim = (ano, mes) => d.intervaloDoMes(ano, mes).fim;
  assert.equal(d.intervaloDoMes(2026, 0).inicio, "2026-01-01");
  assert.equal(fim(2026, 1), "2026-02-28");
  assert.equal(fim(2028, 1), "2028-02-29");
  assert.equal(fim(2026, 3), "2026-04-30");
  assert.equal(fim(2026, 11), "2026-12-31");
});

test("mês da data de embarque", () => {
  const d = carregar("dashboard.js");
  assert.equal(JSON.stringify(d.mesDaDataBR("05/11/2026")), JSON.stringify({ ano: 2026, mes: 10 }));
  assert.equal(d.mesDaDataBR(null), null);
  assert.equal(d.mesDaDataBR("2026-11-05"), null);
});

test("nome do mês no arquivo sai sem acento", () => {
  const d = carregar("dashboard.js");
  assert.equal(d.mesParaArquivo(2), "MARCO");
  assert.equal(d.mesParaArquivo(10), "NOVEMBRO");
});

test("dinheiro no padrão brasileiro", () => {
  const d = carregar("dashboard.js");
  assert.equal(d.formatarBRLDash(1234567.8), "1.234.567,80");
  assert.equal(d.formatarBRLDash(null), "0,00");
});
