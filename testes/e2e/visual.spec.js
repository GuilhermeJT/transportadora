// O padrão visual vale para todas as telas: largura toda, mesmas cores, nada cortado ou por baixo do menu.
const { test, expect, telaPronta } = require("./apoio/teste");

const PASTAS = ["viagem", "despesa", "abastecimento", "usuario", "veiculo", "fazenda", "empresa", "municipio"];
const PRINCIPAL = "rgb(11, 74, 85)";
const MENU = 210;

const corDeFundo = alvo => alvo.evaluate(e => getComputedStyle(e).backgroundColor);
const paginaNaoEstoura = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test.describe("listas", () => {
  // lançamentos com textos do tamanho dos maiores que aparecem no uso real
  async function encher(dados) {
    const nova = async (rota, corpo) => {
      await dados.api("POST", rota, corpo);
      return (await dados.api("GET", rota)).reduce((a, b) => (a.id > b.id ? a : b));
    };
    const empresa = await nova("/empresa", { cnpj: "22222222222222", nomeEmpresa: "POSTO E RESTAURANTE SERRAS" });
    await dados.viagem();
    for (let i = 0; i < 30; i++) {
      await dados.despesa({ empresa: { id: empresa.id }, valor: 12345.6, descricao: "SERVIÇO DE TROCA DE FREIOS DA TRAÇÃO E TROCA DAS CORREIAS DA HÉLICE" });
      await dados.abastecimento({ empresa: { id: empresa.id }, litros: 1196.31, valorUni: 6.29 });
    }
  }

  for (const pasta of PASTAS) {
    test(`${pasta}: largura toda, colunas certas e ações à vista`, async ({ page, dados }) => {
      await encher(dados);
      for (const [width, height] of [[1905, 920], [1366, 650]]) {
        await page.setViewportSize({ width, height });
        await page.goto(`/pages/${pasta}/listar_${pasta}.html`);
        await telaPronta(page, "#areaTabela tbody button");
        const area = page.locator("#areaTabela");
        const primeira = area.locator("tbody tr").first();
        await expect(primeira.getByRole("button", { name: "Editar" })).toBeInViewport({ ratio: 1 });
        await expect(primeira.getByRole("button", { name: "Excluir" })).toBeInViewport({ ratio: 1 });

        expect((await area.boundingBox()).width).toBeGreaterThan(width - MENU - 60);
        expect(await area.locator("thead th").count()).toBe(await primeira.locator("td").count());
        expect(await corDeFundo(area.locator("thead th").first())).toBe(PRINCIPAL);
        // só Viagens (15 colunas) pode rolar para o lado, e só no notebook
        if (pasta !== "viagem") expect(await area.evaluate(a => a.scrollWidth <= a.clientWidth)).toBe(true);
        expect(await paginaNaoEstoura(page)).toBe(true);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await expect.poll(() => paginaNaoEstoura(page)).toBe(true);
    });
  }

  for (const pasta of ["viagem", "despesa", "abastecimento"]) {
    test(`${pasta}: só o Filtrar é cheio, e filtrar volta a lista ao começo`, async ({ page, dados }) => {
      await encher(dados);
      await page.setViewportSize({ width: 1366, height: 650 });
      await page.goto(`/pages/${pasta}/listar_${pasta}.html`);
      await telaPronta(page, "#areaTabela tbody button");
      expect(await corDeFundo(page.locator("#btnFiltrar"))).toBe(PRINCIPAL);
      for (const id of ["#btnLimpar", "#btnPdf", "#btnExcel"]) expect(await corDeFundo(page.locator(id))).toBe("rgb(255, 255, 255)");
      const area = page.locator("#areaTabela");
      await area.evaluate(a => a.scrollTo(0, 99999));
      await page.fill("#dataInicio", "2026-11-01");
      await page.fill("#dataFim", "2026-11-30");
      await page.click("#btnFiltrar");
      await expect.poll(() => area.evaluate(a => a.scrollTop)).toBe(0);
    });
  }
});

test("lista curta termina na última linha, sem caixa vazia até o fim da tela", async ({ page, dados }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/pages/veiculo/listar_veiculo.html");
  await telaPronta(page, "#areaTabela tbody button");
  expect((await page.locator("#areaTabela").boundingBox()).height).toBeLessThan(120);
});

test("o título fica no mesmo lugar e tamanho em todas as telas", async ({ page }) => {
  const medidas = new Set();
  for (const tela of ["/index.html", "/pages/viagem/listar_viagem.html", "/pages/viagem/cadastro_viagem.html", "/pages/veiculo/listar_veiculo.html"]) {
    await page.goto(tela);
    await telaPronta(page);
    medidas.add(await page.locator("h1").evaluate(h => { const c = h.getBoundingClientRect(); return [c.x, c.y, c.height, getComputedStyle(h).fontSize].join(); }));
  }
  expect([...medidas]).toHaveLength(1);
});

test.describe("formulários", () => {
  for (const pasta of PASTAS) {
    for (const tipo of ["cadastro", "editar"]) {
      test(`${tipo} de ${pasta}: campos com nome, à vista e botão na cor do sistema`, async ({ page, dados, avisos }) => {
        const registro = pasta === "viagem" ? await dados.viagem() : pasta === "despesa" ? await dados.despesa()
          : pasta === "abastecimento" ? await dados.abastecimento() : (await dados.api("GET", `/${pasta}`))[0];
        for (const width of [1366, 390]) {
          await page.setViewportSize({ width, height: width === 390 ? 844 : 650 });
          await page.goto(`/pages/${pasta}/${tipo}_${pasta}.html${tipo === "editar" ? `?id=${registro.id}` : ""}`);
          await telaPronta(page);
          if (tipo === "editar") await expect(page.locator("form input:not([type=date])").first()).not.toHaveValue("");
          const campos = page.locator("form input, form select:not([aria-hidden])");
          expect(await campos.count()).toBeGreaterThan(0);
          const semNome = await campos.evaluateAll(cs => cs.filter(c => !c.labels.length || !c.labels[0].innerText.trim()).map(c => c.id));
          expect(semNome).toEqual([]);
          const botao = page.locator("button[type=submit]");
          expect(await corDeFundo(botao)).toBe(PRINCIPAL);
          expect(await paginaNaoEstoura(page)).toBe(true);
          expect(avisos).toEqual([]); // abrir a tela não mostra aviso nenhum
          if (width === 1366) {
            // ao lado do menu (não por baixo) e tudo cabe sem rolar a página
            expect((await page.locator("form").boundingBox()).x).toBeGreaterThan(MENU);
            await expect(botao).toBeInViewport({ ratio: 1 });
          }
        }
      });
    }
  }

  test("abastecimento: km e litros não aparecem como dinheiro", async ({ page }) => {
    for (const tipo of ["cadastro", "editar"]) {
      await page.goto(`/pages/abastecimento/${tipo}_abastecimento.html`);
      const unidade = id => page.locator(".input-group", { has: page.locator(id) }).locator(".input-group-text");
      await expect(unidade("#kmOdometro")).toHaveText("km");
      await expect(unidade("#litros")).toHaveText("L");
      await expect(unidade("#valorUni")).toHaveText("R$");
      await expect(unidade("#desconto")).toHaveText("R$");
    }
  });
});
