const { test } = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const procurar = (nomes, busca) =>
  Array.from(carregar("lista-busca.js").procurarOpcoes(nomes.map(nome => ({ nome })), busca), o => o.nome);

test("sem digitar nada, vem tudo em ordem alfabética (acento não atrapalha a ordem)", () => {
  assert.deepEqual(procurar(["ZECA", "Água Boa", "CAIMAN", "ÉDEN", "DIPECAR"], ""), ["Água Boa", "CAIMAN", "DIPECAR", "ÉDEN", "ZECA"]);
});

test("acha sem acento, em minúscula e por qualquer pedaço do nome", () => {
  const nomes = ["SÃO JOÃO", "SANTA FÉ", "DOIS IRMÃO"];
  assert.deepEqual(procurar(nomes, "sao joao"), ["SÃO JOÃO"]);
  assert.deepEqual(procurar(nomes, "irmao"), ["DOIS IRMÃO"]);
  assert.deepEqual(procurar(nomes, "FÉ"), ["SANTA FÉ"]);
});

test("várias palavras valem em qualquer ordem, e todas precisam aparecer", () => {
  const nomes = ["POSTO SAN MARTIN", "POSTO BR 262", "SAN MARTINS(PARCERIA)"];
  assert.deepEqual(procurar(nomes, "martin posto"), ["POSTO SAN MARTIN"]);
  assert.deepEqual(procurar(nomes, "posto xyz"), []);
});

test("placa e nome com ponto são achados sem a pontuação", () => {
  assert.deepEqual(procurar(["FH 400 - HSI-0965", "CARRETA - BAN-2G55"], "hsi0965"), ["FH 400 - HSI-0965"]);
  assert.deepEqual(procurar(["FH 400 - HSI-0965", "CARRETA - BAN-2G55"], "ban-2"), ["CARRETA - BAN-2G55"]);
  assert.deepEqual(procurar(["N.S. APARECIDA"], "ns apar"), ["N.S. APARECIDA"]);
});

test("quem começa com o que foi digitado vem primeiro", () => {
  assert.deepEqual(procurar(["AGRO PEDRO", "SÃO PEDRO", "PEDRO"], "ped"), ["PEDRO", "AGRO PEDRO", "SÃO PEDRO"]);
});
