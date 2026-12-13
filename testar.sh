#!/usr/bin/env bash
# Roda todos os testes do sistema e mostra um resumo no fim.
#   ./testar.sh          tudo (uns 3 minutos)
#   ./testar.sh rapido   sem os testes de tela (E2E)
# Precisa do Docker ligado. Usa só bancos temporários: o banco real nunca é tocado,
# e pode rodar com o sistema aberto.
cd "$(dirname "$0")" || exit 1
RAIZ=$PWD
LOG=$RAIZ/transportadora/target/testes-backend.log
falhou=0
resumo=()

anotar() { # nome, código de saída, detalhe
  if [ "$2" -eq 0 ]; then resumo+=("  OK      $1  $3"); else resumo+=("  FALHOU  $1  $3"); falhou=1; fi
}

for programa in docker java node npm; do
  command -v "$programa" >/dev/null || { echo "Falta instalar: $programa"; exit 1; }
done
docker info >/dev/null 2>&1 || { echo "O Docker está desligado. Ligue e rode de novo."; exit 1; }

echo "== Backend (regras e API com banco temporário)..."
mkdir -p transportadora/target
(cd transportadora && sh ./mvnw test) >"$LOG" 2>&1
codigo=$?
[ $codigo -eq 0 ] || grep -E '^\[ERROR\]|expected:|but was:' "$LOG" | head -60
anotar "Backend" $codigo "$(grep -E 'Tests run:.*[0-9]$' "$LOG" | tail -1 | sed 's/^\[[A-Z]*\] *//')"

cd testes || exit 1
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "== Instalando as ferramentas de teste..."
  npm ci --no-fund --no-audit || exit 1
fi

echo "== Contas e formatações do front..."
saida=$(npm run -s unitarios 2>&1)
codigo=$?
[ $codigo -eq 0 ] || echo "$saida"
anotar "Front  " $codigo "$(echo "$saida" | grep -oE '(pass|fail) [0-9]+$' | paste -sd' ')"

if [ "$1" != "rapido" ]; then
  echo "== Telas (E2E)..."
  # o .jar é gerado de novo toda vez, para nunca testar uma versão antiga
  if (cd "$RAIZ/transportadora" && sh ./mvnw -q package -DskipTests) >>"$LOG" 2>&1 && npx playwright install chromium >/dev/null; then
    npx playwright test | tee test-e2e.log
    codigo=${PIPESTATUS[0]}
    anotar "Telas  " "$codigo" "$(grep -E '^ +[0-9]+ (passed|failed)' test-e2e.log | xargs)"
    rm -f test-e2e.log
  else
    anotar "Telas  " 1 "não deu para preparar (veja $LOG)"
  fi
fi

echo
echo "================ RESUMO ================"
printf '%s\n' "${resumo[@]}"
[ $falhou -eq 0 ] && echo "Tudo funcionando." || echo "Tem teste falhando: veja os detalhes acima."
exit $falhou
