const { test } = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

for (const arquivo of ["viagem.js", "despesa.js", "abastecimento.js"]) {
  test(`${arquivo}: dinheiro no padrão brasileiro`, () => {
    const { formatarBRL } = carregar(arquivo);
    assert.equal(formatarBRL(2550), "2.550,00");
    assert.equal(formatarBRL("1234.5"), "1.234,50");
    assert.equal(formatarBRL(undefined), "0,00");
  });

  test(`${arquivo}: selo verde para pago e amarelo para pendente`, () => {
    const { badgeCondicao } = carregar(arquivo);
    assert.match(badgeCondicao({ status: "PAGO" }), /bg-success.*PAGO/);
    assert.match(badgeCondicao({ status: "PENDENTE" }), /bg-warning.*PENDENTE/);
    assert.match(badgeCondicao(null), /bg-secondary/);
  });
}

test("data da despesa aparece como dia/mês/ano", () => {
  const { isoToBR } = carregar("despesa.js");
  assert.equal(isoToBR("2026-11-05"), "05/11/2026");
  assert.equal(isoToBR(null), "");
});

test("km aparece com vírgula só quando é quebrado", () => {
  const { formatarKm } = carregar("viagem.js");
  assert.equal(formatarKm(250.5), "250,5");
  assert.equal(formatarKm(250.0), "250");
  assert.equal(formatarKm(1200), "1200");
  assert.equal(formatarKm(null), "");
});
