// Campos que procuram nos cadastros: digitar filtra, e o id salvo é sempre o do nome que está escrito.
const { test, expect, telaPronta } = require("./apoio/teste");

const campo = (page, nome) => page.getByRole("combobox", { name: nome, exact: true });
const opcoes = page => page.getByRole("option");
const idEscolhido = (page, select) => page.locator(select).inputValue();
const abrir = async (page, tela) => { await page.goto(tela); await telaPronta(page); };
const CADASTRO = "/pages/viagem/cadastro_viagem.html";

const TELAS = {
  viagem: ["Responsável", "Transportadora", "Motorista", "Veículo", "Origem", "Destino", "Condição"],
  despesa: ["Veículo", "Motorista", "Empresa", "Condição"],
  abastecimento: ["Empresa", "Veículo", "Condição"],
  fazenda: ["Dono", "Município"]
};

for (const [pasta, nomes] of Object.entries(TELAS)) {
  test(`${pasta}: todos os campos de escolha procuram, e a lista aparece inteira na tela`, async ({ page, dados }) => {
    const id = pasta === "fazenda" ? dados.origem.id : (await dados[pasta]()).id;
    for (const tela of [`cadastro_${pasta}.html`, `editar_${pasta}.html?id=${id}`]) {
      for (const [width, height] of [[1366, 650], [390, 844]]) {
        await page.setViewportSize({ width, height });
        await abrir(page, `/pages/${pasta}/${tela}`);
        expect(await page.getByRole("combobox").count()).toBe(nomes.length);
        for (const nome of nomes) {
          if (tela.startsWith("editar")) await expect(campo(page, nome)).not.toHaveValue("");
          await campo(page, nome).click();
          await expect(opcoes(page).first()).toBeVisible();
          await expect(page.getByRole("listbox")).toBeInViewport({ ratio: 1 });
          await page.keyboard.press("Escape");
          await expect(page.getByRole("listbox")).toHaveCount(0);
        }
      }
    }
  });
}

test("digitar filtra sem acento, clicar escolhe e a viagem é salva com os cadastros certos", async ({ page, dados, avisos }) => {
  await abrir(page, CADASTRO);
  await campo(page, "Origem").click();
  await expect(opcoes(page)).toHaveText(["BOA VISTA", "SANTA FÉ"]);
  await campo(page, "Origem").fill("fe");
  await expect(opcoes(page)).toHaveText(["SANTA FÉ"]);
  await opcoes(page).first().click();
  await expect(campo(page, "Origem")).toHaveValue("SANTA FÉ");

  // só com o teclado: digita e Enter, ou digita e Tab
  for (const [nome, texto, tecla] of [["Responsável", "boi", "Enter"], ["Transportadora", "posto", "Tab"], ["Motorista", "ita", "Enter"],
    ["Veículo", "hsi0965", "Tab"], ["Destino", "boa", "Enter"], ["Condição", "pend", "Enter"]]) {
    await campo(page, nome).focus();
    await page.keyboard.type(texto);
    await page.keyboard.press(tecla);
  }
  expect(avisos).toEqual([]); // o Enter da escolha não envia o formulário
  await page.fill("#quantidadeAnimais", "10");
  await page.fill("#dataViagem", "2026-11-05");
  await page.fill("#dataDesembarque", "2026-11-06");
  await page.fill("#kmPercorrido", "100");
  await page.fill("#valorPorKm", "10");
  await page.fill("#valorPedagios", "0");
  await page.fill("#adiantamento", "0");
  await page.click("button[type=submit]");
  await expect.poll(() => avisos).toEqual(["Viagem cadastrada com sucesso!"]);
  const [v] = await dados.api("GET", "/viagem");
  expect([v.responsavel.id, v.transportadora.id, v.motorista.id, v.veiculo.id, v.origem.id, v.destino.id, v.condicao.id])
    .toEqual([dados.cliente.id, dados.empresa.id, dados.itamar.id, dados.veiculo.id, dados.origem.id, dados.destino.id, dados.pendente.id]);
});

