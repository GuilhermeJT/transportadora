const API_URL_ABASTECIMENTO = "http://localhost:8080/abastecimento";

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

// converte dd/MM/yyyy -> yyyy-MM-dd (mantido por compatibilidade, não é mais usado no filtro)
function brParaISO(br) {
  if (!br) return "";
  const partes = br.split("/");
  if (partes.length !== 3) return "";
  return `${partes[2]}-${partes[1]}-${partes[0]}`;
}

// monta a linha (tr) de um abastecimento para a tabela
function linhaAbastecimento(a) {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>${a.data ?? ""}</td>
    <td>${a.empresa ? a.empresa.nomeEmpresa : "sem empresa"}</td>
    <td>${a.nf ?? ""}</td>
    <td>${a.veiculo ? a.veiculo.placa : "sem placa"}</td>
    <td class="num">${a.kmOdometro ?? ""}</td>
    <td class="num">${formatarBRL(a.litros)}</td>
    <td class="num">${formatarBRL(a.valorUni)}</td>
    <td class="num">${formatarBRL(a.desconto)}</td>
    <td class="num lista-total">${formatarBRL(a.total)}</td>
    <td class="text-center">${badgeCondicao(a.condicao)}</td>
    ${acoesDaLista("Abastecimento", a.id)}
  `;
  return tr;
}

async function cadastroAbastecimento(event) {
  event.preventDefault();

  const dataInput = document.getElementById("dataAbastecimento").value;
  const partesData = dataInput.split("-");
  const data = `${partesData[2]}/${partesData[1]}/${partesData[0]}`;

  const empresa = parseInt(document.getElementById("selectEmpresa").value);
  const nf = parseInt(document.getElementById("Nf").value);
  const veiculo = parseInt(document.getElementById("selectVeiculo").value);
  const kmOdometro = parseFloat(document.getElementById("kmOdometro").value);
  const litros = parseFloat(document.getElementById("litros").value);
  const valorUni = parseFloat(document.getElementById("valorUni").value);
  const desconto = parseFloat(document.getElementById("desconto").value);
  const condicao = document.getElementById("selectCondicao").value;


  const response = await fetch(API_URL_ABASTECIMENTO, {
    method: "POST",
    headers: { "Content-Type": "application/json" },    
    body: JSON.stringify({ 
        data, 
        empresa: {id: parseInt(empresa)},
        nf,
        veiculo: {id: parseInt(veiculo)},
        kmOdometro,
        litros,
        valorUni,
        desconto,
        condicao: condicao ? { id: parseInt(condicao) } : null
        })
  }).catch(() => null);
  if (!response) return avisar(SEM_RESPOSTA_AO_SALVAR, "erro");

  if (response.ok) {
    avisarNaProximaTela("Abastecimento cadastrado com sucesso!", "sucesso");
    window.location.href = "listar_abastecimento.html"; 
  } else {
    avisar("Erro ao cadastrar abastecimento. Verifique os dados e tente novamente.", "erro");
  }
}


// listar abastecimentos
async function carregarAbastecimentoLista() {
  const tabela = document.getElementById("tabelaAbastecimento");
  if (!tabela) return; 

  try {
    const response = await fetch(API_URL_ABASTECIMENTO);
    if (!response.ok) throw new Error("Erro ao carregar os Abastecimentos");

    const abastecimento = await response.json();
    tabela.innerHTML = ""; 

    sugerirNoFiltro("filtroPlaca", abastecimento.map(a => a.veiculo?.placa));

    // lista completa: esconde o total (só aparece ao filtrar por data)
    const total = document.getElementById("totalAbastecimento");
    if (total) total.style.display = "none";

    if (abastecimento.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="11" class="text-center text-muted">
            Nenhum abastecimento cadastrado.
          </td>
        </tr>
      `;
      return;
    }

    abastecimento.forEach(a => tabela.appendChild(linhaAbastecimento(a)));
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar os abastecimentos.", "erro");
  }
}

