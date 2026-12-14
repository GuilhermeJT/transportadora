const API_URL_EMPRESA = "http://localhost:8080/empresa"; // ajuste conforme seu endpoint

async function cadastroEmpresa(event) {
  event.preventDefault();

  const cnpj = document.getElementById("cnpj").value;
  const nomeEmpresa = document.getElementById("nomeEmpresa").value;

  const response = await fetch(API_URL_EMPRESA, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cnpj, nomeEmpresa})
  }).catch(() => null);
  if (!response) return avisar(SEM_RESPOSTA_AO_SALVAR, "erro");

  if (response.ok) {
    avisarNaProximaTela("Empresa cadastrada com sucesso!", "sucesso");
    window.location.href = "cadastro_empresa.html"; // redireciona para listagem
  } else {
    avisar("Erro ao cadastrar empresa. Verifique os dados e tente novamente.", "erro");
  }
}



async function carregarEmpresas(selectId) {
  const select = document.getElementById(selectId);

  // se não existir esse select na página, não faz nada
  if (!select) return;

  try {
    const response = await fetch(API_URL_EMPRESA);

    if (!response.ok) {
      throw new Error("Erro ao carregar empresas");
    }

    const empresas = await response.json();

    const escolhido = select.value; // se a lista recarregar, mantém o que já estava escolhido
    select.innerHTML = '<option value="">Selecione...</option>';

    empresas.forEach(empresa => {
      const option = document.createElement("option");
      option.value = empresa.id;
      option.textContent = empresa.nomeEmpresa;
      option.dataset.detalhe = empresa.cnpj ?? ""; // diferencia nomes repetidos
      select.appendChild(option);
    });
    select.value = escolhido;

  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar as empresas.", "erro");
  }
}






function getEmpresaIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}


// atualiza os dados da empresa
async function updateEmpresa(event) {
  event.preventDefault();

  const id = getEmpresaIdFromUrl();
  const cnpj = document.getElementById("cnpj").value;
  const nomeEmpresa = document.getElementById("nomeEmpresa").value;

  // monta o JSON só com os campos preenchidos
  const payload = {};
  if (cnpj) payload.cnpj = cnpj;
  if (nomeEmpresa) payload.nomeEmpresa = nomeEmpresa;

  try {
    const response = await fetch(`${API_URL_EMPRESA}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      avisarNaProximaTela("Empresa atualizada com sucesso!", "sucesso");
      window.location.href = "listar_empresa.html";
    } else {
      avisar("Erro ao editar empresa. Verifique os dados e tente novamente.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar(SEM_RESPOSTA_AO_SALVAR, "erro");
  }
}




//------------>
// Listar Empresas
async function carregarEmpresasLista() {
  const tabela = document.getElementById("tabelaEmpresas");
  if (!tabela) return; // só executa se existir a tabela na página

  try {
    const response = await fetch(API_URL_EMPRESA);
    if (!response.ok) throw new Error("Erro ao carregar empresas");

    const empresas = await response.json();
    tabela.innerHTML = "";

    if (empresas.length === 0) {
      tabela.innerHTML = `
        <tr>
          <td colspan="4" class="text-center text-muted">
            Nenhuma empresa cadastrada.
          </td>
        </tr>
      `;
      return;
    }

    empresas.forEach(v => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${v.id}</td>
        <td>${v.cnpj}</td>
        <td>${v.nomeEmpresa}</td>
        ${acoesDaLista("Empresa", v.id)}
      `;
      tabela.appendChild(tr);
    });
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar as empresas.", "erro");
  }
}

// Excluir veículo
async function deletarEmpresa(id) {
  if (!await confirmarExclusao("Empresa", id, "esta empresa", ["Empresa", "CNPJ"])) return;

  try {
    const response = await fetch(`${API_URL_EMPRESA}/${id}`, {
      method: "DELETE"
    });

    if (response.ok) {
      avisar("Empresa excluída com sucesso!", "sucesso");
      await carregarEmpresasLista();
    } else {
      avisar("Erro ao excluir empresa. Veja se ainda está em uso.", "erro");
    }
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível excluir a empresa.", "erro");
  }
}

// Editar veículo
function editarEmpresa(id) {
  window.location.href = `editar_empresa.html?id=${id}`;
}





// carrega os dados da empresa para a tela de edição
async function carregarEmpresa() {
  const inputCnpj = document.getElementById("cnpj");
  if (!inputCnpj) return; // não está na tela de empresa

  const id = getEmpresaIdFromUrl();
  if (!id) return;

  try {
    const response = await fetch(`${API_URL_EMPRESA}/${id}`);
    if (!response.ok) throw new Error("Erro ao carregar empresa");

    const empresa = await response.json();
    document.getElementById("cnpj").value = empresa.cnpj ?? "";
    document.getElementById("nomeEmpresa").value = empresa.nomeEmpresa ?? "";
  } catch (error) {
    console.error("Erro:", error);
    avisar("Não foi possível carregar a empresa.", "erro");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  carregarEmpresasLista();
  carregarEmpresas("selectTransportadora"); // só se existir esse select nessa página
  carregarEmpresa();
});