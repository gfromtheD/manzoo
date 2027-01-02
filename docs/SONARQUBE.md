# SonarQube: instalación y uso

SonarQube revisa el código y avisa de errores probables, funciones demasiado complejas, duplicados y problemas de seguridad. En Manzoo se usa de dos formas:

- **En cada pull request**, con el flujo [`sonarqube.yml`](../.github/workflows/sonarqube.yml). No necesita cuenta ni claves.
- **En tu equipo**, para ver el detalle y corregir antes de subir el cambio.

El criterio es mirar solo el **código nuevo**: un cambio no tiene que arreglar lo que ya estaba.

## Instalarlo en tu equipo

Necesitas [Docker](https://docs.docker.com/get-started/get-docker/) con al menos 4 GB de memoria y Node.js 22.

1. Arranca el servidor. Los volúmenes conservan los datos al reiniciar:

   ```bash
   docker run -d --name sonarqube -p 127.0.0.1:9000:9000 \
     -e SONAR_ES_BOOTSTRAP_CHECKS_DISABLE=true \
     -v sonarqube_data:/opt/sonarqube/data \
     -v sonarqube_extensions:/opt/sonarqube/extensions \
     sonarqube:26.12.0.136340-community
   ```

2. Abre <http://localhost:9000> cuando termine de arrancar (uno o dos minutos). Entra con `admin` / `admin` y elige otra contraseña.
3. Crea un token en **My Account > Security**, de tipo **User Token**.
4. Expórtalo en la terminal. No lo guardes en el repositorio:

   ```bash
   export SONAR_HOST_URL=http://localhost:9000
   export SONAR_TOKEN=<tu token>
   ```

Después basta con `docker start sonarqube` y `docker stop sonarqube`.

## Analizar un cambio

Primero se analiza `main`, que sirve de referencia, y después la rama:

```bash
npm ci
git switch main
SONAR_PROJECT_VERSION=main scripts/sonar-scan.sh
git switch mi-rama
scripts/sonar-scan.sh
```

El script crea el proyecto la primera vez, espera el resultado y termina con error si no se aprueba. Puedes repetir el último paso tras cada corrección. Si `main` avanza o cambias de rama, vuelve a analizar `main` antes.

El detalle está en <http://localhost:9000/dashboard?id=manzoo>, en la pestaña **New Code**.

## Cómo leer el resultado

| Resultado | Qué hacer |
|---|---|
| Aprobado | Nada |
| `new_violations` | Corregir los avisos nuevos. Si uno no aplica, márcalo en tu panel como falso positivo y explícalo en el pull request |
| `new_duplicated_lines_density` | Más del 3 % del código nuevo está repetido: sacar la parte común |
| `new_security_hotspots_reviewed` | Hay código sensible sin revisar: mirarlo en la pestaña **Security Hotspots** |

La cobertura de pruebas no se mide todavía, así que no cuenta para el resultado.

## En los pull requests

El flujo arranca un SonarQube vacío, analiza la rama base y el pull request, y lo borra todo al terminar. El resumen sale en la pestaña **Checks**.

- **Es informativo:** si falla se ve en rojo, pero no impide fusionar. Para que lo impida, hay que marcar `calidad` como comprobación obligatoria en los ajustes de la rama `main`.
- **No publica fallos de seguridad:** el registro es público, así que solo da el número. El detalle se ve analizando la rama en tu equipo.
- **Falsos positivos:** como el servidor empieza vacío, no recuerda los que marcaste en tu panel. Añade un comentario `// NOSONAR: motivo` en esa línea.

Si encuentras un fallo de seguridad que ya está en `main`, avisa en privado a quien mantiene el proyecto. No abras un issue.

### Tabla para la descripción

Los valores salen del panel de tu equipo. Si no se ejecutó, dilo; no inventes números. De todo el proyecto no se publican los avisos de seguridad.

```markdown
**New Code** (respecto a `main`) — Quality Gate: ✅ aprobado

| Métrica | Valor | Umbral |
|---|---|---|
| Bugs | 0 | 0 |
| Vulnerabilities | 0 | 0 |
| Code smells | 0 | 0 |
| Duplicated lines | 0 % | ≤ 3 % |
| Líneas nuevas | 41 | — |

**Overall Code**

| Métrica | Valor |
|---|---|
| Bugs | 32 |
| Code smells | 188 |
| Duplicated lines | 1,2 % |
| Líneas de código | 38.416 |
```

## Problemas frecuentes

| Síntoma | Solución |
|---|---|
| «SonarQube no acepta el token» | Ha caducado o se ha revocado. Crea otro y vuelve a exportarlo |
| El contenedor se cierra al arrancar | Suele faltar memoria: dale 4 GB o más a Docker y mira `docker logs sonarqube` |
| El puerto 9000 está ocupado | Cambia `127.0.0.1:9000:9000` por `127.0.0.1:9001:9000` y ajusta `SONAR_HOST_URL` |
| Todo sale como código nuevo, o nada | Falta analizar `main` justo antes que la rama |

Para quitarlo del todo, con sus datos: `docker rm -f sonarqube && docker volume rm sonarqube_data sonarqube_extensions`.
