const API_URL_DESPESA = "http://localhost:8080/despesa";

// formata número no padrão R$ brasileiro (1.234,56)
function formatarBRL(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// selo de cor para a condição (pago = verde, pendente = amarelo)
function badgeCondicao(condicao) {
  const status = condicao && condicao.status ? condicao.status : null;
  if (!status) return '<span class="badge bg-secondary">—</span>';
  const s = status.toLowerCase();
  let cls = "bg-secondary";
  if (s === "pago") cls = "bg-success";
  else if (s === "pendente") cls = "bg-warning text-dark";
  return `<span class="badge ${cls}">${status}</span>`;
}

function isoToBR(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("T")[0].split("-");
  return `${d}/${m}/${y}`;
}

// monta a linha (tr) de uma despesa para a tabela (sem coluna ID)
function linhaDespesa(a) {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>${isoToBR(a.dataDespesa)}</td>
    <td>${a.veiculo ? a.veiculo.placa : "sem placa"}</td>
    <td>${a.motorista ? a.motorista.nome : "sem motorista"}</td>
    <td class="lista-texto">${a.descricao ?? ""}</td>
    <td>${a.empresa ? a.empresa.nomeEmpresa : "sem empresa"}</td>
    <td>${a.nf ?? ""}</td>
    <td class="num lista-total">${formatarBRL(a.valor)}</td>
    <td class="text-center">${badgeCondicao(a.condicao)}</td>
    ${acoesDaLista("Despesa", a.id)}
  `;
  return tr;
}

// ===================== CADASTRO =====================
async function cadastroDespesa(event) {
  event.preventDefault();

  const dataDespesa = document.getElementById("dataDespesa").value;
  const veiculo = document.getElementById("selectVeiculo").value;
  const motorista = document.getElementById("selectMotorista").value;
  const descricao = document.getElementById("descricao").value;
  const empresa = document.getElementById("selectEmpresa").value;
  const nf = Number(document.getElementById("nf").value);
  const valor = Number(document.getElementById("valorDespesa").value);
  const condicao = document.getElementById("selectCondicao").value;

  const payload = {
    dataDespesa,
    veiculo: { id: veiculo },
    motorista: { id: motorista },
    descricao,
    empresa: { id: empresa },
    nf,
    valor,
    condicao: condicao ? { id: condicao } : null
  };

  const response = await fetch(API_URL_DESPESA, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => null);
  if (!response) return avisar(SEM_RESPOSTA_AO_SALVAR, "erro");

  if (response.ok) {
    avisarNaProximaTela("Despesa cadastrada com sucesso!", "sucesso");
    window.location.href = "listar_despesa.html";
  } else {
    avisar("Erro ao cadastrar despesa. Verifique os dados e tente novamente.", "erro");
  }
}

// ===================== LISTAR =====================
async function carregarDespesaLista() {
  const tabela = document.getElementById("tabelaDespesa");
  if (!tabela) return;

  try {
    const response = await fetch(API_URL_DESPESA);
    if (!response.ok) throw new Error("Erro ao carregar Despesas");

    const despesa = await response.json();
    tabela.innerHTML = "";

    sugerirNoFiltro("filtroMotorista", despesa.map(d => d.motorista?.nome));
    sugerirNoFiltro("filtroPlaca", despesa.map(d => d.veiculo?.placa));

    // lista completa: esconde o total (só aparece ao filtrar por data)
    const total = document.getElementById("totalDespesas");
    if (total) total.style.display = "none";

    if (despesa.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="9" class="text-center text-muted">
            Nenhuma despesa cadastrada.
          </td>
        </tr>
      `;
      return;
    }

    despesa.forEach(a => tabela.appendChild(linhaDespesa(a)));
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar as despesas.", "erro");
  }
}

