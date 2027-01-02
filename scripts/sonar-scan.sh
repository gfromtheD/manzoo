#!/usr/bin/env bash
# Analiza el código con SonarQube y comprueba el Quality Gate. Guía: docs/SONARQUBE.md
#
#   SONAR_PROJECT_VERSION=main scripts/sonar-scan.sh [carpeta con sonar-project.properties]
#
# Requiere SONAR_HOST_URL y SONAR_TOKEN en el entorno (el token nunca se guarda en el repositorio).
# Termina con error si el Quality Gate falla.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="$(cd "${1:-$ROOT}" && pwd)"
SCANNER="@sonar/scan@5.1.0"
PROJECT_KEY="manzoo"

: "${SONAR_HOST_URL:?falta SONAR_HOST_URL (por ejemplo, http://localhost:9000)}"
: "${SONAR_TOKEN:?falta SONAR_TOKEN (ver docs/SONARQUBE.md)}"
VERSION="${SONAR_PROJECT_VERSION:-$(git -C "$TARGET" rev-parse --abbrev-ref HEAD)}"

api() { curl -sS -f -u "$SONAR_TOKEN:" "$@"; }

if ! api "$SONAR_HOST_URL/api/authentication/validate" | grep -q '"valid":true'; then
  echo "ERROR: SonarQube no acepta el token. Genera otro en My Account > Security." >&2
  exit 1
fi

if ! api "$SONAR_HOST_URL/api/projects/search?projects=$PROJECT_KEY" | grep -q "\"key\":\"$PROJECT_KEY\""; then
  echo "==> Creando el proyecto en SonarQube (privado)"
  api -X POST "$SONAR_HOST_URL/api/projects/create" -d "project=$PROJECT_KEY" -d name=Manzoo -d mainBranch=main \
    -d visibility=private > /dev/null
  # El perfil por defecto no mide la complejidad de las funciones; este sí.
  for language in ts js css; do
    api -X POST "$SONAR_HOST_URL/api/qualityprofiles/add_project" -d "project=$PROJECT_KEY" -d "language=$language" \
      --data-urlencode "qualityProfile=Sonar way extended" > /dev/null
  done
fi

echo "==> Analizando la versión «$VERSION»"
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT
SCAN=0
(cd "$TARGET" && npx --yes "$SCANNER" \
  -Dsonar.projectVersion="$VERSION" \
  -Dsonar.qualitygate.wait=true) > "$LOG" 2>&1 || SCAN=$?
if ! grep -q "QUALITY GATE STATUS" "$LOG"; then
  tail -40 "$LOG" >&2
  echo "ERROR: el análisis no terminó." >&2
  exit 1
fi

node "$ROOT/scripts/sonar-summary.mjs" "$PROJECT_KEY"
echo "Detalle: $SONAR_HOST_URL/dashboard?id=$PROJECT_KEY"
exit "$SCAN"
