// Campo de escolha com busca: digitar filtra a lista, sem ligar para acento, maiúscula ou pontuação.
// - Formulários: o <select> continua na página guardando o id escolhido; as telas leem e preenchem
//   o .value dele como sempre.
// - Filtros das listas: é o próprio <input>. A lista sugere (sugerirNoFiltro), mas um pedaço do nome
//   também vale, então o texto digitado fica no campo.

const semAcento = texto => texto.normalize("NFD").toLowerCase().replace(/[^a-z0-9 ]/g, "");

// opcoes: [{ nome, ... }] -> só as que têm todas as palavras digitadas, em ordem alfabética
// (as que começam com o que foi digitado vêm primeiro)
function procurarOpcoes(opcoes, busca) {
  const palavras = semAcento(busca).split(" ").filter(Boolean);
  const inicio = palavras.join(" ");
  const depois = o => (semAcento(o.nome).startsWith(inicio) ? 0 : 1);
  return opcoes
    .filter(o => palavras.every(p => semAcento(o.nome).includes(p)))
    .sort((a, b) => depois(a) - depois(b) || a.nome.localeCompare(b.nome, "pt-BR") || a.rotulo?.localeCompare(b.rotulo, "pt-BR"));
}

function criarListaBusca(origem) {
  const filtro = origem.tagName === "INPUT";
  const select = filtro ? null : origem;
  const campo = filtro ? origem : document.createElement("input");
  const lista = document.createElement("ul");
  const caixa = document.createElement("div");

  campo.type = "text";
  if (select) campo.id = `${select.id}Busca`;
  campo.className = "form-select";
  campo.autocomplete = "off";
  campo.spellcheck = false;
  campo.setAttribute("role", "combobox");
  campo.setAttribute("aria-autocomplete", "list");
  campo.setAttribute("aria-controls", `${origem.id}Lista`);
  campo.setAttribute("aria-expanded", "false");
  lista.id = `${origem.id}Lista`;
  lista.className = "busca-lista";
  lista.setAttribute("role", "listbox");
  lista.hidden = true;

  const label = document.querySelector(`label[for="${origem.id}"]`);
  if (label) {
    label.htmlFor = campo.id;
    lista.setAttribute("aria-label", label.textContent);
  }
  caixa.className = "busca-caixa";
  origem.before(caixa);
  caixa.append(origem, campo, lista);

  let opcoes = [];   // todas: { id, nome, rotulo }
  let visiveis = []; // as que estão na lista agora
  let ativa = -1;    // linha destacada
  let digitou = false;

  const valor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  const escolhida = () => opcoes.find(o => o.id === (filtro ? campo.value : valor.get.call(select)));

  // escreve no campo o nome do que está escolhido no select (no filtro, fica o que foi digitado)
  function mostrarEscolhida() {
    if (select) campo.value = escolhida()?.rotulo ?? "";
    campo.title = campo.value;
    digitou = false;
  }

  function usarOpcoes(novas) {
    opcoes = novas;
    const curta = opcoes.length <= 8;
    campo.inputMode = curta ? "none" : "text"; // lista curta não precisa abrir o teclado do celular
    if (select) campo.placeholder = curta ? "Selecione..." : "Digite para procurar...";
    if (lista.hidden) mostrarEscolhida(); else desenhar();
  }

  function lerOpcoes() {
    const validas = [...select.options].filter(o => o.value);
    const vezes = {};
    const nomeDe = o => o.textContent.trim(); // há cadastros com espaço sobrando no fim
    for (const o of validas) vezes[nomeDe(o)] = (vezes[nomeDe(o)] || 0) + 1;
    usarOpcoes(validas.map(o => ({
      id: o.value,
      nome: nomeDe(o),
      // só o nome repetido mostra o detalhe (município e dono, CNPJ)
      rotulo: vezes[nomeDe(o)] > 1 && o.dataset.detalhe ? `${nomeDe(o)} (${o.dataset.detalhe})` : nomeDe(o)
    })));
  }

  function destacar(i) {
    ativa = i;
    [...lista.children].forEach((li, n) => li.classList.toggle("ativa", n === i));
    const li = visiveis[i] && lista.children[i];
    if (!li) return campo.removeAttribute("aria-activedescendant");
    campo.setAttribute("aria-activedescendant", li.id);
    // rola só a lista, nunca a página
    if (li.offsetTop < lista.scrollTop) lista.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = li.offsetTop + li.offsetHeight - lista.clientHeight;
  }

  function desenhar() {
    const atual = escolhida();
    visiveis = procurarOpcoes(opcoes, digitou ? campo.value : "");
    lista.replaceChildren(...visiveis.map((o, i) => {
      const li = document.createElement("li");
      li.id = `${lista.id}${i}`;
      li.textContent = o.rotulo;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(o === atual));
      li.addEventListener("click", () => escolher(o.id));
      return li;
    }));
    if (!visiveis.length) {
      const vazio = document.createElement("li");
      vazio.className = "busca-vazia";
      vazio.setAttribute("role", "presentation");
      const nada = filtro ? "Nenhum lançamento" : "Nenhum cadastro";
      vazio.textContent = digitou ? `${nada} com “${campo.value.trim()}”` : nada;
      lista.append(vazio);
    }
    lista.scrollTop = 0;
    destacar(digitou && campo.value.trim() ? (visiveis.length ? 0 : -1) : visiveis.indexOf(atual));
  }

  function abrir() {
    if (!lista.hidden) return;
    lista.hidden = false;
    campo.setAttribute("aria-expanded", "true");
    // abre para o lado com mais espaço, sem passar da tela
    const { top, bottom } = campo.getBoundingClientRect();
    const embaixo = innerHeight - bottom, emCima = top;
    lista.style.maxHeight = "";
    desenhar();
    const paraCima = lista.offsetHeight + 12 > embaixo && emCima > embaixo;
    lista.classList.toggle("para-cima", paraCima);
    lista.style.maxHeight = `${Math.max(120, Math.min(300, (paraCima ? emCima : embaixo) - 12))}px`;
    destacar(ativa);
  }

  function fechar() {
    lista.hidden = true;
    campo.setAttribute("aria-expanded", "false");
    campo.removeAttribute("aria-activedescendant");
    mostrarEscolhida();
  }

  function escolher(id) {
    origem.value = id;
    origem.dispatchEvent(new Event("change", { bubbles: true }));
    fechar();
  }

  campo.addEventListener("click", () => {
    if (!lista.hidden) return;
    campo.select();
    abrir();
  });

  campo.addEventListener("input", () => {
    digitou = true;
    if (lista.hidden) abrir(); else desenhar();
  });

  let andou = false; // usou as setas
  campo.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const fechada = lista.hidden;
      abrir();
      if (!visiveis.length) return;
      andou = true;
      if (fechada && ativa >= 0) return; // abriu na que já estava escolhida
      const passo = e.key === "ArrowDown" ? 1 : -1;
      destacar(ativa < 0 ? (passo > 0 ? 0 : visiveis.length - 1) : (ativa + passo + visiveis.length) % visiveis.length);
      return;
    }
    if (e.key === "Enter" && filtro && (lista.hidden || !visiveis[ativa])) {
      fechar(); // nada para escolher: o Enter filtra
    } else if (e.key === "Enter") {
      e.preventDefault(); // Enter escolhe; nunca envia o cadastro
      if (lista.hidden) abrir();
      else if (digitou && !campo.value.trim()) escolher("");
      else if (visiveis[ativa]) escolher(visiveis[ativa].id);
    } else if (e.key === "Tab" && !lista.hidden && (digitou || andou) && visiveis[ativa]) {
      escolher(visiveis[ativa].id);
    } else if (e.key === "Escape" && !lista.hidden) {
      e.preventDefault();
      fechar();
    }
    andou = false;
  });

  // clicar na lista (ou na barra de rolagem dela) não tira o foco do campo
  lista.addEventListener("mousedown", e => e.preventDefault());

  // saiu sem escolher: apagou tudo -> tira a escolha; serve para um só -> fica ele;
  // senão volta ao que estava (no filtro, fica o que foi digitado)
  campo.addEventListener("blur", () => {
    andou = false;
    if (lista.hidden) return;
    if (!digitou) return fechar();
    if (!campo.value.trim()) return escolher("");
    const iguais = visiveis.filter(o => semAcento(o.nome) === semAcento(campo.value).trim());
    const certa = iguais.length === 1 ? iguais[0] : visiveis.length === 1 ? visiveis[0] : null;
    if (certa) escolher(certa.id); else fechar();
  });

  if (filtro) {
    campo.sugerir = nomes => usarOpcoes(
      [...new Set(nomes.map(n => (n ?? "").trim()).filter(Boolean))].map(nome => ({ id: nome, nome, rotulo: nome })));
    return campo.sugerir([]);
  }

  campo.required = select.required; // quem avisa que falta é o campo visível
  select.required = false;
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  // quando a tela preenche select.value ou recarrega as opções, o campo acompanha
  Object.defineProperty(select, "value", {
    configurable: true,
    get() { return valor.get.call(select); },
    set(novo) { valor.set.call(select, novo); if (lista.hidden) mostrarEscolhida(); }
  });
  select.addEventListener("change", () => { if (lista.hidden) mostrarEscolhida(); });
  new MutationObserver(lerOpcoes).observe(select, { childList: true });
  lerOpcoes();
}

// nomes que aparecem no filtro: quem já tem lançamento (pode vir repetido, vazio ou fora de ordem)
function sugerirNoFiltro(id, nomes) {
  document.getElementById(id)?.sugerir(nomes);
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".cad-form select, .lista-filtro .form-select").forEach(criarListaBusca);
});