// ===================== FILTRO (backend) =====================
async function filtrarDespesasPorData(event) {
  if (event) event.preventDefault();

  const tabela = document.getElementById("tabelaDespesa");
  if (!tabela) return;

  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
  const motorista = document.getElementById("filtroMotorista").value.trim();
  const placa = document.getElementById("filtroPlaca").value.trim();

  if (!inicio || !fim) {
    avisar("Selecione a data de início e a data final para filtrar.", "atencao", ["dataInicio", "dataFim"]);
    return;
  }
  if (inicio > fim) {
    avisar("A data de início não pode ser maior que a data final.", "atencao", ["dataInicio", "dataFim"]);
    return;
  }

  const params = new URLSearchParams({ inicio, fim });
  if (motorista) params.append("motorista", motorista);
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_DESPESA}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao filtrar Despesas");

    const despesa = await response.json();

    document.getElementById("areaTabela").scrollTo(0, 0);

    // soma as despesas do período e mostra o total
    const somaTotal = despesa.reduce((acc, d) => acc + Number(d.valor || 0), 0);
    const total = document.getElementById("totalDespesas");
    if (total) {
      total.textContent = `Total: R$ ${formatarBRL(somaTotal)}`;
      total.style.display = "";
    }

    tabela.innerHTML = "";

    if (despesa.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="9" class="text-center text-muted">
            Nenhuma despesa no intervalo informado.
          </td>
        </tr>
      `;
      return;
    }

    despesa.forEach(a => tabela.appendChild(linhaDespesa(a)));
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível filtrar as despesas.", "erro");
  }
}

// ===================== PDF das despesas do período/filtros (backend) =====================
// dados fixos do emitente usados no PDF (ainda não estão no banco)
const EMITENTE_PDF_DESPESA = {
  nome: "ITAMAR ALVES DA SILVA",
  cnpj: "65.180.219/0001-65",
  ie: "500109699",
  endereco: "Travessa Ragalzi, 724 - Jardim Progresso",
  cidade: "Anastácio/MS - CEP 79210-000",
  rodape: "Itamar Transporte de Bovinos  ·  CNPJ 65.180.219/0001-65  ·  Anastácio/MS"
};

const LOGO_PDF_DESPESA_URL = "../../img/logo-itamar.jpg";

// carrega uma imagem e devolve em base64 (dataURL) para o jsPDF
async function carregarLogoDespesaBase64(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error("Logo não encontrada");
  const blob = await resp.blob();
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = reject;
    leitor.readAsDataURL(blob);
  });
}

window.baixarPdfDespesas = async function () {
  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
  const motorista = document.getElementById("filtroMotorista").value.trim();
  const placa = document.getElementById("filtroPlaca").value.trim();

  if (!inicio || !fim) {
    avisar("Selecione a data de início e a data final para baixar o PDF.", "atencao", ["dataInicio", "dataFim"]);
    return;
  }
  if (inicio > fim) {
    avisar("A data de início não pode ser maior que a data final.", "atencao", ["dataInicio", "dataFim"]);
    return;
  }

  const params = new URLSearchParams({ inicio, fim });
  if (motorista) params.append("motorista", motorista);
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_DESPESA}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao carregar Despesas");

    const despesas = await response.json();

    if (despesas.length === 0) {
      avisar("Nenhuma despesa no período informado.", "atencao");
      return;
    }

    // ===== cores e medidas (A4 paisagem, em pt) — mesmas do PDF de frete =====
    const COR_PRINCIPAL = [11, 74, 85];
    const COR_FUNDO = [232, 242, 243];
    const COR_CINZA = [95, 95, 95];
    const COR_LINHA = [200, 214, 216];

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    const larguraPagina = doc.internal.pageSize.getWidth();   // 842
    const alturaPagina = doc.internal.pageSize.getHeight();   // 595
    const margem = 29;
    const larguraUtil = larguraPagina - margem * 2;
    const alturaRodape = 18;

    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2, "0");
    const mm = String(hoje.getMonth() + 1).padStart(2, "0");
    const aaaa = hoje.getFullYear();

    // faixas superior e inferior (desenhadas em todas as páginas)
    function desenharFaixas() {
      doc.setFillColor(...COR_PRINCIPAL);
      doc.rect(0, 0, larguraPagina, 6, "F");
      doc.rect(0, alturaPagina - alturaRodape, larguraPagina, alturaRodape, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(255, 255, 255);
      doc.text(EMITENTE_PDF_DESPESA.rodape, larguraPagina / 2, alturaPagina - 6.5, { align: "center" });
    }

    // ===== dados da tabela =====
    const head = [["DATA", "PLACA", "MOTORISTA", "DESCRIÇÃO", "EMPRESA", "NF", "VALOR", "SITUAÇÃO"]];
    const somaTotal = despesas.reduce((soma, d) => soma + Number(d.valor || 0), 0);
    const body = despesas.map(d => [
      isoToBR(d.dataDespesa),
      d.veiculo ? d.veiculo.placa : "",
      d.motorista ? d.motorista.nome : "",
      d.descricao ?? "",
      d.empresa ? d.empresa.nomeEmpresa : "",
      d.nf ?? "",
      `R$ ${formatarBRL(d.valor)}`,
      (d.condicao && d.condicao.status ? d.condicao.status : "").toUpperCase()
    ]);

    // larguras proporcionais (soma = largura útil)
    const pesos = [62, 62, 90, 250, 170, 50, 82, 70];
    const somaPesos = pesos.reduce((a, b) => a + b, 0);
    const columnStyles = {};
    pesos.forEach((p, i) => { columnStyles[i] = { cellWidth: (p / somaPesos) * larguraUtil }; });
    columnStyles[6].fontStyle = "bold";

    const opcoesTabela = (cfg, startY, extras) => Object.assign({
      head: head,
      body: body,
      startY: startY,
      margin: { left: margem, right: margem, top: 24, bottom: alturaRodape + 14 },
      theme: "grid",
      rowPageBreak: "avoid",
      styles: {
        font: "helvetica", fontSize: cfg.fonte, cellPadding: cfg.espaco, halign: "center", valign: "middle",
        textColor: [30, 30, 30], lineColor: COR_PRINCIPAL, lineWidth: 0.4, overflow: "linebreak"
      },
      headStyles: { fillColor: COR_PRINCIPAL, textColor: [255, 255, 255], fontStyle: "bold", fontSize: cfg.fonteCab, minCellHeight: cfg.alturaCab },
      bodyStyles: { fillColor: COR_FUNDO, minCellHeight: cfg.alturaLinha },
      alternateRowStyles: { fillColor: [245, 250, 250] },
      columnStyles: columnStyles
    }, extras);

    // tamanhos da tabela, do maior para o menor
    const T = {
      grande: { fonte: 8,   fonteCab: 7.5, espaco: 4,   alturaLinha: 24, alturaCab: 22 },
      medio:  { fonte: 8,   fonteCab: 7.5, espaco: 3,   alturaLinha: 18, alturaCab: 20 },
      normal: { fonte: 7.5, fonteCab: 7,   espaco: 2.5, alturaLinha: 0,  alturaCab: 18 },
      menor:  { fonte: 7,   fonteCab: 6.5, espaco: 2,   alturaLinha: 0,  alturaCab: 16 },
      minimo: { fonte: 6.5, fonteCab: 6,   espaco: 1.2, alturaLinha: 0,  alturaCab: 14 }  // menor tamanho ainda legível
    };

    // posição onde a tabela começa, conforme o cabeçalho (normal ou compacto)
    const inicioTabelaPara = compacto => (compacto ? 80 : 132);

    const alturaBlocos = 66;   // quadro do valor total
    const limiteTabela = alturaPagina - alturaRodape - 10 - alturaBlocos - 14;

    // escolhe o maior layout que deixa tudo em uma página só, sem passar do menor tamanho legível
    // (primeiro com o cabeçalho normal, depois com o cabeçalho compacto);
    // se nem o menor couber, usa o tamanho normal e segue para a 2ª página
    const candidatos = [
      { compacto: false, cfg: T.grande },
      { compacto: false, cfg: T.medio },
      { compacto: false, cfg: T.normal },
      { compacto: false, cfg: T.menor },
      { compacto: true,  cfg: T.normal },
      { compacto: true,  cfg: T.menor },
      { compacto: true,  cfg: T.minimo }
    ];
    let layout = { compacto: false, cfg: T.normal };
    for (const c of candidatos) {
      // testa num PDF rascunho e mede onde a tabela termina
      const rascunho = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      rascunho.autoTable(opcoesTabela(c.cfg, inicioTabelaPara(c.compacto)));
      if (rascunho.internal.getNumberOfPages() === 1 && rascunho.lastAutoTable.finalY <= limiteTabela) {
        layout = c;
        break;
      }
    }

    // ===== cabeçalho =====
    const H = layout.compacto
      ? { logoY: 13, logoL: 82, logoA: 50, xEmit: 125, yNome: 25, tamNome: 12, yLinhas: [37, 47, 57], tamLinhas: 8,
          quadroY: 13, quadroA: 46, yTitulo: 33, tamTitulo: 14, yEmissao: 48, ySep: 70 }
      : { logoY: 18, logoL: 145, logoA: 88, xEmit: 200, yNome: 40, tamNome: 15, yLinhas: [56, 70, 84], tamLinhas: 9.5,
          quadroY: 20, quadroA: 62, yTitulo: 46, tamTitulo: 15, yEmissao: 64, ySep: 118 };

    try {
      const logo = await carregarLogoDespesaBase64(LOGO_PDF_DESPESA_URL);
      doc.addImage(logo, "JPEG", margem, H.logoY, H.logoL, H.logoA);
    } catch (e) {
      console.warn("Não foi possível carregar a logo do PDF:", e);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(H.tamNome);
    doc.setTextColor(...COR_PRINCIPAL);
    doc.text(EMITENTE_PDF_DESPESA.nome, H.xEmit, H.yNome);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(H.tamLinhas);
    doc.setTextColor(...COR_CINZA);
    doc.text(`CNPJ: ${EMITENTE_PDF_DESPESA.cnpj}     IE: ${EMITENTE_PDF_DESPESA.ie}`, H.xEmit, H.yLinhas[0]);
    doc.text(EMITENTE_PDF_DESPESA.endereco, H.xEmit, H.yLinhas[1]);
    doc.text(EMITENTE_PDF_DESPESA.cidade, H.xEmit, H.yLinhas[2]);

    // quadro "RELATÓRIO DE DESPESAS"
    const larguraQuadro = 230;
    const xQuadro = larguraPagina - margem - larguraQuadro;
    doc.setFillColor(...COR_PRINCIPAL);
    doc.roundedRect(xQuadro, H.quadroY, larguraQuadro, H.quadroA, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(H.tamTitulo);
    doc.text("RELATÓRIO DE DESPESAS", xQuadro + larguraQuadro / 2, H.yTitulo, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Emissão: ${dd}/${mm}/${aaaa}`, xQuadro + larguraQuadro / 2, H.yEmissao, { align: "center" });

    // linha separadora
    doc.setDrawColor(...COR_LINHA);
    doc.setLineWidth(0.8);
    doc.line(margem, H.ySep, larguraPagina - margem, H.ySep);

    // ===== tabela de despesas =====
    doc.autoTable(opcoesTabela(layout.cfg, inicioTabelaPara(layout.compacto), { didDrawPage: desenharFaixas }));

    // ===== quadro do valor total =====
    // (só vai para outra página quando a tabela não coube em uma)
    let yBlocos = doc.lastAutoTable.finalY + 14;
    if (yBlocos + alturaBlocos > alturaPagina - alturaRodape - 10) {
      doc.addPage();
      desenharFaixas();
      yBlocos = 30;
    }

    const larguraTotal = 230;
    const xTotal = larguraPagina - margem - larguraTotal;
    const yTotal = yBlocos - 1;
    doc.setFillColor(...COR_PRINCIPAL);
    doc.roundedRect(xTotal, yTotal, larguraTotal, 64, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("VALOR TOTAL DAS DESPESAS", xTotal + larguraTotal / 2, yTotal + 20, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    doc.text(`R$ ${formatarBRL(somaTotal)}`, xTotal + larguraTotal / 2, yTotal + 47, { align: "center" });

    doc.save(`DESPESAS_${dd}_${mm}_${aaaa}.pdf`);

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível gerar o PDF.", "erro");
  }
};

