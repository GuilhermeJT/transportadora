// Abre os arquivos baixados para conferir o conteúdo de verdade.
const fs = require("node:fs");
const XLSX = require("xlsx");

async function baixar(page, acao) {
  const [download] = await Promise.all([page.waitForEvent("download"), acao()]);
  return { nome: download.suggestedFilename(), conteudo: fs.readFileSync(await download.path()) };
}

async function lerPdf(conteudo) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(conteudo), verbosity: 0 });
  const doc = await tarefa.promise;
  const paginas = [];
  let menorFonte = Infinity;
  for (let i = 1; i <= doc.numPages; i++) {
    const itens = (await (await doc.getPage(i)).getTextContent()).items.filter(t => t.str.trim());
    paginas.push(itens.map(t => t.str).join(" "));
    for (const t of itens) menorFonte = Math.min(menorFonte, t.height);
  }
  const [, , largura, altura] = (await doc.getPage(1)).view;
  await tarefa.destroy();
  return { paginas, texto: paginas.join(" "), paisagem: largura > altura, menorFonte };
}

function lerExcel(conteudo) {
  const planilha = XLSX.read(conteudo);
  return XLSX.utils.sheet_to_json(planilha.Sheets[planilha.SheetNames[0]], { header: 1 });
}

module.exports = { baixar, lerPdf, lerExcel };
