// Prepara o ambiente do E2E: Postgres temporário + backend (.jar) + servidor das telas.
// Tudo é criado aqui e desligado no fim.
const { execFileSync, spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const { PORTA_FRONT, PORTA_BACK } = require("./portas");

const RAIZ = path.join(__dirname, "../../..");
const FRONT = path.join(RAIZ, "transportadora-front");
const JAR = path.join(RAIZ, "transportadora/target/transportadora-0.0.1-SNAPSHOT.jar");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".jpg": "image/jpeg" };

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

async function esperar(oQue, condicao, segundos = 60) {
  const limite = Date.now() + segundos * 1000;
  while (Date.now() < limite) {
    try { if (await condicao()) return; } catch { /* ainda subindo */ }
    await new Promise(r => setTimeout(r, 300));
  }
  throw new Error(`Tempo esgotado esperando: ${oQue}`);
}

function exigirPortaLivre(porta) {
  return new Promise((ok, erro) => {
    const s = net.createServer();
    s.once("error", () => erro(new Error(`A porta ${porta}, usada pelos testes, está ocupada.`)));
    s.listen(porta, "127.0.0.1", () => s.close(ok));
  });
}

function servirFront() {
  const servidor = http.createServer((req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const arquivo = path.join(FRONT, caminho === "/" ? "index.html" : caminho);
    if (!arquivo.startsWith(FRONT + path.sep) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(arquivo)] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(arquivo).pipe(res);
  });
  return new Promise(ok => servidor.listen(PORTA_FRONT, "127.0.0.1", () => ok(servidor)));
}

// prova que o navegador dos testes cai no backend de teste, e não no sistema real (só faz leitura)
async function conferirDesvio(config) {
  const marca = `MARCA-${randomUUID()}`;
  await fetch(`http://127.0.0.1:${PORTA_BACK}/condicao`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: marca })
  });
  const navegador = await chromium.launch(config.projects[0].use.launchOptions);
  try {
    const pagina = await navegador.newPage();
    await pagina.goto("http://localhost:5500/pages/menu.html");
    const condicoes = await pagina.evaluate(() => fetch("http://localhost:8080/condicao").then(r => r.json()));
    if (!condicoes.some(c => c.status === marca)) throw new Error("O navegador dos testes NÃO está usando o backend de teste. Nada foi executado.");
  } finally {
    await navegador.close();
  }
}

module.exports = async config => {
  if (!fs.existsSync(JAR)) throw new Error("Falta o .jar do backend. Rode ./testar.sh na raiz do projeto.");
  await exigirPortaLivre(PORTA_BACK);
  await exigirPortaLivre(PORTA_FRONT);

  const container = `transportadora-e2e-${process.pid}`;
  let backend, front;
  const desligar = async () => {
    if (front) { front.closeAllConnections(); front.close(); }
    if (backend && backend.exitCode === null) {
      const saiu = new Promise(r => backend.once("exit", r));
      backend.kill();
      await saiu;
    }
    try { docker("rm", "-f", "-v", container); } catch { /* já foi removido */ }
  };

  try {
    docker("run", "-d", "--name", container, "-p", "127.0.0.1::5432",
      "-e", "POSTGRES_USER=teste", "-e", "POSTGRES_PASSWORD=teste", "-e", "POSTGRES_DB=e2e", "postgres:16");
    const portaBanco = docker("port", container, "5432/tcp").split("\n")[0].split(":").pop();
    // -h 127.0.0.1: só responde quando o banco terminou mesmo de iniciar
    await esperar("banco temporário", () => docker("exec", container, "psql", "-h", "127.0.0.1", "-U", "teste", "-d", "e2e", "-c", "select 1"));

    const pastaLog = path.join(__dirname, "../../test-results");
    fs.mkdirSync(pastaLog, { recursive: true });
    const log = fs.openSync(path.join(pastaLog, "backend.log"), "w");
    backend = spawn("java", ["-jar", JAR], {
      stdio: ["ignore", log, log],
      env: {
        ...process.env,
        SERVER_PORT: String(PORTA_BACK),
        SPRING_DATASOURCE_URL: `jdbc:postgresql://127.0.0.1:${portaBanco}/e2e`,
        SPRING_DATASOURCE_USERNAME: "teste",
        SPRING_DATASOURCE_PASSWORD: "teste"
      }
    });
    await esperar("backend de teste", async () => {
      if (backend.exitCode !== null) return true;
      return (await fetch(`http://127.0.0.1:${PORTA_BACK}/condicao`)).ok;
    });
    if (backend.exitCode !== null) throw new Error("O backend de teste não subiu. Veja testes/test-results/backend.log");

    front = await servirFront();
    await conferirDesvio(config);
    process.env.E2E_CONTAINER = container;
  } catch (erro) {
    await desligar();
    throw erro;
  }
  return desligar;
};