// ===================== Excel das despesas do período/filtros (backend) =====================
window.baixarExcelDespesas = async function () {
  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
  const motorista = document.getElementById("filtroMotorista").value.trim();
  const placa = document.getElementById("filtroPlaca").value.trim();

  if (!inicio || !fim) {
    avisar("Selecione a data de início e a data final para baixar o Excel.", "atencao", ["dataInicio", "dataFim"]);
    return;
  }
  if (inicio > fim) {
    avisar("A data de início não pode ser maior que a data final.", "atencao", ["dataInicio", "dataFim"]);
    return;
  }

  const params = new URLSearchParams({ inicio, fim });
  if (motorista) params.append("motorista", motorista);
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_DESPESA}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao carregar Despesas");

    const despesas = await response.json();

    if (despesas.length === 0) {
      avisar("Nenhuma despesa no período informado.", "atencao");
      return;
    }

    const head = ["DATA", "PLACA", "MOTORISTA", "DESCRIÇÃO", "EMPRESA", "NF", "VALOR", "SITUAÇÃO"];

    let somaTotal = 0;
    const body = despesas.map(d => {
      somaTotal += Number(d.valor || 0);
      return [
        isoToBR(d.dataDespesa),
        d.veiculo ? d.veiculo.placa : "",
        d.motorista ? d.motorista.nome : "",
        d.descricao ?? "",
        d.empresa ? d.empresa.nomeEmpresa : "",
        d.nf ?? "",
        Number(d.valor || 0),
        (d.condicao && d.condicao.status ? d.condicao.status : "").toUpperCase()
      ];
    });

    body.push(["", "", "", "", "", "", "", ""]);
    body.push(["TOTAL", somaTotal, "", "", "", "", "", ""]);

    const planilha = [head, ...body];
    const ws = XLSX.utils.aoa_to_sheet(planilha);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Despesas");

    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2, "0");
    const mm = String(hoje.getMonth() + 1).padStart(2, "0");
    const aaaa = hoje.getFullYear();
    XLSX.writeFile(wb, `DESPESAS_${dd}_${mm}_${aaaa}.xlsx`);

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível gerar o Excel.", "erro");
  }
};