// ===================== FILTRO (backend) =====================
async function filtrarAbastecimentoPorData(event) {
  if (event) event.preventDefault();

  const tabela = document.getElementById("tabelaAbastecimento");
  if (!tabela) return;

  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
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
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_ABASTECIMENTO}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao filtrar os Abastecimentos");

    const abastecimento = await response.json();

    document.getElementById("areaTabela").scrollTo(0, 0);

    // soma o total do período e mostra
    const somaTotal = abastecimento.reduce((acc, a) => acc + Number(a.total || 0), 0);
    const total = document.getElementById("totalAbastecimento");
    if (total) {
      total.textContent = `Total: R$ ${formatarBRL(somaTotal)}`;
      total.style.display = "";
    }

    tabela.innerHTML = "";

    if (abastecimento.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="11" class="text-center text-muted">
            Nenhum abastecimento no intervalo informado.
          </td>
        </tr>
      `;
      return;
    }

    abastecimento.forEach(a => tabela.appendChild(linhaAbastecimento(a)));
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível filtrar os abastecimentos.", "erro");
  }
}

// ===================== PDF do período/filtros (backend) =====================
// dados fixos do emitente usados no PDF (ainda não estão no banco)
const EMITENTE_PDF_ABASTECIMENTO = {
  nome: "ITAMAR ALVES DA SILVA",
  cnpj: "65.180.219/0001-65",
  ie: "500109699",
  endereco: "Travessa Ragalzi, 724 - Jardim Progresso",
  cidade: "Anastácio/MS - CEP 79210-000",
  rodape: "Itamar Transporte de Bovinos  ·  CNPJ 65.180.219/0001-65  ·  Anastácio/MS"
};

const LOGO_PDF_ABASTECIMENTO_URL = "../../img/logo-itamar.jpg";

// carrega uma imagem e devolve em base64 (dataURL) para o jsPDF
async function carregarLogoAbastecimentoBase64(url) {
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

window.baixarPdfAbastecimento = async function () {
  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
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
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_ABASTECIMENTO}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao carregar os Abastecimentos");

    const abastecimentos = await response.json();

    if (abastecimentos.length === 0) {
      avisar("Nenhum abastecimento no período informado.", "atencao");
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
      doc.text(EMITENTE_PDF_ABASTECIMENTO.rodape, larguraPagina / 2, alturaPagina - 6.5, { align: "center" });
    }

    // ===== dados da tabela =====
    const head = [["DATA", "EMPRESA", "NF", "PLACA", "KM ODOMETRO", "LITROS", "VALOR", "DESCONTO", "TOTAL", "SITUAÇÃO"]];
    const somaTotal = abastecimentos.reduce((soma, a) => soma + Number(a.total || 0), 0);
    const body = abastecimentos.map(a => [
      a.data ?? "",
      a.empresa ? a.empresa.nomeEmpresa : "",
      a.nf ?? "",
      a.veiculo ? a.veiculo.placa : "",
      a.kmOdometro ?? "",
      a.litros ?? "",
      `R$ ${formatarBRL(a.valorUni)}`,
      `R$ ${formatarBRL(a.desconto)}`,
      `R$ ${formatarBRL(a.total)}`,
      (a.condicao && a.condicao.status ? a.condicao.status : "").toUpperCase()
    ]);

    // larguras proporcionais (soma = largura útil)
    const pesos = [62, 170, 60, 62, 80, 60, 70, 70, 82, 70];
    const somaPesos = pesos.reduce((a, b) => a + b, 0);
    const columnStyles = {};
    pesos.forEach((p, i) => { columnStyles[i] = { cellWidth: (p / somaPesos) * larguraUtil }; });
    columnStyles[8].fontStyle = "bold";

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
          quadroY: 13, quadroA: 46, yTitulo: 33, tamTitulo: 13, yEmissao: 48, ySep: 70 }
      : { logoY: 18, logoL: 145, logoA: 88, xEmit: 200, yNome: 40, tamNome: 15, yLinhas: [56, 70, 84], tamLinhas: 9.5,
          quadroY: 20, quadroA: 62, yTitulo: 46, tamTitulo: 14, yEmissao: 64, ySep: 118 };

    try {
      const logo = await carregarLogoAbastecimentoBase64(LOGO_PDF_ABASTECIMENTO_URL);
      doc.addImage(logo, "JPEG", margem, H.logoY, H.logoL, H.logoA);
    } catch (e) {
      console.warn("Não foi possível carregar a logo do PDF:", e);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(H.tamNome);
    doc.setTextColor(...COR_PRINCIPAL);
    doc.text(EMITENTE_PDF_ABASTECIMENTO.nome, H.xEmit, H.yNome);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(H.tamLinhas);
    doc.setTextColor(...COR_CINZA);
    doc.text(`CNPJ: ${EMITENTE_PDF_ABASTECIMENTO.cnpj}     IE: ${EMITENTE_PDF_ABASTECIMENTO.ie}`, H.xEmit, H.yLinhas[0]);
    doc.text(EMITENTE_PDF_ABASTECIMENTO.endereco, H.xEmit, H.yLinhas[1]);
    doc.text(EMITENTE_PDF_ABASTECIMENTO.cidade, H.xEmit, H.yLinhas[2]);

    // quadro "RELATÓRIO DE ABASTECIMENTO"
    const larguraQuadro = 250;
    const xQuadro = larguraPagina - margem - larguraQuadro;
    doc.setFillColor(...COR_PRINCIPAL);
    doc.roundedRect(xQuadro, H.quadroY, larguraQuadro, H.quadroA, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(H.tamTitulo);
    doc.text("RELATÓRIO DE ABASTECIMENTO", xQuadro + larguraQuadro / 2, H.yTitulo, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Emissão: ${dd}/${mm}/${aaaa}`, xQuadro + larguraQuadro / 2, H.yEmissao, { align: "center" });

    // linha separadora
    doc.setDrawColor(...COR_LINHA);
    doc.setLineWidth(0.8);
    doc.line(margem, H.ySep, larguraPagina - margem, H.ySep);

    // ===== tabela de abastecimentos =====
    doc.autoTable(opcoesTabela(layout.cfg, inicioTabelaPara(layout.compacto), { didDrawPage: desenharFaixas }));

    // ===== quadro do valor total =====
    // (só vai para outra página quando a tabela não coube em uma)
    let yBlocos = doc.lastAutoTable.finalY + 14;
    if (yBlocos + alturaBlocos > alturaPagina - alturaRodape - 10) {
      doc.addPage();
      desenharFaixas();
      yBlocos = 30;
    }

    const larguraTotal = 250;
    const xTotal = larguraPagina - margem - larguraTotal;
    const yTotal = yBlocos - 1;
    doc.setFillColor(...COR_PRINCIPAL);
    doc.roundedRect(xTotal, yTotal, larguraTotal, 64, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("VALOR TOTAL DOS ABASTECIMENTOS", xTotal + larguraTotal / 2, yTotal + 20, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    doc.text(`R$ ${formatarBRL(somaTotal)}`, xTotal + larguraTotal / 2, yTotal + 47, { align: "center" });

    doc.save(`ABASTECIMENTOS_${dd}_${mm}_${aaaa}.pdf`);

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível gerar o PDF.", "erro");
  }
};

