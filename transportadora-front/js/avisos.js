// Avisos do sistema, no lugar das janelas do navegador (alert e confirm).

const ICONES_AVISO = { sucesso: "bi-check-circle", erro: "bi-x-octagon", atencao: "bi-exclamation-triangle" };
const TEMPO_AVISO = { sucesso: 4000, atencao: 6000 }; // o de erro fica até fechar
const NAO_CARREGOU = "Não foi possível carregar ";
const SEM_RESPOSTA = "O sistema não respondeu. Veja se ele está ligado e atualize a página.";
const SEM_RESPOSTA_AO_SALVAR = "O sistema não respondeu. Veja se ele está ligado e tente de novo.";

// tipo: "sucesso", "erro" ou "atencao".
// campos (opcional): ids na ordem da tela; o cursor vai para o primeiro vazio (ou para o primeiro)
function avisar(texto, tipo, campos = []) {
  liberarFormulario();
  const area = areaDeAvisos();
  const naTela = [...area.children];
  // várias listas falharam juntas: é o sistema que está fora, um aviso só resolve
  const falhas = naTela.filter(a => a.textContent !== texto && (a.textContent === SEM_RESPOSTA || a.textContent.startsWith(NAO_CARREGOU)));
  if (texto.startsWith(NAO_CARREGOU) && falhas.length) {
    falhas.forEach(a => a.remove());
    texto = SEM_RESPOSTA;
  }
  naTela.filter(a => a.textContent === texto).forEach(a => a.remove());

  const aviso = document.createElement("div");
  aviso.className = `aviso aviso-${tipo}`;
  aviso.setAttribute("role", tipo === "sucesso" ? "status" : "alert");
  aviso.innerHTML = `<i class="bi ${ICONES_AVISO[tipo]}" aria-hidden="true"></i><span></span>` +
    `<button type="button" aria-label="Fechar aviso"><i class="bi bi-x-lg" aria-hidden="true"></i></button>`;
  aviso.querySelector("span").textContent = texto;
  aviso.querySelector("button").addEventListener("click", () => aviso.remove());
  area.append(aviso);

  // some sozinho, menos enquanto o mouse está em cima
  if (TEMPO_AVISO[tipo]) {
    let relogio;
    const contar = () => { relogio = setTimeout(() => aviso.remove(), TEMPO_AVISO[tipo]); };
    aviso.addEventListener("mouseenter", () => clearTimeout(relogio));
    aviso.addEventListener("mouseleave", contar);
    contar();
  }

  const alvos = campos.map(id => document.getElementById(id)).filter(Boolean);
  (alvos.find(c => !c.value) ?? alvos[0])?.focus();
}

// para quando a tela vai mudar logo em seguida (ex.: salvou e volta para a lista)
function avisarNaProximaTela(texto, tipo) {
  sessionStorage.setItem("aviso", JSON.stringify({ texto, tipo }));
}

function areaDeAvisos() {
  let area = document.getElementById("avisos");
  if (!area) {
    area = document.createElement("div");
    area.id = "avisos";
    document.body.append(area);
  }
  return area;
}

// Pergunta antes de excluir, mostrando os dados da linha. Devolve true só se clicar em Excluir.
// tela: a mesma de acoesDaLista; nome: "esta viagem"; colunas: títulos da tabela que identificam o registro
function confirmarExclusao(tela, id, nome, colunas) {
  const janela = document.createElement("dialog");
  janela.className = "confirmar";
  janela.setAttribute("aria-labelledby", "confirmarTitulo");
  janela.innerHTML = `
    <h2 id="confirmarTitulo"></h2>
    <dl></dl>
    <p>Depois de excluir, não dá para recuperar.</p>
    <form method="dialog">
      <button class="btn btn-contorno" value="" autofocus>Cancelar</button>
      <button class="btn btn-excluir" value="excluir">Excluir</button>
    </form>`;
  janela.querySelector("h2").textContent = `Excluir ${nome}?`;

  const linha = document.querySelector(`[onclick="deletar${tela}(${id})"]`)?.closest("tr");
  const titulos = linha ? [...linha.closest("table").querySelectorAll("thead th")].map(th => th.textContent.trim()) : [];
  for (const coluna of colunas) {
    const valor = linha?.cells[titulos.indexOf(coluna)]?.textContent.trim();
    if (!valor) continue;
    const item = document.createElement("div");
    item.append(document.createElement("dt"), document.createElement("dd"));
    item.firstChild.textContent = coluna;
    item.lastChild.textContent = ["Total", "Valor"].includes(coluna) ? `R$ ${valor}` : valor;
    janela.querySelector("dl").append(item);
  }

  document.body.append(janela);
  janela.showModal();
  return new Promise(resolve => {
    janela.addEventListener("close", () => {
      janela.remove();
      resolve(janela.returnValue === "excluir");
    });
  });
}

// o backend explica alguns erros (409, ex.: placa repetida); nos outros vale o texto da tela
async function mensagemDoErro(response, padrao) {
  if (response.status !== 409) return padrao;
  return (await response.json().catch(() => null))?.mensagem ?? padrao;
}

// Clicar duas vezes em Cadastrar não grava duas vezes: o formulário só envia de novo depois de um aviso de erro
// (quando dá certo, a tela muda)
function liberarFormulario() {
  document.querySelectorAll("form[data-enviando]").forEach(f => delete f.dataset.enviando);
}
document.addEventListener("submit", e => {
  if (!e.target.matches(".cad-form")) return;
  if (e.target.dataset.enviando) {
    e.preventDefault();
    e.stopImmediatePropagation();
  } else {
    e.target.dataset.enviando = "sim";
  }
}, true);
window.addEventListener("pageshow", liberarFormulario); // botão Voltar do navegador

// clicar em outro botão tira os avisos da tentativa anterior
document.addEventListener("click", e => {
  if (e.target.closest("button") && !e.target.closest("#avisos")) areaDeAvisos().replaceChildren();
}, true);

document.addEventListener("DOMContentLoaded", () => {
  const guardado = sessionStorage.getItem("aviso");
  if (!guardado) return;
  sessionStorage.removeItem("aviso");
  const { texto, tipo } = JSON.parse(guardado);
  avisar(texto, tipo);
});
