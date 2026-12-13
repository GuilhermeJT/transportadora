// Os arquivos do front são scripts comuns de página (sem import/export).
// Aqui eles rodam num ambiente isolado, com um "navegador" mínimo, para testar só as contas e formatações.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const PASTA_JS = path.join(__dirname, "../../transportadora-front/js");

function carregar(arquivo, fetchFalso) {
  const ambiente = {
    console, URLSearchParams, Intl,
    fetch: fetchFalso || (() => { throw new Error("este teste não deveria acessar o backend"); }),
    document: { addEventListener() {}, getElementById: () => null }
  };
  ambiente.window = ambiente;
  vm.createContext(ambiente);
  vm.runInContext(fs.readFileSync(path.join(PASTA_JS, arquivo), "utf8"), ambiente, { filename: arquivo });
  return ambiente;
}

module.exports = { carregar };
