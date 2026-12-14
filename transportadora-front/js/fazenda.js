const API_URL_FAZENDA = "http://localhost:8080/fazenda"; 

async function cadastroFazenda(event) {
  event.preventDefault();

  const nome_fazenda = document.getElementById("nome").value;
  const donoId = document.getElementById("selectDono").value;
  const municipioId = document.getElementById("selectMuni").value;

  const response = await fetch(API_URL_FAZENDA, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nome_fazenda,
      dono: { id: parseInt(donoId) },
      municipio: { id: parseInt(municipioId) }
    })
  }).catch(() => null);
  if (!response) return avisar(SEM_RESPOSTA_AO_SALVAR, "erro");

  if (response.ok) {
    avisarNaProximaTela("Fazenda cadastrada com sucesso!", "sucesso");
    window.location.href = "listar_fazenda.html"; // redireciona para listagem
  } else {
    avisar("Erro ao cadastrar fazenda. Verifique os dados e tente novamente.", "erro");
  }
}

// -------------------

function getFazendaIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}


async function carregarFazenda() {
  const selectDono = document.getElementById("selectDono");
  if (!selectDono) return; // não está na tela de fazenda

  const id = getFazendaIdFromUrl();
  if (!id) return;

  try {
    const response = await fetch(`${API_URL_FAZENDA}/${id}`);
    if (!response.ok) throw new Error("Erro ao carregar Fazenda");

    const fazenda = await response.json();
    document.getElementById("nome").value = fazenda.nome_fazenda;
    document.getElementById("selectDono").value = fazenda.dono.id;
    document.getElementById("selectMuni").value = fazenda.municipio.id;
    
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar a fazenda.", "erro");
  }
}

// Editar fazenda: popula os selects (assincrono) e SO DEPOIS preenche os dados
async function initEditarFazenda() {
  await Promise.all([
    carregarDonos('selectDono'),
    carregarMunicipios('selectMuni')
  ]);

  await carregarFazenda();
}

// atualiza os dados do usuário
async function updateFazenda(event) {
  event.preventDefault();

  const id = getFazendaIdFromUrl();
  const nome = document.getElementById("nome").value;
  const donoId = document.getElementById("selectDono").value;
  const municipioId = document.getElementById("selectMuni").value;

  // monta o JSON só com os campos preenchidos
  const payload = {};
  if(nome) payload.nome_fazenda = nome;
  if (donoId) payload.dono = {id: parseInt(donoId)};
  if (municipioId) payload.municipio = {id: parseInt(municipioId)};

  try {
    const response = await fetch(`${API_URL_FAZENDA}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      avisarNaProximaTela("Fazenda atualizada com sucesso!", "sucesso");
      window.location.href = "listar_fazenda.html";
    } else {
      avisar("Erro ao editar fazenda. Verifique os dados e tente novamente.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar(SEM_RESPOSTA_AO_SALVAR, "erro");
  }
}


// -------------------


async function carregarFazendas(selectId) {
  try {
    const response = await fetch(API_URL_FAZENDA);
    if (!response.ok) {
      throw new Error("Erro ao carregar Fazendas");
    }

    const fazendas = await response.json();
    const select = document.getElementById(selectId);

    // limpa o select (mantém apenas "Selecione...")
    select.innerHTML = '<option value="">Selecione...</option>';

    fazendas.forEach(v => {
      const option = document.createElement("option");
      option.value = v.id; 
      option.textContent = v.nome_fazenda; 
      option.dataset.detalhe = [v.municipio?.nome?.trim(), v.dono?.nome?.trim()].filter(Boolean).join(", "); // diferencia nomes repetidos
      select.appendChild(option);
    });
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar as fazendas.", "erro");
  }
}


async function carregarFazendasLista() {
  const tabela = document.getElementById("tabelaFazendas");
  if (!tabela) return; 

  try {
    const response = await fetch(API_URL_FAZENDA);
    if (!response.ok) throw new Error("Erro ao carregar Fazendas");

    const fazenda = await response.json();
    tabela.innerHTML = ""; 

    if (fazenda.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="5" class="text-center text-muted">
            Nenhuma fazenda cadastrada.
          </td>
        </tr>
      `;
      return;
    }

    fazenda.forEach(a => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${a.id}</td>
        <td>${a.nome_fazenda}</td>
        <td>${a.dono ? a.dono.nome : "Sem dono"}</td>
        <td>${a.municipio ? a.municipio.nome : "Sem município"}</td>
        ${acoesDaLista("Fazenda", a.id)}
      `;

      tabela.appendChild(tr);
    });
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar as fazendas.", "erro");
  }
}

// 👉 funções expostas no objeto global
window.deletarFazenda = async function(id) {
  if (!await confirmarExclusao("Fazenda", id, "esta fazenda", ["Nome", "Proprietário", "Município"])) return;

  try {
    const response = await fetch(`${API_URL_FAZENDA}/${id}`, {
      method: "DELETE"
    });

    if (response.ok) {
      avisar("Fazenda excluída com sucesso!", "sucesso");
      carregarFazendasLista();
    } else {
      avisar("Erro ao excluir fazenda. Veja se ainda está em uso.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível excluir a fazenda.", "erro");
  }
};

window.editarFazenda = function(id) {
  window.location.href = `editar_fazenda.html?id=${id}`;
};

// garante o carregamento inicial (só chama se existir tabela)  
document.addEventListener("DOMContentLoaded", () => {
  carregarFazendasLista();
});