const API_URL_VIAGEM = "http://localhost:8080/viagem"; 

async function cadastroViagem(event) {
  event.preventDefault();

  const responsavel = document.getElementById("selectResponsavel").value;
  const transportadora = document.getElementById("selectTransportadora").value;

  const motorista = document.getElementById("selectMotorista").value;
  const veiculo = document.getElementById("selectVeiculo").value;
  const origem = document.getElementById("selectOrigem").value;
  const destino = document.getElementById("selectDestino").value;
  const quantidadeAnimais = document.getElementById("quantidadeAnimais").value;

  const dataInput = document.getElementById("dataViagem").value;
  const partes = dataInput.split("-"); 
  const dataEmbarque = `${partes[2]}/${partes[1]}/${partes[0]}`;

  const dataInputDesem = document.getElementById("dataDesembarque").value;
  const partesDesem = dataInputDesem.split("-"); 
  const dataDesembarque = `${partesDesem[2]}/${partesDesem[1]}/${partesDesem[0]}`;

  const km = document.getElementById("kmPercorrido").value;
  const valorPorKm = document.getElementById("valorPorKm").value;
  const valorGastoPedagio = document.getElementById("valorPedagios").value;

  const adiantamento = document.getElementById("adiantamento").value;




  const condicao = document.getElementById("selectCondicao").value;

  const response = await fetch(API_URL_VIAGEM, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      responsavel: {id: parseInt(responsavel)},
      transportadora : {id: parseInt(transportadora)},
      motorista: { id: parseInt(motorista)},
      veiculo: { id: parseInt(veiculo) },
      origem: { id: parseInt(origem) },
      destino: { id: parseInt(destino) },
      quantidadeAnimais,
      dataEmbarque,
      dataDesembarque,
      km,
      valorPorKm,
      valorGastoPedagio,
      adiantamento,
      condicao: condicao ? { id: parseInt(condicao) } : null
    })
  });


  if (response.ok) {
    alert("Viagem cadastrada com sucesso!");
    window.location.href = "listar_viagem.html"; // redireciona para listagem
  } else {
    alert("Erro ao cadastrar Viagem. Verifique os dados e tente novamente.");
  }
}

// -------------------

function getViagemIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}


async function carregarViagem() {
  const id = getViagemIdFromUrl();
  if (!id) return;

  try {
    const response = await fetch(`${API_URL_VIAGEM}/${id}`);
    if (!response.ok) throw new Error("Erro ao carregar Viagem");

    const viagem = await response.json();
    document.getElementById("selectResponsavel").value = viagem.responsavel?.id || "";
    document.getElementById("selectTransportadora").value = viagem.transportadora?.id || "";
    document.getElementById("selectMotorista").value = viagem.motorista?.id || "";
    document.getElementById("selectVeiculo").value = viagem.veiculo?.id || "";
    document.getElementById("selectOrigem").value = viagem.origem?.id || "";
    document.getElementById("selectDestino").value = viagem.destino?.id || "";
    document.getElementById("quantidadeAnimais").value = viagem.quantidadeAnimais ?? "";
    
    // converter dd/MM/yyyy -> yyyy-MM-dd para o input
    if (viagem.dataEmbarque) {
      const partes = viagem.dataEmbarque.split("/");
      document.getElementById("dataViagem").value = `${partes[2]}-${partes[1]}-${partes[0]}`;
    }

    // converter dd/MM/yyyy -> yyyy-MM-dd para o input
    if (viagem.dataDesembarque) {
      const partes = viagem.dataDesembarque.split("/");
      document.getElementById("dataDesembarque").value = `${partes[2]}-${partes[1]}-${partes[0]}`;
    }

    document.getElementById("kmPercorrido").value = viagem.km ?? "";
    document.getElementById("valorPorKm").value = viagem.valorPorKm ?? "";
    document.getElementById("valorPedagios").value = viagem.valorGastoPedagio ?? "";
    document.getElementById("adiantamento").value = viagem.adiantamento ?? "";
    document.getElementById("selectCondicao").value = viagem.condicao?.id || "";


  } catch (error) {
    console.error("Erro:", error);
    alert("Não foi possível carregar a Viagem.");
  }
}

