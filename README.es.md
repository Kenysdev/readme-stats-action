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

- **Texto, no imagen.** Markdown nativo que sigue el tema claro u oscuro de GitHub, siempre nítido, y que se puede seleccionar y buscar.
- **Lenguajes por categoría.** Programación, frontend, scripting y DevOps, datos y documentación, cada lenguaje con su ícono, su barra y su porcentaje.
- **Los lenguajes que realmente escribes.** Tus repositorios cuentan por su código, y tus pull requests a proyectos de otras personas cuentan por los archivos que cambiaste, así que tu trabajo open source aparece sin que un repositorio políglota sume lenguajes que nunca tocaste.
- **Historial limpio.** Un solo commit de estadísticas encima de tu historial, que se actualiza solo cuando cambian tus números, en vez de cientos de commits al año.
- **Rápida e independiente.** Sin servidor y sin dependencias: corre con tus propios minutos de Actions, y todos tus años de contribuciones llegan en una sola consulta.

## Inicio rápido

Todo ocurre en GitHub: no hay nada que clonar, instalar ni descargar.

**1. Marca dónde va la tarjeta** en el README de tu perfil (el repositorio que se llama como tu usuario):

```markdown
<!-- README-STATS:START -->
<!-- README-STATS:END -->
```

**2. Agrega un token** _(opcional, recomendado)_. Sin él, la tarjeta solo cuenta tu actividad pública. Para números completos, [crea un token fine-grained](https://github.com/settings/personal-access-tokens/new) con acceso a _All repositories_ y dos permisos, ambos _Read-only_: **Metadata** y **Contents**. Guárdalo en el repositorio de tu perfil como el secreto `README_STATS_TOKEN` (_Settings → Secrets and variables → Actions_).

<details>
<summary>Paso a paso</summary>

1. Abre [_Settings → Developer settings → Personal access tokens → Fine-grained tokens_](https://github.com/settings/personal-access-tokens/new) y elige **Generate new token**.
2. Ponle un nombre (por ejemplo `README stats`) y una fecha de vencimiento.
3. En **Repository access**, elige **All repositories**.
4. En **Permissions**, agrega **Contents** con acceso **Read-only**. **Metadata** se agrega sola como solo lectura. No agregues nada más.
5. Elige **Generate token** y cópialo: GitHub lo muestra una sola vez.
6. En el repositorio de tu perfil, abre _Settings → Secrets and variables → Actions_ y elige **New repository secret**.
7. Llámalo `README_STATS_TOKEN`, pega el token y elige **Add secret**.

**Cuando el token venza**, la ejecución falla con `GitHub rejected the token (401)`: genera uno nuevo y actualiza el secreto con él.

</details>

**3. Agrega el workflow** al mismo repositorio como `.github/workflows/readme-stats.yml`:

```yaml
name: README stats

on:
  schedule:
    - cron: "17 6 * * *" # todos los días a las 06:17 UTC
  workflow_dispatch: # agrega un botón "Run workflow"
  push: # actualiza la tarjeta en cuanto cambias este archivo
    branches: [main]
    paths: [.github/workflows/readme-stats.yml]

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
          # Sin el secreto, usa solo los datos públicos.
          token: ${{ secrets.README_STATS_TOKEN || github.token }}
          locale: es
```

**Y listo.** Ejecútalo una vez desde _Actions → README stats → Run workflow_ para ver la tarjeta de inmediato; después se actualiza sola todos los días, y al momento cada vez que cambies este archivo.

## Personalizar

> [!TIP]
> Este paso es opcional: los valores por defecto ya dan la tarjeta de las imágenes, con tus propios números.

Para cambiar algo, agrega su opción debajo de `with:` en tu workflow. Por ejemplo, `show_languages: false` oculta los lenguajes:

```yaml
      - uses: Kenysdev/readme-stats-action@v1
        with:
          token: ${{ secrets.README_STATS_TOKEN || github.token }}
          title: "🖥️ GitHub Analytics"
          locale: es
          show_stats: contributions, commits, prs, reviews
          timezone: America/Mexico_City
```

<details>
<summary><b>Tarjeta</b> · título, idioma, estadísticas, alineación, pie</summary>

| Input | Por defecto | Qué hace |
|---|---|---|
| `title` | `📊 Estadísticas de GitHub`, según el idioma | Título de la tarjeta. |
| `locale` | `en` | Idioma de la tarjeta: `en` o `es`. |
| `show_stats` | `contributions, commits, prs, contributed_to` | Datos que se muestran, en ese orden. También hay `issues`, `reviews`, `stars`, `repos` y `followers`. `none` oculta la fila. |
| `align` | `center` | `center` o `left`. |
| `show_footer` | `true` | Muestra la línea "actualizado automáticamente", con la fecha en que cambiaron tus datos por última vez. |
| `timezone` | `UTC` | Zona horaria de esa fecha, por ejemplo `America/Mexico_City`. |

</details>

<details>
<summary><b>Lenguajes</b> · origen, categorías, límites, exclusiones, íconos y barras</summary>

| Input | Por defecto | Qué hace |
|---|---|---|
| `show_languages` | `true` | Muestra la sección de lenguajes. |
| `languages_from` | `repos_and_prs` | `repos_and_prs`: el código de tus repositorios más los archivos que cambiaste en pull requests a repositorios ajenos. `repos`: solo tus repositorios. |
| `max_languages_per_category` | `8` | Lenguajes por categoría; el resto se pliega en una lista "+ N más". |
| `min_language_percent` | `0.5` | Los lenguajes con menor porcentaje también se pliegan (el principal de cada categoría siempre se ve). |
| `hide_categories` | | Categorías que se ocultan: `programming`, `frontend`, `devops`, `data`, `docs`. |
| `category_overrides` | | Cambia lenguajes de categoría: `Jupyter Notebook:programming, Vue:frontend`. |
| `exclude_repos` | | Repositorios cuyo código no se cuenta. |
| `exclude_languages` | | Lenguajes que nunca se muestran. |
| `include_forks` | `false` | Cuenta el código de tus forks (casi todo es de otras personas). |
| `include_archived` | `true` | Cuenta el código de tus repositorios archivados. |
| `icons` | `true` | Muestra un ícono junto a cada lenguaje. |
| `icon_size` | `16` | Tamaño de los íconos en píxeles. |
| `bar_width` | `20` | Largo de las barras en caracteres: la más larga, o el riel completo con `bar_scale: total`. `0` oculta las barras. |
| `bar_scale` | `largest` | `largest`: la barra más larga es tu lenguaje más usado y las demás se escalan a ella. `total`: cada barra es su parte del 100% de tu código, sobre un riel gris. |

</details>

<details>
<summary><b>Datos y commits</b> · token, usuario, contribuciones privadas, archivo, modo de commit</summary>

| Input | Por defecto | Qué hace |
|---|---|---|
| `token` | `github.token` | Token que lee tus estadísticas (mira el inicio rápido). |
| `username` | dueño del repositorio | De quién son las estadísticas. |
| `count_private` | `true` | Suma las contribuciones privadas que el token no ve, si tu perfil las muestra. |
| `readme_path` | `README.md` | Archivo que se actualiza. |
| `commit_mode` | `amend` | `amend`, `new` o `none`, explicados abajo. |
| `commit_message` | `chore(readme-stats): update stats` | Mensaje del commit de estadísticas. |
| `dry_run` | `false` | Muestra la tarjeta en el log de la ejecución, sin escribir nada. |

Los pasos siguientes pueden leer dos salidas: `changed` (`true` o `false`) y `commit` (`amended`, `committed` o `none`).

</details>

## Cómo hace los commits

La Action solo hace commit cuando cambian tus números: una fecha nueva no cuenta, así que el pie muestra cuándo cambiaron tus **datos** por última vez. Hay tres modos:

| `commit_mode` | Qué hace |
|---|---|
| `amend` _(por defecto)_ | Mantiene **un solo** commit de estadísticas encima de tu historial. Mientras el último commit siga siendo el suyo, lo actualiza; en cuanto haces un commit tú, la siguiente actualización empieza uno nuevo. |
| `new` | Agrega un commit nuevo en cada actualización. |
| `none` | Actualiza el README en la copia temporal de tu repositorio que usa el workflow, y **no** hace commit. Solo sirve en workflows donde un paso posterior hace el commit, por ejemplo para guardar varios archivos generados en un solo commit. Sin ese paso, el cambio se pierde al terminar la ejecución. |

> [!NOTE]
> Con `amend`, el commit de estadísticas de tu rama se reescribe. Editar desde github.com no requiere nada especial; si editas el README en tu computadora, haz `git pull --rebase` antes de hacer commit. El bot nunca sobrescribe tu trabajo: si haces push durante una ejecución, su push falla sin dañar nada y la siguiente ejecución lo pone al día. Si tu rama no permite push forzado, crea un commit nuevo y te avisa; usa `commit_mode: new` para no intentarlo.

## Vista previa antes de publicar (opcional)

Puedes ver la tarjeta en tu computadora antes de que el workflow haga commit. Es la única parte que necesita una copia de este repositorio, además de [Node.js 24+](https://nodejs.org); el código ya viene compilado, así que no hay nada que instalar ni compilar.

<details>
<summary><b>Cómo generar la vista previa</b></summary>

```bash
git clone https://github.com/Kenysdev/readme-stats-action
cd readme-stats-action
export GITHUB_TOKEN=<token>             # PowerShell: $env:GITHUB_TOKEN = "<token>"
node dist/cli.js --username <usuario>   # imprime la tarjeta en la terminal
```

Para verla como la mostrará GitHub, dentro de tu propio README (aquí, un clon del repositorio de tu perfil junto a esta carpeta), con selector claro/oscuro:

```bash
node dist/cli.js --username <usuario> --readme ../<usuario>/README.md --html preview.html
```

Luego abre `preview.html`. Tu README solo se lee: la tarjeta se mete en una copia y no se hace ningún commit.

Todas las opciones de la vista previa:

| Opción | Qué hace |
|---|---|
| `--username <usuario>` | **Obligatoria.** De quién son las estadísticas. |
| `--readme <ruta>` | Un README con los marcadores, que se usa como base. Sin esta opción, el resultado es solo la tarjeta. |
| `--out <archivo.md>` | Guarda el Markdown resultante en ese archivo. |
| `--html <archivo.html>` | Guarda una página que muestra el resultado tal como lo renderiza GitHub, con su propia API de Markdown. |
| `--<input> <valor>` | Cualquier opción de la Action, con guiones o guiones bajos: `--locale es`, `--show-stats "commits, prs"`. |
| `--token <token>` | El token, si no está en `GITHUB_TOKEN` ni en `GH_TOKEN`. |

Sin `--out` ni `--html`, el resultado se imprime en la terminal. Las rutas relativas parten de la carpeta donde está la terminal. `pnpm preview ...` ejecuta el mismo comando.

Para ver de dónde sale cada número, año por año, con el mismo token: `node dist/diagnose.js <usuario>`.

</details>

## Preguntas frecuentes

<details>
<summary><b>¿Qué cuenta cada estadística?</b></summary>

Los números siguen [las reglas de contribuciones de GitHub](https://docs.github.com/es/account-and-profile/setting-up-and-managing-your-github-profile/managing-contribution-settings-on-your-profile/why-are-my-contributions-not-showing-up-on-my-profile):

- **Commits:** cuentan cuando llegan a la rama principal (o `gh-pages`) de un repositorio que **no es fork**, hechos con un email vinculado a tu cuenta. Los de otras ramas cuentan al hacer merge en la rama principal; los de tu fork cuentan cuando tu pull request se integra en el repositorio original, y aparecen ahí. Los privados se suman si tu perfil muestra contribuciones privadas (`count_private`).
- **Contribuciones:** el total de tu gráfico de contribuciones: commits, pull requests, issues, revisiones y repositorios creados. Otras tarjetas llaman "commits" a este número.
- **Pull requests e issues:** los que el token puede ver; un token fine-grained solo ve los repositorios privados de la cuenta para la que se creó.
- **Contribuí a:** cada repositorio (`dueño/nombre`) donde hiciste commits, abriste una pull request o un issue, o hiciste una revisión.
- **Lenguajes:** los bytes de tus repositorios (como los mide la barra de lenguajes de GitHub), más las líneas agregadas en tus pull requests abiertas o integradas en repositorios ajenos, según el lenguaje de cada archivo (unos 40 bytes por línea). Una pull request solo cuenta la parte de sus commits que es tuya, un commit que pasa por varias pull requests (tu fork y luego el original) cuenta una sola vez, y los commits de merge no cuentan. Tampoco cuenta lo que GitHub excluye (Markdown, JSON, archivos lock, dependencias, carpetas de build y de documentación). No se incluyen los commits subidos directo a repositorios ajenos sin pull request, porque la API de GitHub no da sus archivos de forma eficiente. Las barras y los porcentajes muestran cuánto código escribiste en cada lenguaje, no qué tan bien lo conoces.

Para comparar con otras tarjetas, las [herramientas de vista previa](#vista-previa-antes-de-publicar-opcional) incluyen `node dist/diagnose.js <usuario>`, que muestra todo esto año por año, a dónde fueron tus pull requests y qué lenguajes aportan.

</details>

<details>
<summary><b>¿Cómo se agrupan los lenguajes y de dónde salen los íconos?</b></summary>

La API de GitHub da el nombre de cada lenguaje, no su tipo, así que la agrupación sale de [`src/languages.ts`](src/languages.ts). Los lenguajes desconocidos cuentan como programación; puedes moverlos con `category_overrides`.

Hay íconos para 125 lenguajes: logos a color de [Devicon](https://devicon.dev) y, si no hay, logos de un color de [Simple Icons](https://simpleicons.org). Un logo que no se leería en el tema claro o en el oscuro de GitHub (Rust, Solidity…) se dibuja en gris, y un lenguaje sin logo lleva un ícono genérico `</>`, así todas las filas quedan alineadas.

</details>

<details>
<summary><b>Solución de problemas</b></summary>

| Mensaje | Qué hacer |
|---|---|
| `Permission ... denied` / `403` al hacer push | Agrega `permissions: contents: write` al workflow. |
| `GitHub rejected the token (401)` | El token venció o se borró: genera uno nuevo y actualiza el secreto `README_STATS_TOKEN`. |
| `Input required and not supplied: token` | El secreto no existe o está vacío: usa `${{ secrets.README_STATS_TOKEN \|\| github.token }}`, como en el inicio rápido. |
| `detached commit (a pull request or tag run)` | Ejecuta el workflow con `schedule`, `workflow_dispatch` o `push`, no en pull requests. |
| `This branch does not accept force pushes` (aviso) | La rama está protegida contra push forzado, así que las estadísticas se guardaron en un commit nuevo. Usa `commit_mode: new`, o permite el push forzado en esa rama. |
| `protection rules declined the push` | Las reglas de la rama rechazan incluso un push normal (por ejemplo, exigen pull requests o commits firmados). Relaja la regla, o usa `commit_mode: none` y haz el commit del README en un paso propio. |
| `The branch changed while the stats were being built` (aviso) | Alguien hizo push durante la ejecución. No se sobrescribió nada; la siguiente ejecución lo pone al día. |
| `Some data was left out` (aviso) | Parte de los datos es de una organización para la que tu token no está autorizado (SAML). Autoriza el token o ignora el aviso. |
| `rate limit was reached` | Demasiadas llamadas a la API en la última hora; la siguiente ejecución funcionará. |

</details>

## Seguridad y privacidad

- **El token solo lee.** Solo se envía a la API de GitHub, para leer tus estadísticas, y nunca se usa para hacer push. Es mejor un token fine-grained: uno clásico necesita el permiso `repo`, que también puede escribir en todos tus repositorios.
- **La escritura se queda en el repositorio de tu perfil.** El commit usa el `GITHUB_TOKEN` propio del workflow, que solo alcanza ese repositorio y caduca al terminar la ejecución.
- **Solo cambia el README.** Solo se reescribe el texto entre los marcadores, y solo se hace commit de ese archivo, aunque otro paso haya preparado más. Se rechazan las rutas y enlaces fuera del repositorio, y los archivos que no estén en UTF-8. Solo enmienda su propio commit, y hace push con candado, así que nunca sobrescribe el trabajo de nadie.
- **No recoge datos ni instala nada.** Sin servidor, sin analíticas y sin dependencias en ejecución: solo se comunica con la API de GitHub y con tu repositorio, y lo que corre es la carpeta `dist/` que puedes leer aquí. Los íconos llegan a tus visitantes a través del proxy de imágenes de GitHub, así que los sitios de los íconos no ven quién visita tu perfil.
- **Fíjala si lo prefieres.** `@v1` sigue cada versión 1.x. Para ejecutar una versión exacta que ya revisaste, usa el SHA completo de su commit: `Kenysdev/readme-stats-action@<sha> # v1.0.1`.

Para reportar una vulnerabilidad, mira [SECURITY.md](SECURITY.md).

## Desarrollo

Node 24+ y [pnpm](https://pnpm.io/installation) (la versión está fijada en `package.json` y pnpm cambia a ella solo). El código está en TypeScript en `src/`; la Action ejecuta `dist/`, que se sube compilado, y el CI falla si no está al día.

```bash
pnpm install
pnpm lint       # Biome: lint y formato (pnpm format los corrige)
pnpm test       # revisión de tipos, tests y tests de commits con repositorios git reales
pnpm build      # src/ -> dist/ (sube dist/ junto con tu cambio)
pnpm linguist   # regenera src/data/languages.json y extensions.json desde la versión fijada de Linguist
pnpm icons      # regenera src/data/icons.json (Devicon y Simple Icons, revisando cada URL)
```

## Licencia

Publicada bajo la [licencia MIT](LICENSE) © Kenysdev. Esos términos se aplican a todo el que use, copie o modifique esta Action, también a través de GitHub Marketplace: se entrega "tal cual", sin garantía de ningún tipo.