// ===================== Excel do período/filtros (backend) =====================
window.baixarExcelAbastecimento = async function () {
  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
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
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_ABASTECIMENTO}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao carregar os Abastecimentos");

    const abastecimentos = await response.json();

    if (abastecimentos.length === 0) {
      avisar("Nenhum abastecimento no período informado.", "atencao");
      return;
    }

    const head = ["DATA", "EMPRESA", "NF", "PLACA", "KM ODOMETRO", "LITROS", "VALOR", "DESCONTO", "TOTAL", "SITUAÇÃO"];

    let somaTotal = 0;
    const body = abastecimentos.map(a => {
      somaTotal += Number(a.total || 0);
      return [
        a.data ?? "",
        a.empresa ? a.empresa.nomeEmpresa : "",
        a.nf ?? "",
        a.veiculo ? a.veiculo.placa : "",
        a.kmOdometro ?? "",
        a.litros ?? "",
        Number(a.valorUni || 0),
        Number(a.desconto || 0),
        Number(a.total || 0),
        (a.condicao && a.condicao.status ? a.condicao.status : "").toUpperCase()
      ];
    });

    body.push(["", "", "", "", "", "", "", "", "", "", ""]);
    body.push(["TOTAL", somaTotal, "", "", "", "", "", "", "", "", ""]);

    const planilha = [head, ...body];
    const ws = XLSX.utils.aoa_to_sheet(planilha);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Abastecimentos");

    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2, "0");
    const mm = String(hoje.getMonth() + 1).padStart(2, "0");
    const aaaa = hoje.getFullYear();
    XLSX.writeFile(wb, `ABASTECIMENTOS_${dd}_${mm}_${aaaa}.xlsx`);

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível gerar o Excel.", "erro");
  }
};

// limpa o filtro e volta a listagem completa
window.limparFiltroAbastecimento = function () {
  document.getElementById("dataInicio").value = "";
  document.getElementById("dataFim").value = "";
  document.getElementById("filtroPlaca").value = "";
  carregarAbastecimentoLista();
};

function getAbastecimentoIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