test("setas andam na lista e Esc desiste sem mudar a escolha", async ({ page, dados }) => {
  await abrir(page, CADASTRO);
  const c = campo(page, "Responsável");
  await c.focus();
  await page.keyboard.press("ArrowDown"); // abre no primeiro
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(c).toHaveValue("ITAMAR");
  await c.fill("cliente");
  await page.keyboard.press("Escape");
  await expect(c).toHaveValue("ITAMAR");
  expect(await idEscolhido(page, "#selectResponsavel")).toBe(String(dados.itamar.id));
});

test("sair do campo: o que está escrito é sempre o que vai ser salvo", async ({ page, dados }) => {
  await abrir(page, CADASTRO);
  const c = campo(page, "Responsável");
  const sair = () => page.locator("h1").click();
  await c.click();
  await c.fill("xyz");
  await expect(opcoes(page)).toHaveCount(0);
  await expect(page.getByText("Nenhum cadastro com “xyz”")).toBeVisible();
  await page.keyboard.press("Enter");
  await sair();
  await expect(c).toHaveValue("");
  expect(await idEscolhido(page, "#selectResponsavel")).toBe("");

  await c.fill("itamar"); // nome completo, sem clicar na lista
  await sair();
  await expect(c).toHaveValue("ITAMAR");
  expect(await idEscolhido(page, "#selectResponsavel")).toBe(String(dados.itamar.id));

  await c.fill("i"); // serve para mais de um: fica o que já estava
  await sair();
  await expect(c).toHaveValue("ITAMAR");

  await c.fill(""); // apagar tira a escolha
  await sair();
  expect(await idEscolhido(page, "#selectResponsavel")).toBe("");
});

test("editar: abre com tudo preenchido e troca só o campo mexido", async ({ page, dados, avisos }) => {
  const v = await dados.viagem();
  await abrir(page, `/pages/viagem/editar_viagem.html?id=${v.id}`);
  await expect(campo(page, "Responsável")).toHaveValue("CLIENTE BOI GORDO");
  await expect(campo(page, "Condição")).toHaveValue("PENDENTE");
  await campo(page, "Condição").click();
  await expect(page.getByRole("option", { selected: true })).toHaveText("PENDENTE");
  await page.getByRole("option", { name: "PAGO" }).click();
  await page.click("button[type=submit]");
  await expect.poll(() => avisos.length).toBe(1);
  const depois = await dados.api("GET", `/viagem/${v.id}`);
  expect(depois.condicao.id).toBe(dados.pago.id);
  for (const k of ["responsavel", "transportadora", "motorista", "veiculo", "origem", "destino"]) expect(depois[k].id).toBe(v[k].id);
});

test("nomes repetidos mostram algo a mais para diferenciar", async ({ page, dados }) => {
  const corumba = await (async () => {
    await dados.api("POST", "/municipio", { nome: "CORUMBÁ ", estado: "MS" });
    return (await dados.api("GET", "/municipio")).find(m => m.nome.trim() === "CORUMBÁ");
  })();
  await dados.api("POST", "/fazenda", { nome_fazenda: "SANTA FÉ ", dono: { id: dados.itamar.id }, municipio: { id: corumba.id } });
  await dados.api("POST", "/empresa", { cnpj: "22222222222222", nomeEmpresa: "POSTO TESTE" });
  const nova = (await dados.api("GET", "/fazenda")).find(f => f.municipio.id === corumba.id);
  await abrir(page, CADASTRO);
  await campo(page, "Origem").click();
  await expect(opcoes(page)).toHaveText(["BOA VISTA", "SANTA FÉ (Anastácio, CLIENTE BOI GORDO)", "SANTA FÉ (CORUMBÁ, ITAMAR)"]);
  await opcoes(page).nth(2).click();
  await expect(campo(page, "Origem")).toHaveValue("SANTA FÉ (CORUMBÁ, ITAMAR)");
  expect(await idEscolhido(page, "#selectOrigem")).toBe(String(nova.id));
  await campo(page, "Transportadora").click();
  await expect(opcoes(page)).toHaveText(["POSTO TESTE (11111111111111)", "POSTO TESTE (22222222222222)"]);
});

test("nome com sinais de HTML aparece como texto", async ({ page, dados }) => {
  await dados.api("POST", "/usuario", { nome: "<b>ZÉ</b> & FILHOS" });
  await abrir(page, CADASTRO);
  await campo(page, "Responsável").click();
  await campo(page, "Responsável").fill("ze");
  await expect(opcoes(page)).toHaveText(["<b>ZÉ</b> & FILHOS"]);
});