// Orquestra a tela de Editar: popula os selects (assincrono) e SO DEPOIS preenche os dados
async function initEditarViagem() {
  // espera todos os selects serem populados antes de setar os valores
  await Promise.all([
    carregarDonos('selectResponsavel'),
    carregarDonos('selectMotorista'),
    carregarVeiculos('selectVeiculo'),
    carregarFazendas('selectOrigem'),
    carregarFazendas('selectDestino'),
    carregarEmpresas('selectTransportadora'),
    carregarCondicoes('selectCondicao')
  ]);

  // agora que as opcoes existem, o .value "pega" corretamente
  await carregarViagem();
}

//---------------------->>


async function filtrarViagensPorData(event) {
  if (event) event.preventDefault();

  const tabela = document.getElementById("tabelaViagens");
  if (!tabela) return;

  const inicio = document.getElementById("dataInicio").value; // input type="date"
  const fim = document.getElementById("dataFim").value;
  const motorista = document.getElementById("filtroMotorista").value.trim();
  const placa = document.getElementById("filtroPlaca").value.trim();

  if (!inicio || !fim) {
    alert("Selecione a data de início e a data final.");
    return;
  }

  if (inicio > fim) {
    alert("A data de início não pode ser maior que a data final.");
    return;
  }

  const params = new URLSearchParams({ inicio, fim });
  if (motorista) params.append("motorista", motorista);
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_VIAGEM}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao filtrar Viagens");

    const viagem = await response.json();
    tabela.innerHTML = "";

    // soma o total das viagens do período e mostra o faturamento
    const somaFat = viagem.reduce((acc, v) => acc + Number(v.total || 0), 0);
    const fat = document.getElementById("faturamentoViagens");
    if (fat) {
      fat.textContent = `Faturamento Viagens: R$ ${formatarBRL(somaFat)}`;
      fat.style.display = "";
    }

    if (viagem.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="15" class="text-center text-muted">
            Nenhuma viagem no intervalo informado.
          </td>
        </tr>
      `;
      return;
    }

    viagem.forEach(a => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${a.responsavel ? a.responsavel.nome : "Sem Responsavel"}</td>
        <td>${a.transportadora ? a.transportadora.nomeEmpresa : "Sem Transportadora"}</td>
        <td>${a.motorista ? a.motorista.nome : "Sem motorista"}</td>
        <td>${a.veiculo ? a.veiculo.placa : "Sem Veiculo"}</td>
        <td>${a.origem ? a.origem.nome_fazenda : "Sem fazenda"}</td>
        <td>${a.destino ? a.destino.nome_fazenda : "Sem fazenda"}</td>
        <td>${a.quantidadeAnimais}</td>
        <td>${a.dataEmbarque}</td>
        <td>${formatarKm(a.km)}</td>
        <td>${a.valorPorKm}</td>
        <td>${a.valorGastoPedagio}</td>
        <td>${a.adiantamento}</td>
        <td>R$${a.total}</td>
        <td class="text-center">${badgeCondicao(a.condicao)}</td>
        
        <td class="text-center">
          <button class="btn btn-sm btn-warning me-2" onclick="window.editarViagem(${a.id})">Editar</button>
          <button class="btn btn-sm btn-danger" onclick="window.deletarViagem(${a.id})">Excluir</button>
        </td>
      `;

      tabela.appendChild(tr);
    });

  } catch (error) {
    console.error("Erro:", error);
    alert("Não foi possível filtrar as Viagens.");
  }
}

//---------------------->>

