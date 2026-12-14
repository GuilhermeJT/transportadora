// Tudo que se escreve nas telas fica em maiúsculo, no campo e no banco.
const { test, expect, telaPronta } = require("./apoio/teste");
const fs = require("node:fs"), path = require("node:path");

const PAGES = path.join(__dirname, "../../transportadora-front/pages");
const TELAS = fs.readdirSync(PAGES, { withFileTypes: true }).filter(d => d.isDirectory())
  .flatMap(d => fs.readdirSync(path.join(PAGES, d.name)).map(f => `/pages/${d.name}/${f}`));

test("todo campo de texto de todas as telas escreve em maiúsculo", async ({ page }) => {
  let campos = 0;
  for (const tela of TELAS) {
    await page.goto(tela);
    await telaPronta(page);
    for (const campo of await page.locator("input[type=text]:visible, textarea:visible").all()) {
      await campo.focus();
      await page.keyboard.type("são joão 1ç");
      await expect(campo, `${tela} ${await campo.getAttribute("id")}`).toHaveValue("SÃO JOÃO 1Ç");
      await page.keyboard.press("Escape");
      campos++;
    }
  }
  expect(campos).toBeGreaterThan(30);
});

test("corrigir no meio do texto não joga o cursor para o fim, e salva em maiúsculo", async ({ page, dados }) => {
  await page.goto("/pages/veiculo/cadastro_veiculo.html");
  await page.locator("#modelo").pressSequentially("scaa r450");
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("ni"); // sca|a r450
  await expect(page.locator("#modelo")).toHaveValue("SCANIA R450");
  await page.fill("#placa", "abc-1d23");
  await page.selectOption("#tipo", "CAMINHAO");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/listar_veiculo/);
  expect((await dados.api("GET", "/veiculo")).map(v => [v.modelo, v.placa])).toContainEqual(["SCANIA R450", "ABC-1D23"]);
});

test("acento digitado em duas teclas (´ + a) não se perde", async ({ page }) => {
  await page.goto("/pages/usuario/cadastro_usuario.html");
  await page.focus("#nome");
  const teclado = await page.context().newCDPSession(page);
  await page.keyboard.type("jo");
  await teclado.send("Input.imeSetComposition", { text: "´", selectionStart: 1, selectionEnd: 1 });
  await teclado.send("Input.insertText", { text: "ã" });
  await page.keyboard.type("o");
  await expect(page.locator("#nome")).toHaveValue("JOÃO");
});
