// ===================== DASHBOARD =====================
// Busca viagens, despesas e abastecimentos do mês escolhido direto do banco (via backend)
// e mostra: Viagens − Abastecimentos − Despesas − Motorista (10%) = Lucro.

const API_URL_DASH = "http://localhost:8080";
const PERCENTUAL_MOTORISTA = 0.10;   // o motorista ganha 10% do total das viagens
const LOGO_DASH_URL = "/img/logo-itamar.jpg";

const NOMES_MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
];

const DASH_CORES = {
  principal: "#0b4a55",
  destaque: "#1a808c",
  negativo: "#b3261e",
  fundo: "#e8f2f3",
  linha: "#c8d6d8",
  texto: "#222222",
  cinza: "#5f5f5f"
};

// mês mostrado na tela (começa no mês atual)
const hojeDash = new Date();
let anoSelecionado = hojeDash.getFullYear();
let mesSelecionado = hojeDash.getMonth();   // 0 = janeiro

// últimos valores calculados (usados para gerar a imagem)
let resumoAtual = null;

// ---------- utilitários ----------
function formatarBRLDash(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function doisDigitos(n) {
  return String(n).padStart(2, "0");
}

function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// primeiro e último dia do mês no formato yyyy-mm-dd (o que o backend espera)
function intervaloDoMes(ano, mes) {
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  return {
    inicio: `${ano}-${doisDigitos(mes + 1)}-01`,
    fim: `${ano}-${doisDigitos(mes + 1)}-${doisDigitos(ultimoDia)}`
  };
}

// "dd/MM/yyyy" -> { ano, mes } (mes 0-11)
function mesDaDataBR(dataBR) {
  if (!dataBR) return null;
  const partes = String(dataBR).split("/");
  if (partes.length !== 3) return null;
  return { ano: Number(partes[2]), mes: Number(partes[1]) - 1 };
}

// nome do mês sem acento e em maiúsculas, para nome de arquivo (ex.: MARCO)
function mesParaArquivo(mes) {
  return NOMES_MESES[mes].normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
}

async function buscarJSON(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Erro ao buscar ${url}`);
  return resp.json();
}

function carregarImagem(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function mostrarErroDash(mensagem) {
  const caixa = document.getElementById("dashErro");
  if (!caixa) return;
  caixa.textContent = mensagem || "";
  caixa.style.display = mensagem ? "" : "none";
}

// ---------- cálculo do mês ----------
async function calcularResumoDoMes(ano, mes) {
  const { inicio, fim } = intervaloDoMes(ano, mes);
  const params = new URLSearchParams({ inicio, fim }).toString();

  const [viagens, despesas, abastecimentos] = await Promise.all([
    buscarJSON(`${API_URL_DASH}/viagem/filtro?${params}`),
    buscarJSON(`${API_URL_DASH}/despesa/filtro?${params}`),
    buscarJSON(`${API_URL_DASH}/abastecimento/filtro?${params}`)
  ]);

  const totalViagens = viagens.reduce((s, v) => s + Number(v.total || 0), 0);
  const totalDespesas = despesas.reduce((s, d) => s + Number(d.valor || 0), 0);
  const totalAbastecimentos = abastecimentos.reduce((s, a) => s + Number(a.total || 0), 0);
  const motorista = totalViagens * PERCENTUAL_MOTORISTA;
  const lucro = totalViagens - totalAbastecimentos - totalDespesas - motorista;

  return {
    ano, mes,
    totalViagens, totalDespesas, totalAbastecimentos, motorista, lucro,
    qtdViagens: viagens.length,
    qtdDespesas: despesas.length,
    qtdAbastecimentos: abastecimentos.length
  };
}

function plural(qtd, singular, pluralTexto) {
  return `${qtd} ${qtd === 1 ? singular : pluralTexto}`;
}

function mostrarResumo(r) {
  document.getElementById("valorViagens").textContent = `R$ ${formatarBRLDash(r.totalViagens)}`;
  document.getElementById("valorAbastecimentos").textContent = `R$ ${formatarBRLDash(r.totalAbastecimentos)}`;
  document.getElementById("valorDespesas").textContent = `R$ ${formatarBRLDash(r.totalDespesas)}`;
  document.getElementById("valorMotorista").textContent = `R$ ${formatarBRLDash(r.motorista)}`;

  const sinal = r.lucro < 0 ? "- " : "";
  document.getElementById("valorLucro").textContent = `${sinal}R$ ${formatarBRLDash(Math.abs(r.lucro))}`;

  document.getElementById("subViagens").textContent = plural(r.qtdViagens, "viagem", "viagens");
  document.getElementById("subAbastecimentos").textContent = plural(r.qtdAbastecimentos, "abastecimento", "abastecimentos");
  document.getElementById("subDespesas").textContent = plural(r.qtdDespesas, "despesa", "despesas");

  const percentual = r.totalViagens > 0 ? (r.lucro / r.totalViagens) * 100 : 0;
  document.getElementById("subLucro").textContent = r.totalViagens > 0
    ? `${percentual.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do faturamento`
    : "sem viagens no mês";

  document.getElementById("cardLucro").classList.toggle("negativo", r.lucro < 0);
}

function atualizarTextoDoMes() {
  document.getElementById("mesAtualTexto").textContent = `${capitalizar(NOMES_MESES[mesSelecionado])} ${anoSelecionado}`;
  document.getElementById("inputMes").value = `${anoSelecionado}-${doisDigitos(mesSelecionado + 1)}`;
}

async function carregarDashboard() {
  atualizarTextoDoMes();
  const cards = document.querySelector(".dash-cards");
  cards.classList.add("dash-carregando");
  mostrarErroDash("");

  const [ano, mes] = [anoSelecionado, mesSelecionado];
  const trocouDeMes = () => ano !== anoSelecionado || mes !== mesSelecionado; // a resposta chegou atrasada
  resumoAtual = null;

  try {
    const resumo = await calcularResumoDoMes(ano, mes);
    if (trocouDeMes()) return;
    resumoAtual = resumo;
    mostrarResumo(resumoAtual);
  } catch (error) {
    if (trocouDeMes()) return;
    console.error("Erro:", error);
    resumoAtual = null;
    mostrarErroDash("Não foi possível carregar os dados do dashboard. Verifique se o sistema (backend) está rodando.");
  } finally {
    if (!trocouDeMes()) cards.classList.remove("dash-carregando");
  }
}

function trocarMes(deslocamento) {
  const data = new Date(anoSelecionado, mesSelecionado + deslocamento, 1);
  anoSelecionado = data.getFullYear();
  mesSelecionado = data.getMonth();
  carregarDashboard();
}

// ---------- imagem para compartilhar ----------
window.gerarImagemFaturamento = async function () {
  if (!resumoAtual) {
    avisar("Os dados do mês ainda não foram carregados.", "atencao");
    return;
  }
  const r = resumoAtual;

  const escala = 2;                 // dobra a resolução para a imagem ficar nítida
  const largura = 760;
  const altura = 640;
  const canvas = document.createElement("canvas");
  canvas.width = largura * escala;
  canvas.height = altura * escala;
  const ctx = canvas.getContext("2d");
  ctx.scale(escala, escala);

  const fonte = (peso, tamanho) => `${peso} ${tamanho}px "Helvetica Neue", Arial, sans-serif`;
  const margem = 40;

  // fundo
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);

  // cabeçalho
  const alturaCab = 150;
  ctx.fillStyle = DASH_CORES.principal;
  ctx.fillRect(0, 0, largura, alturaCab);

  try {
    const logo = await carregarImagem(LOGO_DASH_URL);
    const logoA = 100;
    const logoL = logoA * (logo.width / logo.height);
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, margem - 8, 25 - 8, logoL + 16, logoA + 16, 10);
    ctx.fill();
    ctx.drawImage(logo, margem, 25, logoL, logoA);
  } catch (e) {
    console.warn("Não foi possível carregar a logo:", e);
  }

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "right";
  ctx.font = fonte("bold", 34);
  ctx.fillText("FATURAMENTO", largura - margem, 72);
  ctx.font = fonte("normal", 22);
  ctx.fillStyle = "#cfe3e5";
  ctx.fillText(`${capitalizar(NOMES_MESES[r.mes])} de ${r.ano}`, largura - margem, 108);

  // linhas (um embaixo do outro, na mesma ordem dos cartões)
  const linhas = [
    { rotulo: "Viagens", valor: `R$ ${formatarBRLDash(r.totalViagens)}`, cor: DASH_CORES.texto, negrito: true },
    { rotulo: "Abastecimentos", valor: `- R$ ${formatarBRLDash(r.totalAbastecimentos)}`, cor: DASH_CORES.negativo },
    { rotulo: "Despesas", valor: `- R$ ${formatarBRLDash(r.totalDespesas)}`, cor: DASH_CORES.negativo },
    { rotulo: "Motorista (Itamar 10%)", valor: `- R$ ${formatarBRLDash(r.motorista)}`, cor: DASH_CORES.negativo }
  ];

  let y = alturaCab + 30;
  const alturaLinha = 72;
  linhas.forEach((l, i) => {
    ctx.textAlign = "left";
    ctx.fillStyle = DASH_CORES.texto;
    ctx.font = fonte("normal", 26);
    ctx.fillText(l.rotulo, margem, y + 44);

    ctx.textAlign = "right";
    ctx.fillStyle = l.cor;
    ctx.font = fonte(l.negrito ? "bold" : "normal", 26);
    ctx.fillText(l.valor, largura - margem, y + 44);

    if (i < linhas.length - 1) {
      ctx.strokeStyle = DASH_CORES.linha;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(margem, y + alturaLinha);
      ctx.lineTo(largura - margem, y + alturaLinha);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    y += alturaLinha;
  });

  // quadro do lucro (vermelho se negativo)
  const yLucro = y + 16;
  const alturaLucro = 84;
  ctx.fillStyle = r.lucro < 0 ? DASH_CORES.negativo : DASH_CORES.principal;
  roundRect(ctx, margem - 10, yLucro, largura - (margem - 10) * 2, alturaLucro, 14);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = fonte("bold", 30);
  ctx.textAlign = "left";
  ctx.fillText("LUCRO", margem + 14, yLucro + 54);
  ctx.textAlign = "right";
  const sinal = r.lucro < 0 ? "- " : "";
  ctx.fillText(`${sinal}R$ ${formatarBRLDash(Math.abs(r.lucro))}`, largura - margem - 14, yLucro + 54);

  // rodapé
  ctx.fillStyle = DASH_CORES.principal;
  ctx.fillRect(0, altura - 34, largura, 34);
  ctx.fillStyle = "#ffffff";
  ctx.font = fonte("normal", 15);
  ctx.textAlign = "center";
  ctx.fillText("Itamar Transporte de Bovinos  ·  Anastácio/MS", largura / 2, altura - 12);

  // baixa o arquivo
  const link = document.createElement("a");
  link.download = `FATURAMENTO_${mesParaArquivo(r.mes)}.png`;
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  link.remove();
};

// retângulo com cantos arredondados no canvas
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ---------- relatório de faturamento (PDF) ----------
// faturamento de cada mês = soma do total das viagens (mês da data de embarque)
let faturamentoPorMes = [];   // [{ ano, mes, total }] em ordem cronológica

async function abrirRelatorioFaturamento() {
  try {
    const viagens = await buscarJSON(`${API_URL_DASH}/viagem`);
    const mapa = new Map();
    viagens.forEach(v => {
      const m = mesDaDataBR(v.dataEmbarque);
      if (!m) return;
      const chave = `${m.ano}-${doisDigitos(m.mes + 1)}`;
      if (!mapa.has(chave)) mapa.set(chave, { ano: m.ano, mes: m.mes, total: 0 });
      mapa.get(chave).total += Number(v.total || 0);
    });
    faturamentoPorMes = [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(e => e[1]);
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar os meses. Verifique se o sistema (backend) está rodando.", "erro");
    return;
  }

  const lista = document.getElementById("listaMeses");
  if (faturamentoPorMes.length === 0) {
    lista.innerHTML = '<div class="text-muted">Nenhuma viagem cadastrada.</div>';
  } else {
    lista.innerHTML = faturamentoPorMes.map((f, i) => `
      <label><input type="checkbox" class="form-check-input mt-0 chk-mes" value="${i}" checked>
        ${NOMES_MESES[f.mes]} de ${f.ano}</label>`).join("");
  }

  bootstrap.Modal.getOrCreateInstance(document.getElementById("modalRelatorio")).show();
}

function marcarTodosMeses(marcar) {
  document.querySelectorAll(".chk-mes").forEach(c => { c.checked = marcar; });
}

window.gerarRelatorioFaturamento = async function () {
  const selecionados = [...document.querySelectorAll(".chk-mes:checked")].map(c => faturamentoPorMes[Number(c.value)]);
  if (selecionados.length === 0) {
    avisar("Marque pelo menos um mês.", "atencao");
    return;
  }

  const COR_PRINCIPAL = [11, 74, 85];
  const COR_FUNDO = [244, 248, 248];
  const COR_TEXTO = [40, 40, 40];
  const COR_CINZA = [95, 95, 95];
  const COR_LINHA = [200, 214, 216];

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const larguraPagina = doc.internal.pageSize.getWidth();   // 595
  const alturaPagina = doc.internal.pageSize.getHeight();   // 842
  const margem = 40;
  const alturaRodape = 18;

  const hoje = new Date();
  const dd = doisDigitos(hoje.getDate());
  const mm = doisDigitos(hoje.getMonth() + 1);
  const aaaa = hoje.getFullYear();

  function desenharFaixas() {
    doc.setFillColor(...COR_PRINCIPAL);
    doc.rect(0, 0, larguraPagina, 6, "F");
    doc.rect(0, alturaPagina - alturaRodape, larguraPagina, alturaRodape, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text("Itamar Transporte de Bovinos  ·  CNPJ 65.180.219/0001-65  ·  Anastácio/MS", larguraPagina / 2, alturaPagina - 6.5, { align: "center" });
  }

  // cabeçalho: logo + título
  try {
    const logo = await carregarImagem(LOGO_DASH_URL);
    doc.addImage(logo, "JPEG", margem, 24, 120, 120 * (logo.height / logo.width));
  } catch (e) {
    console.warn("Não foi possível carregar a logo do PDF:", e);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...COR_PRINCIPAL);
  doc.text("Itamar Transporte de Bovinos", larguraPagina - margem, 52, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...COR_CINZA);
  doc.text("Faturamento mensal", larguraPagina - margem, 70, { align: "right" });
  doc.setFontSize(9);
  doc.text(`Emissão: ${dd}/${mm}/${aaaa}`, larguraPagina - margem, 86, { align: "right" });

  doc.setDrawColor(...COR_LINHA);
  doc.setLineWidth(0.8);
  doc.line(margem, 116, larguraPagina - margem, 116);

  // tabela: mês | faturamento, com total no fim
  const total = selecionados.reduce((s, f) => s + f.total, 0);
  doc.autoTable({
    head: [["MÊS", "FATURAMENTO"]],
    body: selecionados.map(f => [`${NOMES_MESES[f.mes]} de ${f.ano}`, `R$ ${formatarBRLDash(f.total)}`]),
    foot: [["Total", `R$ ${formatarBRLDash(total)}`]],
    startY: 134,
    margin: { left: margem, right: margem, top: 30, bottom: alturaRodape + 20 },
    theme: "plain",
    styles: { font: "helvetica", fontSize: 12, cellPadding: { top: 10, bottom: 10, left: 12, right: 12 }, textColor: COR_TEXTO },
    headStyles: { fillColor: COR_PRINCIPAL, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 10 },
    footStyles: { fillColor: [255, 255, 255], textColor: COR_PRINCIPAL, fontStyle: "bold", fontSize: 14, lineWidth: { top: 1.5 }, lineColor: COR_PRINCIPAL },
    alternateRowStyles: { fillColor: COR_FUNDO },
    columnStyles: { 1: { halign: "right" } },
    didParseCell: data => { if (data.column.index === 1) data.cell.styles.halign = "right"; },
    showFoot: "lastPage",
    didDrawPage: desenharFaixas
  });

  doc.save(`RELATORIO_FATURAMENTO_${dd}_${mm}_${aaaa}.pdf`);
  bootstrap.Modal.getOrCreateInstance(document.getElementById("modalRelatorio")).hide();
};

// ---------- inicialização ----------
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btnMesAnterior").addEventListener("click", () => trocarMes(-1));
  document.getElementById("btnMesSeguinte").addEventListener("click", () => trocarMes(1));
  document.getElementById("mesAtualTexto").addEventListener("click", () => {
    const input = document.getElementById("inputMes");
    if (typeof input.showPicker === "function") input.showPicker();
    else input.focus();
  });
  document.getElementById("inputMes").addEventListener("change", e => {
    if (!e.target.value) return;
    const [ano, mes] = e.target.value.split("-").map(Number);
    anoSelecionado = ano;
    mesSelecionado = mes - 1;
    carregarDashboard();
  });

  document.getElementById("btnGerarImagem").addEventListener("click", window.gerarImagemFaturamento);
  document.getElementById("btnRelatorioFaturamento").addEventListener("click", abrirRelatorioFaturamento);
  document.getElementById("btnGerarRelatorio").addEventListener("click", window.gerarRelatorioFaturamento);
  document.getElementById("linkMarcarTodos").addEventListener("click", e => { e.preventDefault(); marcarTodosMeses(true); });
  document.getElementById("linkDesmarcarTodos").addEventListener("click", e => { e.preventDefault(); marcarTodosMeses(false); });

  carregarDashboard();
});