async function updateViagem(event) {
  event.preventDefault();

  const id = getViagemIdFromUrl();

  const responsavel = document.getElementById("selectResponsavel").value;
  const transportadora = document.getElementById("selectTransportadora").value;

  const motorista = document.getElementById("selectMotorista").value;
  const veiculo = document.getElementById("selectVeiculo").value;
  const origem = document.getElementById("selectOrigem").value;
  const destino = document.getElementById("selectDestino").value;
  const quantidadeAnimais = document.getElementById("quantidadeAnimais").value;

  const dataInput = document.getElementById("dataViagem").value; 
  let data = null;
  if (dataInput) {
    const partes = dataInput.split("-"); // yyyy-MM-dd
    data = `${partes[2]}/${partes[1]}/${partes[0]}`; // dd/MM/yyyy
  }

  const dataDesembarque = document.getElementById("dataDesembarque").value; 
  let dataDesem = null;
  if (dataDesembarque) {
    const partesDesem = dataDesembarque.split("-"); // yyyy-MM-dd
    dataDesem = `${partesDesem[2]}/${partesDesem[1]}/${partesDesem[0]}`; // dd/MM/yyyy
  }

  const kmPercorrido = document.getElementById("kmPercorrido").value;
  const valorPorKm = document.getElementById("valorPorKm").value;
  const valorGastoPedagio = document.getElementById("valorPedagios").value;
  const adiantamento = document.getElementById("adiantamento").value;
  const condicao = document.getElementById("selectCondicao").value;

  const payload = {};

  if(responsavel) payload.responsavel = {id: parseInt(responsavel)};
  if(transportadora) payload.transportadora = {id: parseInt(transportadora)};
  if (motorista) payload.motorista = { id: parseInt(motorista) };
  if (veiculo) payload.veiculo = { id: parseInt(veiculo) };
  if (origem) payload.origem = { id: parseInt(origem) };
  if (destino) payload.destino = { id: parseInt(destino) };

  if (quantidadeAnimais) payload.quantidadeAnimais = parseInt(quantidadeAnimais);
  if (data) payload.dataEmbarque = data;
  if (dataDesem) payload.dataDesembarque = dataDesem;
  if (kmPercorrido) payload.km = parseFloat(kmPercorrido);
  if (valorPorKm) payload.valorPorKm = parseFloat(valorPorKm);
  if (valorGastoPedagio) payload.valorGastoPedagio = parseFloat(valorGastoPedagio);
  if (adiantamento) payload.adiantamento = parseFloat(adiantamento);
  if (condicao) payload.condicao = { id: parseInt(condicao) };

  

  try {
    const response = await fetch(`${API_URL_VIAGEM}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      alert("Viagem atualizada com sucesso!");
      window.location.href = "listar_viagem.html";
    } else {
      const errorText = await response.text();
      console.error("Erro backend:", errorText);
      alert("Erro ao editar Viagem: " + errorText);
    }
  } catch (error) {
    console.error("Erro:", error);
    alert("Erro ao atualizar Viagem.");
  }
}



// -------------------


// selo de cor para a condição (pago = verde, pendente = amarelo)
// formata número no padrão R$ brasileiro (1.234,56)
function formatarBRL(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// km com vírgula só quando é quebrado (250 ou 250,5)
function formatarKm(km) {
  if (km == null) return "";
  return Number(km).toLocaleString("pt-BR", { maximumFractionDigits: 2, useGrouping: false });
}

function badgeCondicao(condicao) {
  const status = condicao && condicao.status ? condicao.status : null;
  if (!status) return '<span class="badge bg-secondary">—</span>';
  const s = status.toLowerCase();
  let cls = "bg-secondary";
  if (s === "pago") cls = "bg-success";
  else if (s === "pendente") cls = "bg-warning text-dark";
  return `<span class="badge ${cls}">${status}</span>`;
}

async function carregarViagensLista() {
  const tabela = document.getElementById("tabelaViagens");
  if (!tabela) return; 

  try {
    const response = await fetch(API_URL_VIAGEM);
    if (!response.ok) throw new Error("Erro ao carregar Viagens");

    const viagem = await response.json();
    tabela.innerHTML = ""; 

    // lista completa: esconde o faturamento (só aparece ao filtrar por data)
    const fat = document.getElementById("faturamentoViagens");
    if (fat) fat.style.display = "none";

    if (viagem.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="15" class="text-center text-muted">
            Nenhuma viagem cadastrada.
          </td>
        </tr>
      `;
      return;
    }

    viagem.forEach(a => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${a.responsavel ? a.responsavel.nome : "Sem Responsavel"}</td>
        <td>${a.transportadora ? a.transportadora.nomeEmpresa : "Sem Transportadora"}</td>
        <td>${a.motorista ? a.motorista.nome : "Sem motorista"}</td>
        <td>${a.veiculo ? a.veiculo.placa : "Sem Veiculo"}</td>
        <td>${a.origem ? a.origem.nome_fazenda : "Sem fazenda"}</td>
        <td>${a.destino ? a.destino.nome_fazenda : "Sem fazenda"}</td>
        <td>${a.quantidadeAnimais}</td>
        <td>${a.dataEmbarque}</td>
        <td>${formatarKm(a.km)}</td>
        <td>${a.valorPorKm}</td>
        <td>${a.valorGastoPedagio}</td>
        <td>${a.adiantamento}</td>
        <td>R$${a.total}</td>
        <td class="text-center">${badgeCondicao(a.condicao)}</td>
        
        <td class="text-center">
        <div class="d-grid gap-1">
          <button class="btn btn-sm btn-warning" onclick="window.editarViagem(${a.id})">Editar</button>
          <button class="btn btn-sm btn-danger" onclick="window.deletarViagem(${a.id})">Excluir</button>
        </div>
      </td>
      `;

      tabela.appendChild(tr);
    });
  } catch (error) {
    console.error("Erro:", error);
    alert("Não foi possível carregar as Viagens.");
  }
}

// 👉 funções expostas no objeto global
window.deletarViagem = async function(id) {
  if (!confirm("Tem certeza que deseja excluir esta Viagem?")) return;

  try {
    const response = await fetch(`${API_URL_VIAGEM}/${id}`, {
      method: "DELETE"
    });

    if (response.ok) {
      alert("Viagem excluída com sucesso!");
      carregarViagensLista();
    } else {
      alert("Erro ao excluir Viagem.");
    }
  } catch (error) {
    console.error("Erro:", error);
    alert("Não foi possível excluir a viagem.");
  }
};

window.editarViagem = function(id) {
  window.location.href = `editar_viagem.html?id=${id}`;
};

// dados fixos do emitente usados no PDF de frete (ainda não estão no banco)
const EMITENTE_PDF = {
  nome: "ITAMAR ALVES DA SILVA",
  cnpj: "65.180.219/0001-65",
  ie: "500109699",
  endereco: "Travessa Ragalzi, 724 - Jardim Progresso",
  cidade: "Anastácio/MS - CEP 79210-000",
  rodape: "Itamar Transporte de Bovinos  ·  CNPJ 65.180.219/0001-65  ·  Anastácio/MS",
  pagamento: [
    ["Favorecido", "ITAMAR ALVES DA SILVA"],
    ["Banco", "Bradesco (237)"],
    ["Agência", "174"],
    ["Conta-Corrente", "42686"],
    ["CNPJ", "65.180.219/0001-65"]
  ],
  pix: "PIX (CNPJ): 65.180.219/0001-65"
};

const LOGO_PDF_URL = "../../img/logo-itamar.jpg";

// carrega uma imagem e devolve em base64 (dataURL) para o jsPDF
async function carregarImagemBase64(url) {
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

// gera e baixa o PDF das viagens do período/filtros atuais
window.baixarPdfViagens = async function () {
  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
  const motorista = document.getElementById("filtroMotorista").value.trim();
  const placa = document.getElementById("filtroPlaca").value.trim();
  const chkPagamento = document.getElementById("chkDadosPagamento");
  const mostrarPagamento = !!(chkPagamento && chkPagamento.checked);

  if (!inicio || !fim) {
    alert("Selecione a data de início e a data final para baixar o PDF.");
    return;
  }
  if (inicio > fim) {
    alert("A data de início não pode ser maior que a data final.");
    return;
  }

  const params = new URLSearchParams({ inicio, fim });
  if (motorista) params.append("motorista", motorista);
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_VIAGEM}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao buscar viagens para o PDF");

    const viagens = await response.json();
    if (viagens.length === 0) {
      alert("Nenhuma viagem no período informado.");
      return;
    }

    // ===== cores e medidas (A4 paisagem, em pt) =====
    const COR_PRINCIPAL = [11, 74, 85];     // verde-petróleo escuro
    const COR_DESTAQUE = [26, 128, 140];    // verde-petróleo claro (títulos)
    const COR_FUNDO = [232, 242, 243];      // fundo claro das linhas
    const COR_TEXTO = [40, 40, 40];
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
      doc.text(EMITENTE_PDF.rodape, larguraPagina / 2, alturaPagina - 6.5, { align: "center" });
    }

    // ===== dados da tabela de viagens =====
    // "quebrarLinha": fazenda e cidade em duas linhas (true) ou numa linha só (false, mais compacto)
    const fazendaComCidade = (f, quebrarLinha) => {
      if (!f) return "";
      if (!(f.municipio && f.municipio.nome)) return f.nome_fazenda || "";
      return `${f.nome_fazenda || ""}${quebrarLinha ? "\n" : " - "}${f.municipio.nome}`;
    };

    const head = [[
      "RESPONSÁVEL", "TRANSP.", "MOTORISTA", "PLACA", "ORIGEM", "DESTINO",
      "ANIMAIS", "DATA\nEMBARQUE", "DATA\nDESEMBARQUE", "KM", "R$/KM", "PEDÁGIOS",
      "ADIANT.", "TOTAL", "SITUAÇÃO"
    ]];

    const somaTotal = viagens.reduce((soma, v) => soma + Number(v.total || 0), 0);

    const montarCorpo = quebrarLinha => viagens.map(v => [
      v.responsavel ? v.responsavel.nome : "",
      v.transportadora ? v.transportadora.nomeEmpresa : "",
      v.motorista ? v.motorista.nome : "",
      v.veiculo ? v.veiculo.placa : "",
      fazendaComCidade(v.origem, quebrarLinha),
      fazendaComCidade(v.destino, quebrarLinha),
      v.quantidadeAnimais ?? "",
      v.dataEmbarque ?? "",
      v.dataDesembarque ?? "",
      formatarKm(v.km),
      `R$ ${formatarBRL(v.valorPorKm)}`,
      `R$ ${formatarBRL(v.valorGastoPedagio)}`,
      `R$ ${formatarBRL(v.adiantamento)}`,
      `R$ ${formatarBRL(v.total)}`,
      (v.condicao && v.condicao.status ? v.condicao.status : "").toUpperCase()
    ]);

    // larguras proporcionais (soma = largura útil): iguais à referência quando fazenda/cidade
    // ficam em duas linhas; no modo de uma linha, origem e destino ganham mais espaço
    const PESOS_DUAS_LINHAS = [122, 78, 80, 70, 98, 118, 60, 76, 94, 46, 66, 68, 72, 90, 82];
    const PESOS_UMA_LINHA   = [112, 52, 58, 54, 144, 150, 50, 66, 80, 38, 54, 56, 54, 82, 62];
    const larguraColunas = quebrarLinha => {
      const pesos = quebrarLinha ? PESOS_DUAS_LINHAS : PESOS_UMA_LINHA;
      const somaPesos = pesos.reduce((a, b) => a + b, 0);
      const estilos = {};
      pesos.forEach((p, i) => { estilos[i] = { cellWidth: (p / somaPesos) * larguraUtil }; });
      estilos[13].fontStyle = "bold";
      return estilos;
    };

    const opcoesTabela = (cfg, startY, extras) => Object.assign({
      head: head,
      body: montarCorpo(cfg.quebrarLinha),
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
      columnStyles: larguraColunas(cfg.quebrarLinha)
    }, extras);

    // tamanhos da tabela, do maior para o menor
    const T = {
      grande:  { fonte: 7,   fonteCab: 6.5, espaco: 3,   alturaLinha: 32, alturaCab: 26, quebrarLinha: true },
      medio:   { fonte: 7,   fonteCab: 6.5, espaco: 2.5, alturaLinha: 24, alturaCab: 24, quebrarLinha: true },
      normal:  { fonte: 7,   fonteCab: 6.5, espaco: 2,   alturaLinha: 0,  alturaCab: 22, quebrarLinha: true },
      menor:   { fonte: 6.5, fonteCab: 6,   espaco: 1.5, alturaLinha: 0,  alturaCab: 20, quebrarLinha: true },
      linha65: { fonte: 6.5, fonteCab: 6,   espaco: 1.5, alturaLinha: 0,  alturaCab: 18, quebrarLinha: false },
      linha6:  { fonte: 6,   fonteCab: 5.5, espaco: 1.2, alturaLinha: 0,  alturaCab: 16, quebrarLinha: false },
      linha55: { fonte: 5.5, fonteCab: 5,   espaco: 1,   alturaLinha: 0,  alturaCab: 14, quebrarLinha: false },
      linha5:  { fonte: 5,   fonteCab: 5,   espaco: 0.8, alturaLinha: 0,  alturaCab: 13, quebrarLinha: false }
    };

    // bloco CLIENTE só aparece quando todas as viagens são do mesmo cliente
    const clientes = [...new Set(viagens.map(v => (v.responsavel ? v.responsavel.nome : "").trim()))];
    const temCliente = clientes.length === 1 && !!clientes[0];

    // posição onde a tabela começa, conforme o cabeçalho (normal ou compacto)
    const inicioTabelaPara = compacto =>
      compacto ? (temCliente ? 104 : 80) : (temCliente ? 162 : 132);

    const MAX_VIAGENS_UMA_PAGINA = 35;
    // altura dos blocos de baixo: com os dados de pagamento ou só o quadro do total
    const alturaBlocos = mostrarPagamento ? 116 : 66;
    const limiteTabela = alturaPagina - alturaRodape - 10 - alturaBlocos - 14;

    // até 35 viagens: escolhe o maior layout que deixa tudo em uma página só
    // (primeiro com o cabeçalho normal, depois com o cabeçalho compacto)
    // mais de 35: tamanho normal e segue para a 2ª página
    let layout = { compacto: false, cfg: T.normal };
    if (viagens.length <= MAX_VIAGENS_UMA_PAGINA) {
      const candidatos = [
        { compacto: false, cfg: T.grande },
        { compacto: false, cfg: T.medio },
        { compacto: false, cfg: T.normal },
        { compacto: false, cfg: T.menor },
        { compacto: true,  cfg: T.normal },
        { compacto: true,  cfg: T.menor },
        { compacto: true,  cfg: T.linha65 },
        { compacto: true,  cfg: T.linha6 },
        { compacto: true,  cfg: T.linha55 },
        { compacto: true,  cfg: T.linha5 }
      ];
      layout = candidatos[candidatos.length - 1];
      for (const c of candidatos) {
        // testa num PDF rascunho e mede onde a tabela termina
        const rascunho = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
        rascunho.autoTable(opcoesTabela(c.cfg, inicioTabelaPara(c.compacto)));
        if (rascunho.internal.getNumberOfPages() === 1 && rascunho.lastAutoTable.finalY <= limiteTabela) {
          layout = c;
          break;
        }
      }
    }

    // ===== cabeçalho =====
    // medidas do cabeçalho normal (igual à referência) e do compacto (para muitas viagens)
    const H = layout.compacto
      ? { logoY: 13, logoL: 82, logoA: 50, xEmit: 125, yNome: 25, tamNome: 12, yLinhas: [37, 47, 57], tamLinhas: 8,
          quadroY: 13, quadroA: 46, yTitulo: 33, tamTitulo: 14, yEmissao: 48, ySep: 70, yRotCliente: 83, yCliente: 95 }
      : { logoY: 18, logoL: 145, logoA: 88, xEmit: 200, yNome: 40, tamNome: 15, yLinhas: [56, 70, 84], tamLinhas: 9.5,
          quadroY: 20, quadroA: 62, yTitulo: 46, tamTitulo: 17, yEmissao: 64, ySep: 118, yRotCliente: 133, yCliente: 147 };

    try {
      const logo = await carregarImagemBase64(LOGO_PDF_URL);
      doc.addImage(logo, "JPEG", margem, H.logoY, H.logoL, H.logoA);
    } catch (e) {
      console.warn("Não foi possível carregar a logo do PDF:", e);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(H.tamNome);
    doc.setTextColor(...COR_PRINCIPAL);
    doc.text(EMITENTE_PDF.nome, H.xEmit, H.yNome);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(H.tamLinhas);
    doc.setTextColor(...COR_CINZA);
    doc.text(`CNPJ: ${EMITENTE_PDF.cnpj}     IE: ${EMITENTE_PDF.ie}`, H.xEmit, H.yLinhas[0]);
    doc.text(EMITENTE_PDF.endereco, H.xEmit, H.yLinhas[1]);
    doc.text(EMITENTE_PDF.cidade, H.xEmit, H.yLinhas[2]);

    // quadro "RELATÓRIO DE FRETE"
    const larguraQuadro = 200;
    const xQuadro = larguraPagina - margem - larguraQuadro;
    doc.setFillColor(...COR_PRINCIPAL);
    doc.roundedRect(xQuadro, H.quadroY, larguraQuadro, H.quadroA, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(H.tamTitulo);
    doc.text("RELATÓRIO DE FRETE", xQuadro + larguraQuadro / 2, H.yTitulo, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Emissão: ${dd}/${mm}/${aaaa}`, xQuadro + larguraQuadro / 2, H.yEmissao, { align: "center" });

    // linha separadora
    doc.setDrawColor(...COR_LINHA);
    doc.setLineWidth(0.8);
    doc.line(margem, H.ySep, larguraPagina - margem, H.ySep);

    // ===== bloco CLIENTE =====
    if (temCliente) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...COR_DESTAQUE);
      doc.text("CLIENTE", margem, H.yRotCliente);
      doc.setFontSize(10);
      doc.setTextColor(...COR_TEXTO);
      doc.text(clientes[0].toUpperCase(), margem, H.yCliente);
    }

    // ===== tabela de viagens =====
    doc.autoTable(opcoesTabela(layout.cfg, inicioTabelaPara(layout.compacto), { didDrawPage: desenharFaixas }));

    // ===== blocos inferiores: pagamento (opcional) e total =====
    // (só vai para outra página quando passa de 35 viagens)
    let yBlocos = doc.lastAutoTable.finalY + 14;
    if (yBlocos + alturaBlocos > alturaPagina - alturaRodape - 10) {
      doc.addPage();
      desenharFaixas();
      yBlocos = 30;
    }

    // --- DADOS PARA PAGAMENTO (só quando o checkbox "Dados pagamento" está marcado) ---
    if (mostrarPagamento) {
      const xPag = margem;
      const larguraPag = 231;
      const yPag = yBlocos - 6;
      const alturaCabPag = 20;
      const alturaLinhaPag = 13.5;
      const alturaPag = alturaCabPag + EMITENTE_PDF.pagamento.length * alturaLinhaPag + 30;

      doc.setFillColor(...COR_PRINCIPAL);
      doc.roundedRect(xPag, yPag, larguraPag, alturaCabPag + 6, 5, 5, "F");
      doc.setFillColor(255, 255, 255);
      doc.rect(xPag, yPag + alturaCabPag, larguraPag, 8, "F");
      doc.setDrawColor(...COR_PRINCIPAL);
      doc.setLineWidth(1);
      doc.roundedRect(xPag, yPag, larguraPag, alturaPag, 5, 5, "S");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text("DADOS PARA PAGAMENTO", xPag + 10, yPag + 13.5);

      let yPagLinha = yPag + alturaCabPag + 12;
      EMITENTE_PDF.pagamento.forEach(([rotulo, valor]) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...COR_CINZA);
        doc.text(rotulo, xPag + 10, yPagLinha);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...COR_TEXTO);
        doc.text(valor, xPag + larguraPag - 10, yPagLinha, { align: "right" });
        yPagLinha += alturaLinhaPag;
      });

      doc.setFillColor(...COR_FUNDO);
      doc.roundedRect(xPag + 6, yPagLinha - 7, larguraPag - 12, 17, 3, 3, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...COR_PRINCIPAL);
      doc.text(EMITENTE_PDF.pix, xPag + larguraPag / 2, yPagLinha + 4.5, { align: "center" });
    }

    // --- VALOR TOTAL A RECEBER ---
    const larguraTotal = 230;
    const xTotal = larguraPagina - margem - larguraTotal;
    const yTotal = yBlocos - 1;
    doc.setFillColor(...COR_PRINCIPAL);
    doc.roundedRect(xTotal, yTotal, larguraTotal, 64, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("VALOR TOTAL A RECEBER", xTotal + larguraTotal / 2, yTotal + 20, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    doc.text(`R$ ${formatarBRL(somaTotal)}`, xTotal + larguraTotal / 2, yTotal + 47, { align: "center" });

    doc.save(`FRETES_${dd}_${mm}_${aaaa}.pdf`);

  } catch (error) {
    console.error("Erro:", error);
    alert("Não foi possível gerar o PDF.");
  }
};

