// Tipo do veículo (caminhão ou carreta) e placa sem repetir.
const { test, expect, telaPronta } = require("./apoio/teste");

const opcoes = page => page.getByRole("option");

test("cadastra com o tipo, e a carreta só aparece nas despesas", async ({ page, dados }) => {
  await page.goto("/pages/veiculo/cadastro_veiculo.html");
  await telaPronta(page);
  await page.fill("#modelo", "carreta");
  await page.fill("#placa", "ban2g55");
  await page.click("button[type=submit]"); // sem o tipo não salva
  await expect(page).toHaveURL(/cadastro_veiculo/);
  expect(await dados.api("GET", "/veiculo")).toHaveLength(1);
  await page.getByRole("combobox", { name: "Tipo" }).click();
  await expect(opcoes(page)).toHaveText(["Caminhão", "Carreta"]);
  await opcoes(page).nth(1).click();
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_veiculo/);
  const linha = page.locator("#tabelaVeiculos tr").filter({ hasText: "BAN-2G55" });
  await expect(linha).toContainText("Carreta");

  for (const [tela, nomes] of [["viagem", ["FH 400 - HSI-0965"]], ["abastecimento", ["FH 400 - HSI-0965"]], ["despesa", ["CARRETA - BAN-2G55", "FH 400 - HSI-0965"]]]) {
    const registro = await dados[tela]();
    for (const url of [`cadastro_${tela}.html`, `editar_${tela}.html?id=${registro.id}`]) {
      await page.goto(`/pages/${tela}/${url}`);
      await telaPronta(page);
      if (url.startsWith("editar")) await expect(page.getByRole("combobox", { name: "Veículo" })).toHaveValue("FH 400 - HSI-0965");
      await page.getByRole("combobox", { name: "Veículo" }).click();
      await expect(opcoes(page)).toHaveText(nomes);
    }
  }
});

test("editar mostra o tipo e avisa quando não pode virar carreta", async ({ page, dados }) => {
  await dados.viagem();
  await page.goto(`/pages/veiculo/editar_veiculo.html?id=${dados.veiculo.id}`);
  const tipo = page.getByRole("combobox", { name: "Tipo" });
  await expect(tipo).toHaveValue("Caminhão");
  await tipo.click();
  await page.getByRole("option", { name: "Carreta" }).click();
  await page.click("button[type=submit]");
  await expect(page.locator(".aviso")).toContainText("tem frete ou abastecimento");
  expect((await dados.api("GET", `/veiculo/${dados.veiculo.id}`)).tipo).toBe("CAMINHAO");
});

test("placa repetida: avisa qual é e não grava", async ({ page, dados }) => {
  await page.goto("/pages/veiculo/cadastro_veiculo.html");
  await telaPronta(page);
  await page.fill("#modelo", "outro");
  await page.fill("#placa", "hsi0965");
  await page.selectOption("#tipo", "CAMINHAO");
  await page.click("button[type=submit]");
  await expect(page.locator(".aviso")).toHaveText("Já existe um veículo com a placa HSI-0965.");
  expect(await dados.api("GET", "/veiculo")).toHaveLength(1);
});
