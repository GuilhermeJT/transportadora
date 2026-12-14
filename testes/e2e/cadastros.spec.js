const { test, excluir, expect } = require("./apoio/teste");

const TELAS = [
  { pasta: "usuario", api: "/usuario", campos: { nome: "MARIA" }, edicao: ["nome", "MARIA SILVA"], tabela: "#tabelaUsuarios" },
  { pasta: "veiculo", api: "/veiculo", campos: { modelo: "SCANIA", placa: "XYZ-9999" }, escolhas: { tipo: "CAMINHAO" }, edicao: ["modelo", "SCANIA R450"], tabela: "#tabelaVeiculos" },
  { pasta: "empresa", api: "/empresa", campos: { cnpj: "22222222222222", nomeEmpresa: "OFICINA" }, edicao: ["nomeEmpresa", "OFICINA CENTRAL"], tabela: "#tabelaEmpresas" },
  { pasta: "municipio", api: "/municipio", campos: { nome: "AQUIDAUANA", estado: "MS" }, edicao: ["nome", "MIRANDA"], tabela: "#tabelaMunicipios" }
];

for (const t of TELAS) {
  test(`${t.pasta}: cadastra, edita e exclui pela tela`, async ({ page, dados, avisos }) => {
    const antes = (await dados.api("GET", t.api)).length;
    await page.goto(`/pages/${t.pasta}/cadastro_${t.pasta}.html`);
    for (const [campo, valor] of Object.entries(t.campos)) await page.fill(`#${campo}`, valor);
    for (const [campo, valor] of Object.entries(t.escolhas ?? {})) await page.selectOption(`#${campo}`, valor);
    await page.click("button[type=submit]");
    await expect.poll(() => avisos.join()).toMatch(/sucesso/);

    await page.goto(`/pages/${t.pasta}/listar_${t.pasta}.html`);
    const [campo, novoValor] = t.edicao;
    await page.locator(`${t.tabela} tr`).filter({ hasText: t.campos[campo] }).getByRole("button", { name: "Editar" }).click();
    await expect(page.locator(`#${campo}`)).toHaveValue(t.campos[campo]);
    await page.fill(`#${campo}`, novoValor);
    await page.click("button[type=submit]");
    await expect(page).toHaveURL(new RegExp(`listar_${t.pasta}`));

    const linha = page.locator(`${t.tabela} tr`).filter({ hasText: novoValor });
    await expect(linha).toHaveCount(1);
    await excluir(linha);
    await expect(linha).toHaveCount(0);
    expect(await dados.api("GET", t.api)).toHaveLength(antes);
  });
}

test("fazenda: cadastra com dono e município e edita sem perdê-los", async ({ page, dados }) => {
  await page.goto("/pages/fazenda/cadastro_fazenda.html");
  await page.waitForLoadState("networkidle");
  await page.fill("#nome", "SÃO JOSÉ");
  await page.selectOption("#selectDono", { label: "CLIENTE BOI GORDO" });
  await page.selectOption("#selectMuni", { label: "Anastácio" });
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_fazenda/);

  await page.locator("#tabelaFazendas tr").filter({ hasText: "SÃO JOSÉ" }).getByRole("button", { name: "Editar" }).click();
  await expect(page.locator("#nome")).toHaveValue("SÃO JOSÉ");
  await expect(page.locator("#selectDono")).toHaveValue(String(dados.cliente.id));
  await page.fill("#nome", "SÃO JOÃO");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_fazenda/);
  const linha = page.locator("#tabelaFazendas tr").filter({ hasText: "SÃO JOÃO" });
  await expect(linha).toContainText("CLIENTE BOI GORDO");
  await expect(linha).toContainText("Anastácio");
});

test("editar fazenda não mistura com a pessoa que tem o mesmo número", async ({ page, dados, avisos }) => {
  // a resposta da pessoa chega atrasada, depois de a fazenda já estar na tela
  await page.route(`http://localhost:8080/usuario/${dados.origem.id}`, async rota => {
    await new Promise(r => setTimeout(r, 800));
    await rota.fulfill({ json: { id: dados.origem.id, nome: "OUTRA PESSOA" }, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.goto(`/pages/fazenda/editar_fazenda.html?id=${dados.origem.id}`);
  await page.waitForTimeout(1500);
  await expect(page.locator("#nome")).toHaveValue("SANTA FÉ");
  expect(avisos).toEqual([]);
});

test("cadastro em uso não é excluído e a tela avisa", async ({ page, dados, avisos }) => {
  await dados.viagem();
  await page.goto("/pages/veiculo/listar_veiculo.html");
  await excluir(page.locator("#areaTabela tbody tr").first());
  await expect.poll(() => avisos.join()).toMatch(/Erro ao excluir/);
  expect(await dados.api("GET", "/veiculo")).toHaveLength(1);
});