// gera e baixa o Excel das viagens do período/filtros atuais
window.baixarExcelViagens = async function () {
  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
  const motorista = document.getElementById("filtroMotorista").value.trim();
  const placa = document.getElementById("filtroPlaca").value.trim();

  if (!inicio || !fim) {
    alert("Selecione a data de início e a data final para baixar o Excel.");
    return;
  }
  if (inicio > fim) {
    alert("A data de início não pode ser maior que a data final.");
    return;
  }

  const params = new URLSearchParams({ inicio, fim });
  if (motorista) params.append("motorista", motorista);
  if (placa) params.append("placa", placa);

  try {
    const response = await fetch(`${API_URL_VIAGEM}/filtro?${params.toString()}`);
    if (!response.ok) throw new Error("Erro ao buscar viagens para o Excel");

    const viagens = await response.json();
    if (viagens.length === 0) {
      alert("Nenhuma viagem no período informado.");
      return;
    }

    const head = [
      "RESPONSAVEL", "TRANSPORTADORA", "MOTORISTA", "PLACA", "ORIGEM", "DESTINO",
      "ANIMAIS", "DATA EMBARQUE", "DATA DESEMBARQUE", "KM", "R$ KM", "PEDAGIOS",
      "ADIANTAMENTO", "TOTAL", "SITUAÇÃO"
    ];

    let somaTotal = 0;
    const body = viagens.map(v => {
      somaTotal += Number(v.total || 0);
      return [
        v.responsavel ? v.responsavel.nome : "",
        v.transportadora ? v.transportadora.nomeEmpresa : "",
        v.motorista ? v.motorista.nome : "",
        v.veiculo ? v.veiculo.placa : "",
        v.origem ? v.origem.nome_fazenda : "",
        v.destino ? v.destino.nome_fazenda : "",
        v.quantidadeAnimais ?? "",
        v.dataEmbarque ?? "",
        v.dataDesembarque ?? "",
        v.km ?? "",
        Number(v.valorPorKm || 0),
        Number(v.valorGastoPedagio || 0),
        Number(v.adiantamento || 0),
        Number(v.total || 0),
        (v.condicao && v.condicao.status ? v.condicao.status : "").toUpperCase()
      ];
    });

    body.push(["", "", "", "", "", "", "", "", "", "", "", "", "", "", ""]);
    body.push(["TOTAL", somaTotal, "", "", "", "", "", "", "", "", "", "", "", "", ""]);

    const planilha = [head, ...body];
    const ws = XLSX.utils.aoa_to_sheet(planilha);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Viagens");

    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2, "0");
    const mm = String(hoje.getMonth() + 1).padStart(2, "0");
    const aaaa = hoje.getFullYear();
    XLSX.writeFile(wb, `FRETES_${dd}_${mm}_${aaaa}.xlsx`);

  } catch (error) {
    console.error("Erro:", error);
    alert("Não foi possível gerar o Excel.");
  }
};


document.addEventListener("DOMContentLoaded", () => {
  carregarViagensLista();

  const btnFiltrar = document.getElementById("btnFiltrar");
  if (btnFiltrar) {
    btnFiltrar.addEventListener("click", filtrarViagensPorData);
  }

  const btnPdf = document.getElementById("btnPdf");
  if (btnPdf) {
    btnPdf.addEventListener("click", window.baixarPdfViagens);
  }

  
  const btnLimpar = document.getElementById("btnLimpar");
  if (btnLimpar) {
    btnLimpar.addEventListener("click", () => {
      
      document.getElementById("dataInicio").value = "";
      document.getElementById("dataFim").value   = "";
      document.getElementById("filtroMotorista").value = "";
      document.getElementById("filtroPlaca").value = "";

      
      carregarViagensLista();
    });
  }

  const btnExcel = document.getElementById("btnExcel");
  if (btnExcel) {
    btnExcel.addEventListener("click", window.baixarExcelViagens);
  }

  
});