// update
async function updateAbastecimento(event) {
  event.preventDefault();

  const id = getAbastecimentoIdFromUrl();

  const dataInput = document.getElementById("dataAbastecimento").value;
  const empresa = document.getElementById("selectEmpresa").value;
  const nf = document.getElementById("Nf").value;
  const veiculo = document.getElementById("selectVeiculo").value;
  const kmOdometro = document.getElementById("kmOdometro").value;
  const litros = document.getElementById("litros").value;
  const valorUni = document.getElementById("valorUni").value;
  const desconto = document.getElementById("desconto").value;
  const condicao = document.getElementById("selectCondicao").value;

  const payload = {};

  if (dataInput) {
    const partesData = dataInput.split("-");
    payload.data = `${partesData[2]}/${partesData[1]}/${partesData[0]}`;
  }

  if (empresa) payload.empresa = { id: Number(empresa) };
  if (nf) payload.nf = Number(nf);
  if (veiculo) payload.veiculo = { id: Number(veiculo) };
  if (kmOdometro) payload.kmOdometro = Number(kmOdometro);
  if (litros) payload.litros = Number(litros);
  if (valorUni) payload.valorUni = Number(valorUni);
  if (desconto) payload.desconto = Number(desconto);
  if (condicao) payload.condicao = { id: parseInt(condicao) };

  try {
    const response = await fetch(`${API_URL_ABASTECIMENTO}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      avisarNaProximaTela("Abastecimento atualizado com sucesso!", "sucesso");
      window.location.href = "listar_abastecimento.html";
    } else {
      const errorText = await response.text();
      console.error("Erro backend:", errorText);
      avisar("Erro ao editar abastecimento. Verifique os dados e tente novamente.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar(SEM_RESPOSTA_AO_SALVAR, "erro");
  }
}

// funções expostas no objeto global
window.deletarAbastecimento = async function(id) {
  if (!await confirmarExclusao("Abastecimento", id, "este abastecimento", ["Data", "Empresa", "Litros", "Total"])) return;

  try {
    const response = await fetch(`${API_URL_ABASTECIMENTO}/${id}`, {
      method: "DELETE"
    });

    if (response.ok) {
      avisar("Abastecimento excluído com sucesso!", "sucesso");
      carregarAbastecimentoLista();
    } else {
      avisar("Erro ao excluir abastecimento.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível excluir o abastecimento.", "erro");
  }
};

window.editarAbastecimento = function(id) {
  window.location.href = `editar_abastecimento.html?id=${id}`;
};

//carregar os dados pra tela de edição
async function carregarAbastecimento() {
  const id = getAbastecimentoIdFromUrl();
  if (!id) return;

  try {
    const response = await fetch(`${API_URL_ABASTECIMENTO}/${id}`);
    if (!response.ok) throw new Error("Erro ao carregar abastecimento");

    const a = await response.json();

    if (a.data) {
      const partes = a.data.split("/");
      document.getElementById("dataAbastecimento").value = `${partes[2]}-${partes[1]}-${partes[0]}`;
    }
    if (a.empresa) document.getElementById("selectEmpresa").value = a.empresa.id;
    if (a.nf != null) document.getElementById("Nf").value = a.nf;
    if (a.veiculo) document.getElementById("selectVeiculo").value = a.veiculo.id;
    if (a.kmOdometro) document.getElementById("kmOdometro").value = a.kmOdometro;
    if (a.litros) document.getElementById("litros").value = a.litros;
    if (a.valorUni) document.getElementById("valorUni").value = a.valorUni;
    if (a.desconto != null) document.getElementById("desconto").value = a.desconto;
    document.getElementById("selectCondicao").value = a.condicao?.id || "";

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar o abastecimento.", "erro");
  }
}




// Editar abastecimento: popula os selects (assíncrono) e SÓ DEPOIS preenche os dados
async function initEditarAbastecimento() {
  await Promise.all([
    carregarVeiculos('selectVeiculo'),
    carregarEmpresas('selectEmpresa'),
    carregarCondicoes('selectCondicao')
  ]);

  await carregarAbastecimento();
}

document.addEventListener("DOMContentLoaded", () => {
  carregarAbastecimentoLista();

  const btnFiltrar = document.getElementById("btnFiltrar");
  if (btnFiltrar) btnFiltrar.addEventListener("click", filtrarAbastecimentoPorData);

  const btnPdf = document.getElementById("btnPdf");
  if (btnPdf) btnPdf.addEventListener("click", window.baixarPdfAbastecimento);

  const btnExcel = document.getElementById("btnExcel");
  if (btnExcel) btnExcel.addEventListener("click", window.baixarExcelAbastecimento);

  const btnLimpar = document.getElementById("btnLimpar");
  if (btnLimpar) btnLimpar.addEventListener("click", window.limparFiltroAbastecimento);
});