// limpa o filtro e volta a listagem completa
window.limparFiltroDespesa = function () {
  document.getElementById("dataInicio").value = "";
  document.getElementById("dataFim").value = "";
  document.getElementById("filtroMotorista").value = "";
  document.getElementById("filtroPlaca").value = "";
  carregarDespesaLista();
};

function getDespesaIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

// ===================== EDIÇÃO =====================
async function carregarDespesa() {
  const id = getDespesaIdFromUrl();
  if (!id) return;

  try {
    const response = await fetch(`${API_URL_DESPESA}/${id}`);
    if (!response.ok) throw new Error("Erro ao carregar despesa");

    const d = await response.json();

    if (d.dataDespesa) document.getElementById("dataDespesa").value = d.dataDespesa.split("T")[0];
    if (d.veiculo) document.getElementById("selectVeiculo").value = d.veiculo.id;
    if (d.motorista) document.getElementById("selectMotorista").value = d.motorista.id;
    if (d.descricao) document.getElementById("descricao").value = d.descricao;
    if (d.empresa) document.getElementById("selectEmpresa").value = d.empresa.id;
    if (d.nf != null) document.getElementById("nf").value = d.nf;
    if (d.valor != null) document.getElementById("valorDespesa").value = d.valor;
    if (d.condicao) document.getElementById("selectCondicao").value = d.condicao.id;

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar a despesa.", "erro");
  }
}