test.describe("filtros das listas", () => {
  const LISTAS = {
    viagem: { "Responsável": ["CLIENTE BOI GORDO", "ZÉ DA FAZENDA"], Motorista: ["ITAMAR"], Placa: ["HSI-0965"] },
    despesa: { Motorista: ["ITAMAR"], Placa: ["HSI-0965"] },
    abastecimento: { Placa: ["HSI-0965"] }
  };
  const lancar = async dados => {
    await dados.api("POST", "/usuario", { nome: "ZÉ DA FAZENDA " });
    await dados.api("POST", "/usuario", { nome: "NUNCA USADO" });
    const ze = (await dados.api("GET", "/usuario")).find(p => p.nome.startsWith("ZÉ"));
    await dados.viagem();
    await dados.viagem();
    await dados.viagem({ responsavel: { id: ze.id } });
    await dados.despesa();
    await dados.abastecimento();
  };
  const linhas = page => page.locator("#areaTabela tbody tr");
  const novembro = async page => {
    await page.fill("#dataInicio", "2026-11-01");
    await page.fill("#dataFim", "2026-11-30");
  };

  for (const [pasta, campos] of Object.entries(LISTAS)) {
    test(`${pasta}: mostra só quem já tem lançamento, com a lista inteira na tela`, async ({ page, dados }) => {
      await lancar(dados);
      for (const [width, height] of [[1905, 920], [1366, 650], [390, 1400]]) {
        await page.setViewportSize({ width, height });
        await abrir(page, `/pages/${pasta}/listar_${pasta}.html`);
        await expect(linhas(page).first().getByRole("button", { name: "Editar" })).toBeAttached();
        for (const [nome, itens] of Object.entries(campos)) {
          await campo(page, nome).click();
          await expect(opcoes(page)).toHaveText(itens);
          await expect(page.getByRole("listbox")).toBeInViewport({ ratio: 1 });
          expect((await opcoes(page).first().boundingBox()).height).toBeLessThan(40); // nome numa linha só
          await page.keyboard.press("Escape");
        }
        // no monitor, campos e botões ficam numa linha só
        if (width === 1905) {
          const meio = async id => { const c = await page.locator(id).boundingBox(); return Math.round(c.y + c.height / 2); };
          for (const id of ["#btnFiltrar", "#btnExcel"]) expect(await meio(id)).toBe(await meio("#filtroPlaca"));
        }
      }
    });
  }

  test("digita, Enter escolhe, Enter de novo filtra", async ({ page, dados }) => {
    await lancar(dados);
    await abrir(page, "/pages/viagem/listar_viagem.html");
    await expect(linhas(page)).toHaveCount(3);
    await novembro(page);
    await campo(page, "Responsável").focus();
    await page.keyboard.type("ze faz");
    await page.keyboard.press("Enter");
    await expect(campo(page, "Responsável")).toHaveValue("ZÉ DA FAZENDA");
    await expect(linhas(page)).toHaveCount(3);
    await page.keyboard.press("Enter");
    await expect(linhas(page)).toHaveCount(1);
    await page.click("#btnLimpar");
    await expect(campo(page, "Responsável")).toHaveValue("");
    await expect(linhas(page)).toHaveCount(3);
  });

  test("pedaço do nome continua valendo como filtro", async ({ page, dados }) => {
    await lancar(dados);
    await abrir(page, "/pages/viagem/listar_viagem.html");
    await expect(linhas(page)).toHaveCount(3);
    await novembro(page);
    await campo(page, "Responsável").fill("d"); // está nos dois nomes: fica como foi digitado
    await page.click("#btnFiltrar");
    await expect(campo(page, "Responsável")).toHaveValue("d");
    await expect(linhas(page)).toHaveCount(3);
    await campo(page, "Responsável").fill("xyz");
    await expect(page.getByText("Nenhum lançamento com “xyz”")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(linhas(page)).toHaveCount(1);
    await expect(linhas(page)).toContainText("Nenhuma viagem no intervalo");
  });
});
