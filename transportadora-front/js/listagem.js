// célula com os botões Editar e Excluir, igual em todas as listas.
// "tela" é o final do nome das funções da página: "Viagem" chama editarViagem(id) e deletarViagem(id)
function acoesDaLista(tela, id) {
  return `
    <td class="lista-acoes">
      <button type="button" class="lista-acao" title="Editar" aria-label="Editar" onclick="editar${tela}(${id})"><i class="bi bi-pencil-square"></i></button>
      <button type="button" class="lista-acao lista-acao-excluir" title="Excluir" aria-label="Excluir" onclick="deletar${tela}(${id})"><i class="bi bi-trash3"></i></button>
    </td>`;
}
