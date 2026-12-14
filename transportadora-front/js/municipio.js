const API_URL_MUNICIPIO = "http://localhost:8080/municipio"; // ajuste conforme seu endpoint

async function cadastroMunicipio(event) {
  event.preventDefault();

  const nome = document.getElementById("nome").value;
  const estado = document.getElementById("estado").value;

  const response = await fetch(API_URL_MUNICIPIO, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nome, estado })
  }).catch(() => null);
  if (!response) return avisar(SEM_RESPOSTA_AO_SALVAR, "erro");

  if (response.ok) {
    avisarNaProximaTela("Município cadastrado com sucesso!", "sucesso");
    window.location.href = "listar_municipio.html"; // redireciona para listagem
  } else {
    avisar("Erro ao cadastrar município. Verifique os dados e tente novamente.", "erro");
  }
}

// <---->
function getMunicipioIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

// carrega dados do usuário para preencher os campos
async function carregarMunicipio() {
  const inputEstado = document.getElementById("estado");
  if (!inputEstado) return; // não está na tela de município

  const id = getMunicipioIdFromUrl();
  if (!id) return;

  try {
    const response = await fetch(`${API_URL_MUNICIPIO}/${id}`);
    if (!response.ok) throw new Error("Erro ao carregar Município");

    const municipio = await response.json();
    document.getElementById("nome").value = municipio.nome;
    document.getElementById("estado").value = municipio.estado;
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar o município.", "erro");
  }
}

// atualiza os dados do usuário
async function updateMunicipio(event) {
  event.preventDefault();

  const id = getMunicipioIdFromUrl();
  const nome = document.getElementById("nome").value;
  const estado = document.getElementById("estado").value;

  // monta o JSON só com os campos preenchidos
  const payload = {};
  if (nome) payload.nome = nome;
  if (estado) payload.estado = estado;

  try {
    const response = await fetch(`${API_URL_MUNICIPIO}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      avisarNaProximaTela("Município atualizado com sucesso!", "sucesso");
      window.location.href = "listar_municipio.html";
    } else {
      avisar("Erro ao editar município. Verifique os dados e tente novamente.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar(SEM_RESPOSTA_AO_SALVAR, "erro");
  }
}


async function carregarMunicipios(selectId) {
  try {
    const response = await fetch(API_URL_MUNICIPIO);
    if (!response.ok) {
      throw new Error("Erro ao carregar Municipios");
    }

    const municipios = await response.json();
    const select = document.getElementById(selectId);

    // limpa o select (mantém apenas "Selecione...")
    select.innerHTML = '<option value="">Selecione...</option>';

    municipios.forEach(u => {
      const option = document.createElement("option");
      option.value = u.id;             
      option.textContent = u.nome;     
      select.appendChild(option);
    });
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar os municípios.", "erro");
  }
}



async function carregarMunicipiosLista() {
  const tabela = document.getElementById("tabelaMunicipios");
  if (!tabela) return; 

  try {
    const response = await fetch(API_URL_MUNICIPIO);
    if (!response.ok) throw new Error("Erro ao carregar municípios");

    const municipio = await response.json();
    tabela.innerHTML = ""; 

    if (municipio.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="4" class="text-center text-muted">
            Nenhum município cadastrado.
          </td>
        </tr>
      `;
      return;
    }

    municipio.forEach(a => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${a.id}</td>
        <td>${a.nome}</td>
        <td>${a.estado}</td>
        ${acoesDaLista("Municipio", a.id)}
      `;

      tabela.appendChild(tr);
    });
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar os municípios.", "erro");
  }
}

// 👉 funções expostas no objeto global
window.deletarMunicipio = async function(id) {
  if (!await confirmarExclusao("Municipio", id, "este município", ["Município", "Estado"])) return;

  try {
    const response = await fetch(`${API_URL_MUNICIPIO}/${id}`, {
      method: "DELETE"
    });

    if (response.ok) {
      avisar("Município excluído com sucesso!", "sucesso");
      carregarMunicipiosLista();
    } else {
      avisar("Erro ao excluir município. Veja se ainda está em uso.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível excluir o município.", "erro");
  }
};

window.editarMunicipio = function(id) {
  window.location.href = `editar_municipio.html?id=${id}`;
};

// garante o carregamento inicial (só chama se existir tabela)
document.addEventListener("DOMContentLoaded", () => {
  carregarMunicipiosLista();
  carregarMunicipio();
});