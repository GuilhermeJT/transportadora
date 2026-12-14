// Tudo que é escrito nos campos de texto fica em maiúsculo (o valor mesmo, não só a aparência).
// Fica no document, na captura, para rodar antes do código de cada campo.
function escreverEmMaiusculo(evento) {
  const campo = evento.target;
  if (!campo.matches?.("input[type=text], textarea")) return;
  if (evento.isComposing) return; // acento pela metade (´ + a): espera o compositionend
  const maiusculo = campo.value.toUpperCase();
  if (maiusculo === campo.value) return;
  const { selectionStart, selectionEnd } = campo;
  campo.value = maiusculo;
  campo.setSelectionRange(selectionStart, selectionEnd); // o cursor fica onde estava
}

document.addEventListener("input", escreverEmMaiusculo, true);
document.addEventListener("compositionend", escreverEmMaiusculo, true);
