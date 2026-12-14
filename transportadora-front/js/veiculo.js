const API_URL_VEICULO = "http://localhost:8080/veiculo";
const TIPOS_VEICULO = { CAMINHAO: "Caminhão", CARRETA: "Carreta" };

// Cadastrar veículo
async function cadastrarVeiculo(event) {
  event.preventDefault();

  const modelo = document.getElementById("modelo").value;
  const placa = document.getElementById("placa").value;
  const tipo = document.getElementById("tipo").value;

  const response = await fetch(API_URL_VEICULO, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modelo, placa, tipo })
  }).catch(() => null);
  if (!response) return avisar(SEM_RESPOSTA_AO_SALVAR, "erro");

  if (response.ok) {
    avisarNaProximaTela("Veículo cadastrado com sucesso!", "sucesso");
    window.location.href = "listar_veiculo.html";
  } else {
    avisar(await mensagemDoErro(response, "Erro ao cadastrar veículo. Verifique os dados e tente novamente."), "erro");
  }
}

// Pega o id da URL
function getVeiculoIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

// Carrega dados para preencher os campos na tela de edição
async function carregarVeiculo() {
  const inputModelo = document.getElementById("modelo");
  if (!inputModelo) return; // não está na tela de veículo

  const id = getVeiculoIdFromUrl();
  if (!id) return;

  try {
    const response = await fetch(`${API_URL_VEICULO}/${id}`);

    if (!response.ok) {
      throw new Error("Erro ao carregar veículo");
    }

    const veiculo = await response.json();

    document.getElementById("modelo").value = veiculo.modelo;
    document.getElementById("placa").value = veiculo.placa;
    document.getElementById("tipo").value = veiculo.tipo ?? "";

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar o veículo.", "erro");
  }
}

// Atualizar veículo
async function updateVeiculo(event) {
  event.preventDefault();

  const id = getVeiculoIdFromUrl();

  const modelo = document.getElementById("modelo").value;
  const placa = document.getElementById("placa").value;
  const tipo = document.getElementById("tipo").value;

  const payload = {};

  if (modelo) payload.modelo = modelo;
  if (placa) payload.placa = placa;
  if (tipo) payload.tipo = tipo;

  try {
    const response = await fetch(`${API_URL_VEICULO}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      avisarNaProximaTela("Veículo atualizado com sucesso!", "sucesso");
      window.location.href = "listar_veiculo.html";
    } else {
      avisar(await mensagemDoErro(response, "Erro ao editar veículo. Verifique os dados e tente novamente."), "erro");
    }

  } catch (error) {
    console.error("Erro:", error);
    avisar(SEM_RESPOSTA_AO_SALVAR, "erro");
  }
}

// Carregar veículos em um select.
// A carreta só aparece nas despesas: frete e abastecimento são do caminhão
async function carregarVeiculos(selectId) {
  const soCaminhao = !document.getElementById("valorDespesa");

  try {
    const response = await fetch(API_URL_VEICULO);

    if (!response.ok) {
      throw new Error("Erro ao carregar veículos");
    }

    const veiculos = await response.json();
    const select = document.getElementById(selectId);

    if (!select) return;

    select.innerHTML = '<option value="">Selecione...</option>';

    veiculos.filter(v => !soCaminhao || v.tipo !== "CARRETA").forEach(v => {
      const option = document.createElement("option");

      option.value = v.id;
      option.textContent = `${v.modelo} - ${v.placa}`;

      select.appendChild(option);
    });

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar os veículos.", "erro");
  }
}

// Listar veículos na tabela
async function carregarVeiculosLista() {
  const tabela = document.getElementById("tabelaVeiculos");

  if (!tabela) return;

  try {
    const response = await fetch(API_URL_VEICULO);

    if (!response.ok) {
      throw new Error("Erro ao carregar veículos");
    }

    const veiculos = await response.json();

    tabela.innerHTML = "";

    if (veiculos.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="5" class="text-center text-muted">
            Nenhum veículo cadastrado.
          </td>
        </tr>
      `;
      return;
    }

    veiculos.forEach(v => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${v.id}</td>
        <td>${v.modelo}</td>
        <td>${v.placa}</td>
        <td>${TIPOS_VEICULO[v.tipo] ?? ""}</td>
        ${acoesDaLista("Veiculo", v.id)}
      `;

      tabela.appendChild(tr);
    });

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar os veículos.", "erro");
  }
}

// Excluir veículo
async function deletarVeiculo(id) {
  if (!await confirmarExclusao("Veiculo", id, "este veículo", ["Modelo", "Placa", "Tipo"])) return;

  try {
    const response = await fetch(`${API_URL_VEICULO}/${id}`, {
      method: "DELETE"
    });

    if (response.ok) {
      avisar("Veículo excluído com sucesso!", "sucesso");
      carregarVeiculosLista();
    } else {
      avisar("Erro ao excluir veículo. Veja se ainda está em uso.", "erro");
    }

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível excluir o veículo.", "erro");
  }
}

// Editar veículo
function editarVeiculo(id) {
  window.location.href = `editar_veiculo.html?id=${id}`;
}

// Executa quando a página carregar
document.addEventListener("DOMContentLoaded", () => {
  carregarVeiculosLista();
  carregarVeiculo();
});