// Editar despesa: popula os selects (assíncrono) e SÓ DEPOIS preenche os dados
async function initEditarDespesa() {
  await Promise.all([
    carregarVeiculos('selectVeiculo'),
    carregarDonos('selectMotorista'),
    carregarEmpresas('selectEmpresa'),
    carregarCondicoes('selectCondicao')
  ]);

  await carregarDespesa();
}

// ===================== UPDATE =====================
async function updateDespesa(event) {
  event.preventDefault();

  const id = getDespesaIdFromUrl();

  const dataDespesa = document.getElementById("dataDespesa").value;
  const veiculo = document.getElementById("selectVeiculo").value;
  const motorista = document.getElementById("selectMotorista").value;
  const descricao = document.getElementById("descricao").value;
  const empresa = document.getElementById("selectEmpresa").value;
  const nf = document.getElementById("nf").value.trim();
  const valor = document.getElementById("valorDespesa").value;
  const condicao = document.getElementById("selectCondicao").value;

  const payload = {};
  if (dataDespesa) payload.dataDespesa = dataDespesa;
  if (veiculo) payload.veiculo = { id: veiculo };
  if (motorista) payload.motorista = { id: motorista };
  if (descricao) payload.descricao = descricao;
  if (empresa) payload.empresa = { id: empresa };
  if (nf !== "") payload.nf = Number(nf);
  if (valor !== "") payload.valor = Number(valor);
  if (condicao) payload.condicao = { id: condicao };

  try {
    const response = await fetch(`${API_URL_DESPESA}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      avisarNaProximaTela("Despesa atualizada com sucesso!", "sucesso");
      window.location.href = "listar_despesa.html";
    } else {
      const errorText = await response.text();
      console.error("Erro backend:", errorText);
      avisar("Erro ao editar despesa. Verifique os dados e tente novamente.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar(SEM_RESPOSTA_AO_SALVAR, "erro");
  }
}

window.deletarDespesa = async function (id) {
  if (!await confirmarExclusao("Despesa", id, "esta despesa", ["Data", "Empresa", "Descrição", "Valor"])) return;

  try {
    const response = await fetch(`${API_URL_DESPESA}/${id}`, { method: "DELETE" });

    if (response.ok) {
      avisar("Despesa excluída com sucesso!", "sucesso");
      carregarDespesaLista();
    } else {
      avisar("Erro ao excluir despesa.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível excluir a despesa.", "erro");
  }
};

window.editarDespesa = function (id) {
  window.location.href = `editar_despesa.html?id=${id}`;
};

document.addEventListener("DOMContentLoaded", () => {
  carregarDespesaLista();

  const btnFiltrar = document.getElementById("btnFiltrar");
  if (btnFiltrar) btnFiltrar.addEventListener("click", filtrarDespesasPorData);

  const btnPdf = document.getElementById("btnPdf");
  if (btnPdf) btnPdf.addEventListener("click", window.baixarPdfDespesas);

  const btnExcel = document.getElementById("btnExcel");
  if (btnExcel) btnExcel.addEventListener("click", window.baixarExcelDespesas);

  const btnLimpar = document.getElementById("btnLimpar");
  if (btnLimpar) btnLimpar.addEventListener("click", window.limparFiltroDespesa);
});