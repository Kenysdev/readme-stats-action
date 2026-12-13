<div align="center">

# 📊 README Stats Action

**Tus estadísticas y lenguajes de GitHub como una tarjeta de texto en el README de tu perfil: agrupados por categoría, con íconos y actualizados automáticamente.**

[![CI](https://github.com/Kenysdev/readme-stats-action/actions/workflows/ci.yml/badge.svg)](https://github.com/Kenysdev/readme-stats-action/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)
![Sin dependencias](https://img.shields.io/badge/dependencias-0-brightgreen)

[English](README.md) · Español

<img src="docs/preview-light.png" width="49%" alt="Tarjeta en el tema claro de GitHub"> <img src="docs/preview-dark.png" width="49%" alt="Tarjeta en el tema oscuro de GitHub">

</div>

## Por qué

- **Texto, no imagen.** Markdown nativo que sigue el tema claro u oscuro de GitHub, siempre nítido, seleccionable y buscable.
- **Lenguajes por categoría.** Programación, frontend y markup, scripting y DevOps, datos y consultas, documentación; cada lenguaje con su ícono, su barra y su porcentaje.
- **Lenguajes de lo que realmente escribes.** Tus repos cuentan por su código, y tus pull requests a repos _de otras personas_ cuentan por los archivos que cambiaste en ellos: tu trabajo open source aparece, sin que un repo políglota meta lenguajes que nunca tocaste.
- **Sin servidor ni timeouts.** Corre con tus minutos de Actions y tu propio token. Las contribuciones de todos los años salen de **una sola** consulta GraphQL, sin importar la antigüedad de tu cuenta.
- **Historial limpio.** Por defecto el bot mantiene **un solo** commit de estadísticas encima de tu historial y lo enmienda en cada ejecución, en vez de sumar cientos de commits al año. Solo hace commit cuando cambian los números.
- **Cero dependencias en ejecución.** Escrita en TypeScript y publicada compilada en `dist/`, así el runner la arranca al instante.

## Inicio rápido

**1. Marca dónde va la tarjeta** en el README de tu perfil (`<usuario>/<usuario>`):

```markdown
<!-- README-STATS:START -->
<!-- README-STATS:END -->
```

**2. Agrega un token de solo lectura** (recomendado). El `GITHUB_TOKEN` por defecto solo ve actividad pública. Para números completos crea un [token fine-grained](https://github.com/settings/personal-access-tokens/new) con acceso a _All repositories_ y solo dos permisos, ambos _Read-only_: Metadata y Contents. Guárdalo como secreto del repositorio `README_STATS_TOKEN`. La Action solo lee con él; el commit se sube con el `GITHUB_TOKEN` propio del workflow. Un token clásico con `read:user` y `repo` también funciona, pero `repo` da permiso de escritura sobre todos tus repositorios, así que es mejor el fine-grained.

**3. Agrega el workflow** como `.github/workflows/readme-stats.yml`:

```yaml
name: README stats

on:
  schedule:
    - cron: "17 6 * * *" # todos los días a las 06:17 UTC
  workflow_dispatch: # y un botón "Run workflow"

permissions:
  contents: write

concurrency:
  group: readme-stats
  cancel-in-progress: false

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 2
      - uses: Kenysdev/readme-stats-action@v1
        with:
          token: ${{ secrets.README_STATS_TOKEN }}
          locale: es
```

Ejecútalo una vez desde la pestaña **Actions** y aparece la tarjeta.

## Opciones

Todas las opciones están en la [tabla del README en inglés](README.md#options); los nombres son los mismos. Las más usadas:

| Input                                 | Por defecto                                   | Qué hace                                                                                                                             |
| ------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `locale`                              | `en`                                          | Idioma de la tarjeta: `en`, `es`.                                                                                                    |
| `show_stats`                          | `contributions, commits, prs, contributed_to` | Qué datos mostrar y en qué orden. También `issues`, `reviews`, `stars`, `repos`, `followers` o `none`.                               |
| `languages_from`                      | `repos_and_prs`                               | `repos_and_prs`: bytes de tus repos más las líneas que agregaste en PRs a repos ajenos, según cada archivo. `repos`: solo tus repos. |
| `category_overrides`                  |                                               | Cambia lenguajes de categoría: `Jupyter Notebook:programming, Vue:frontend`.                                                         |
| `max_languages_per_category`          | `8`                                           | Máximo de lenguajes por categoría; el resto se pliega en "+ N más".                                                                  |
| `min_language_percent`                | `0.5`                                         | Los lenguajes con menos porcentaje también se pliegan (el primero de cada categoría siempre se ve).                                  |
| `exclude_repos` / `exclude_languages` |                                               | Repos o lenguajes que no se cuentan.                                                                                                 |
| `timezone`                            | `UTC`                                         | Zona horaria de la fecha del pie, por ejemplo `America/Mexico_City`.                                                                 |
| `commit_mode`                         | `amend`                                       | `amend`, `new` o `none`.                                                                                                             |
| `dry_run`                             | `false`                                       | Muestra la tarjeta sin escribir nada.                                                                                                |

## Cómo funcionan los commits

| `commit_mode`           | Qué pasa cuando cambian los datos                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `amend` _(por defecto)_ | Si el último commit es el de estadísticas de esta Action (mismo autor bot, mismo mensaje, solo cambió el README), se enmienda y se sube con `--force-with-lease`. Si no, se crea un commit nuevo. Nunca hay más de un commit de estadísticas entre dos tuyos. |
| `new`                   | Un commit nuevo por cada cambio.                                                                                                                                                                                                                              |
| `none`                  | Solo escribe el archivo; el commit lo haces tú.                                                                                                                                                                                                               |

Si lo único que cambiaría es la fecha, no se escribe ni se hace commit: el pie muestra cuándo cambiaron tus **datos** por última vez.

> [!NOTE]
> En modo `amend` el commit de estadísticas de `main` se reescribe. Si editas el README desde tu PC, haz `git pull --rebase` (o `git fetch && git reset --hard origin/main` si no tienes nada local) antes de hacer commit. Editar desde github.com no requiere nada especial. Con `--force-with-lease`, si subiste algo mientras tanto, el push del bot falla en vez de sobrescribirlo, y la siguiente ejecución empieza un commit nuevo. Si la rama no acepta push forzado (protección de rama o un ruleset), la Action crea un commit nuevo y te avisa; usa `commit_mode: new` para no intentarlo.

## Qué significa cada número

- **Commits:** cuentan cuando llegan a la rama principal (o `gh-pages`) de un repo que **no es fork**, con un email vinculado a tu cuenta. Los de otras ramas cuentan al mergearse; los de tu fork cuentan cuando tu PR se mergea en el repo original, y aparecen ahí.
- **Contribuciones:** el total de tu gráfico de contribuciones (commits, PRs, issues, revisiones y repos creados). Otras tarjetas lo llaman "commits".
- **Pull requests e issues:** los que el token puede ver; un token fine-grained solo ve los repos privados de la cuenta para la que se creó.
- **Contribuí a:** cada repo (`dueño/nombre`) donde hiciste commits, abriste una PR o un issue, o hiciste una revisión.
- **Lenguajes:** los bytes de tus repos (como los mide la barra de lenguajes de GitHub), más las líneas agregadas en tus PRs abiertas o mergeadas a repos ajenos, según el lenguaje de cada archivo (unos 40 bytes por línea). Una PR solo cuenta la parte de sus commits que es tuya, y un commit que pasa por varias PRs (tu fork y luego el repo original) cuenta una sola vez; los commits de merge no cuentan. También se excluye lo que GitHub no cuenta (Markdown, JSON, archivos lock, dependencias, carpetas de build y de documentación). No se incluyen commits subidos directo a repos ajenos sin PR.

`node dist/diagnose.js <usuario>` muestra todo esto por año, a dónde fueron tus PRs y qué lenguajes aportan, para comparar tokens u otras tarjetas.

## Íconos

Hay íconos para 125 lenguajes: logos a color de [Devicon](https://devicon.dev) y, si no hay, logos de un color de [Simple Icons](https://simpleicons.org). Un logo que no se leería en el tema claro o en el oscuro de GitHub (Rust, Solidity…) se dibuja en gris, y un lenguaje sin logo lleva un ícono genérico `</>`, así todas las filas quedan alineadas.

## Solución de problemas

| Mensaje | Qué hacer |
|---|---|
| `Permission ... denied` / `403` al hacer push | Agrega `permissions: contents: write` al workflow. |
| `detached commit (a pull request or tag run)` | Ejecuta el workflow con `schedule`, `workflow_dispatch` o `push`, no en pull requests. |
| `This branch does not accept force pushes` (aviso) | La rama está protegida contra push forzado, así que las estadísticas se guardaron en un commit nuevo. Usa `commit_mode: new`, o permite el push forzado en esa rama. |
| `protection rules declined the push` | Las reglas de la rama rechazan incluso un push normal (por ejemplo, exigen pull requests o commits firmados). Relaja la regla, o usa `commit_mode: none` y haz el commit del README en un paso propio. |
| `The branch changed while the stats were being built` (aviso) | Alguien hizo push durante la ejecución. No se sobrescribió nada; la siguiente ejecución lo pone al día. |
| `Some data was left out` (aviso) | Parte de los datos es de una organización para la que tu token no está autorizado (SAML). Autoriza el token o ignora el aviso. |
| `rate limit was reached` | Demasiadas llamadas a la API en la última hora; la siguiente ejecución funcionará. |

## Vista previa local

Muestra la tarjeta, o tu README completo con la tarjeta dentro, antes de que la Action haga ningún commit. Necesitas [Node.js 24+](https://nodejs.org) y un clon de este repositorio; `dist/` ya viene compilado, así que no hay que instalar ni compilar nada.

```text
node dist/cli.js --username <usuario> [--readme <ruta>] [--out <archivo.md>] [--html <archivo.html>] [--<input> <valor>]...
```

`<...>` es un valor que reemplazas y `[...]` es opcional.

| Opción | Obligatoria | Qué hace |
|---|---|---|
| Token | Sí | Se lee de la variable de entorno `GITHUB_TOKEN` (o `GH_TOKEN`), o se pasa con `--token <token>`. |
| `--username <usuario>` | Sí | El usuario de GitHub cuyas estadísticas se muestran. |
| `--readme <ruta>` | No | Un README existente con los marcadores, que se usa como base. La tarjeta se mete en una copia en memoria: el archivo no se modifica. Sin esta opción, el resultado es solo la tarjeta. |
| `--out <archivo.md>` | No | Guarda el Markdown resultante en ese archivo. |
| `--html <archivo.html>` | No | Guarda una página que muestra el resultado tal como lo renderiza GitHub (con su propia API de Markdown), con selector claro/oscuro. |
| `--<input> <valor>` | No | Cualquier input de la Action, con guiones o guiones bajos: `--locale es`, `--show-stats "commits, prs"`. |

Sin `--out` ni `--html`, el Markdown se imprime en la terminal. Las rutas relativas parten de la carpeta donde está la terminal. No se crea ninguna carpeta ni se hace ningún commit.

Ejemplo: tu repo de perfil está clonado junto a este, como `../octocat`.

```powershell
# PowerShell
$env:GITHUB_TOKEN = "<token>"
node dist/cli.js --username octocat --readme ../octocat/README.md --html preview.html
```

```bash
# bash / zsh
export GITHUB_TOKEN=<token>
node dist/cli.js --username octocat --readme ../octocat/README.md --html preview.html
```

Luego abre `preview.html`. `pnpm preview --username octocat ...` ejecuta el mismo comando.

Para ver de dónde sale cada número, con el mismo token: `node dist/diagnose.js <usuario>` (o `pnpm diagnose <usuario>`).

## Desarrollo

Node 24+ y [pnpm](https://pnpm.io/installation) (la versión está fijada en `package.json` y pnpm cambia a ella solo). El código está en TypeScript en `src/`; la Action ejecuta `dist/`, que se sube compilado (el CI falla si no está al día).

```bash
pnpm install
pnpm lint       # Biome: lint y formato (pnpm format los corrige)
pnpm test       # revisión de tipos, tests y tests de commit/amend con repos git reales
pnpm build      # src/ -> dist/ (sube dist/ junto con tu cambio)
pnpm linguist   # regenera src/data/languages.json y extensions.json desde la versión fijada de Linguist
pnpm icons      # regenera src/data/icons.json (Devicon y Simple Icons, revisando cada URL)
```

## Privacidad

La Action no recoge datos y no tiene un servidor propio. Solo se comunica con:

- la API de GitHub, con el token que le das, para leer tus estadísticas;
- tu repositorio, para hacer commit del README actualizado.

La tarjeta es Markdown. Sus íconos son imágenes alojadas en jsDelivr y Simple Icons; GitHub se las sirve a tus visitantes a través de su propio proxy de imágenes, así que esos sitios no ven quién visita tu perfil. Las herramientas locales (`dist/cli.js` y `dist/diagnose.js`) solo llaman a la API de GitHub, con el token que configures.

## Seguridad

- **El token solo lee.** El input `token` solo se envía a la API de GitHub, para leer tus estadísticas. Nunca se usa para hacer push, así que basta con un token de solo lectura.
- **La escritura se queda en este repositorio.** El commit usa el `GITHUB_TOKEN` del workflow, que solo alcanza el repositorio donde corre el workflow, con el permiso `contents: write` que le das, y caduca al terminar la ejecución.
- **Solo cambia el README.** La Action reescribe solo el texto entre los marcadores y hace commit solo de ese archivo, aunque un paso anterior haya preparado otros. Rechaza rutas y enlaces que salgan del repositorio, y archivos que no estén en UTF-8. Solo enmienda su propio commit anterior, y hace push con candado, así que nunca sobrescribe el trabajo de nadie.
- **No instala nada.** La Action no tiene dependencias en ejecución: lo que corre es la carpeta `dist/` que puedes leer en este repositorio.
- **Fíjala si lo prefieres.** `@v1` sigue cada versión 1.x. Para ejecutar una versión exacta que ya revisaste, usa el SHA completo de su commit: `Kenysdev/readme-stats-action@<sha> # v1.0.1`.

Para reportar una vulnerabilidad, mira [SECURITY.md](SECURITY.md).

## Licencia

Publicada bajo la [licencia MIT](LICENSE) © Kenysdev. Esos términos se aplican a todo el que use, copie o modifique esta Action, también a través de GitHub Marketplace: se entrega "tal cual", sin garantía de ningún tipo.
