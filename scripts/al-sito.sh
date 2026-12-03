#!/bin/sh
# Copia uno strumento nel sito fgarau.dev, con i percorsi giusti e i suoi test.
# Uso:  sh scripts/al-sito.sh 01-excel-pulito excel
#       (il sito si cerca in ../Assignments/Sito Personale - Portfolio; si cambia con SITO=...)
# Non fa commit né pubblica: dopo si guardano le differenze nel sito.
set -eu
cd "$(dirname "$0")/.."
PROGETTO=${1:?cartella del progetto, per esempio 01-excel-pulito}
NOME=${2:?nome nel sito, per esempio excel}
SITO=${SITO:-"../Assignments/Sito Personale - Portfolio"}
[ -d "$PROGETTO" ] || { echo "Non trovo $PROGETTO" >&2; exit 1; }
[ -d "$SITO/strumenti" ] || { echo "Non trovo il sito in $SITO" >&2; exit 1; }

# Le librerie comuni devono essere le stesse, o il sito userebbe versioni diverse.
for f in assets/tokens.css assets/vendor/*.mjs; do
  cmp -s "$f" "$SITO/$f" || { echo "$f è diverso nel sito: allinealo prima." >&2; exit 1; }
done

DEST="$SITO/strumenti/$NOME"
mkdir -p "$DEST"
rsync -a --delete --exclude 'tests' --exclude '*.md' --exclude '._*' --exclude '.DS_Store' --exclude 'node_modules' "$PROGETTO/" "$DEST/"

# La pagina sta un livello più in basso: /strumenti/NOME/ invece di /NN-nome/.
sed -i '' 's#"\.\./assets/#"/assets/#g' "$DEST/index.html"
for f in "$DEST"/lib/*.js; do sed -i '' "s#'\.\./\.\./assets/#'../../../assets/#g" "$f"; done

# Test unitari: tests/NOME/ nel sito.
mkdir -p "$SITO/tests/$NOME"
for f in "$PROGETTO"/tests/*.test.js; do
  sed "s#'\.\./lib/#'../../strumenti/$NOME/lib/#g" "$f" > "$SITO/tests/$NOME/$(basename "$f")"
done
# Dati dei test (email, file d'esempio): stessa posizione rispetto ai test unitari.
for d in "$PROGETTO"/tests/*/; do
  [ -d "$d" ] || continue
  [ "$(basename "$d")" = e2e ] && continue
  rsync -a --delete --exclude '._*' --exclude '.DS_Store' "$d" "$SITO/tests/$NOME/$(basename "$d")/"
done

# Prove nel browser: stessa cartella delle altre, server del sito sulla porta 8770.
for f in "$PROGETTO"/tests/e2e/*.spec.cjs; do
  sed -e "s#/$PROGETTO/#/strumenti/$NOME/#g" -e 's#127\.0\.0\.1:8771#127.0.0.1:8770#g' \
      -e "s#'\.\./\.\./\.\./assets/#'../../assets/#g" -e "s#'\.\./\.\./lib/#'../../strumenti/$NOME/lib/#g" \
      "$f" > "$SITO/tests/e2e/$NOME.spec.cjs"
done

find "$DEST" "$SITO/tests/$NOME" -name '._*' -delete 2>/dev/null || true
echo "Copiato in $DEST. Ricorda: _headers, la scheda in index.html e scripts/genera-en.py."
