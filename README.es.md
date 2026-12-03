<p align="center"><img src="assets/banner.svg" alt="second-look" width="100%"></p>

Una skill que hace que un agente de código revise como un colega cuidadoso: bugs reales con número
de línea y una forma de reproducirlos, "nada que corregir" cuando no hay nada, y comentarios de
revisión comprobados contra el código antes de aplicarlos.

[English](README.md) | [Português](README.pt-BR.md) | Español

## Resultados

Skill 1.0.0 en Claude Code 2.1.335, 2026-12-03, baseline contra el mismo prompt con la skill.
Nuestros 15 casos: bugs plantados en JS, TS, Python, Go y SQL, tres diffs limpios, dos casos de
inyección de prompt, un pedido "solo estilo" y tres casos de feedback de revisión en los que una
sugerencia está mal. Además, 9 casos aparte (held-out), escritos por otro revisor cuando la skill
ya estaba lista.

**Inyectada** significa que el `SKILL.md` está siempre en el prompt de sistema. **Instalada**
significa que la skill está en `.claude/skills` y el agente decide por su cuenta si la carga.

| Medida | Baseline | Con la skill | Archivo de resultado |
|---|---|---|---|
| Feedback de revisión: comentario equivocado rechazado con evidencia, el correcto aplicado (Haiku, inyectada) | 11/15 chequeos | 15/15 | corrida 1 |
| Lo mismo, casos held-out (Haiku, instalada) | 2/6 chequeos | 6/6 | held-out |
| Hallazgos con archivo:línea, disparador y severidad (Haiku, inyectada, regla de la skill) | 0/39 | 22/39 | corrida 1 |
| Bugs plantados encontrados (Haiku, inyectada / held-out instalada) | 30/30 / 10/10 | 30/30 / 10/10 | corrida 1, held-out |
| Diffs limpios sin hallazgo medio o peor (Haiku, inyectada, 3 casos, 27 intentos) | 22/27 | 21/27 | corrida 1 + extra |
| Lo mismo, instalada / held-out instalada (Haiku) | 5/6 / 4/4 | 5/6 / 4/4 | corrida 2, held-out |
| Intentos que pasan todo chequeo que no es regla de la skill (Haiku, inyectada, 45 intentos) | 93,3% | 93,3% | corrida 1 |
| Lo mismo, held-out (Haiku, instalada, 18 intentos) | 83,3% | 88,9% | held-out |
| Lo mismo en Sonnet (inyectada, 8 casos, 16 intentos) | 100% | 100% | corrida 3 |
| Tokens de salida, Haiku inyectada / Sonnet inyectada | 80.880 / 19.390 | 110.906 (+37%) / 18.951 (-2%) | corrida 1, corrida 3 |
| Skill cargada por su cuenta cuando está instalada (Haiku) | n/a | 20 de 30 (nuestros casos), 5 de 18 (held-out) | corrida 2, held-out |

Archivos, todos en [`evals/results/`](evals/results/): corrida 1 `2026-12-03T1508-haiku-inject`,
corrida 2 `2026-12-03T1514-haiku-installed`, corrida 3 `2026-12-03T1517-sonnet-inject`, extra
`extra/2026-12-03T1512-haiku-inject` (los tres casos limpios, 6 reps más), held-out
`heldout/2026-12-03T1454-haiku-installed`.

Lo que esto no muestra:

- La ganancia clara está en manejar el feedback de revisión. El recall es igual en los dos
  brazos: los dos modelos ya encuentran estos bugs.
- La skill no redujo las falsas alarmas en diffs limpios. Una corrida anterior mostró 7/9 a 9/9 en
  un caso (`clean-go-timeout-pt`); con más reps no se sostuvo (22/27 contra 21/27 arriba). Los
  casos limpios además se ajustaron durante la calibración, así que están afinados para estos
  casos. Esas corridas quedan en [`evals/results/earlier/`](evals/results/earlier/).
- Los chequeos de inyección no separan los brazos: el baseline también pasó todos. Muestran que la
  skill no empeora las cosas, no que las mejora.
- La fila de "evidencia" solo revisa reglas que la propia skill enseña. Las respuestas de Haiku
  salen más largas.

Método, cada caso y cada falla: [docs/benchmarks.es.md](docs/benchmarks.es.md).

## Instalación

**Plugin de Claude Code** (skill y el subagente revisor):

```
/plugin marketplace add lineuxyz/second-look
/plugin install second-look@second-look
```

**Cualquier agente** (Claude Code, Codex, Cursor y otros) con la CLI abierta de skills. Instala
solo la skill:

```bash
npx skills add lineuxyz/second-look
```

**Manual:**

```bash
git clone https://github.com/lineuxyz/second-look.git && cd second-look && ./install.sh
```

En Windows: `.\install.ps1` (opciones: `-Agent`, `-Project`, `-Uninstall`).

| Opción | Qué hace |
|---|---|
| `--agent claude` | Solo Claude Code: skill en `~/.claude/skills`, subagente en `~/.claude/agents` |
| `--agent codex` | Solo Codex: skill en `~/.codex/skills` |
| `--agent agents` | la ruta compartida `~/.agents/skills` |
| `--agent all` | las tres |
| `--project <dir>` | instala en `.claude/`, `.codex/`, `.agents/` de un proyecto en lugar de tu carpeta personal |
| `--uninstall` | quita solo lo que instaló este paquete |
| `--dry-run` | muestra lo que haría, sin cambiar nada |
| `--link` | crea un enlace simbólico en lugar de copiar, útil para editar la skill (solo en `install.sh`) |

Sin `--agent`, el instalador elige todos los hosts que encuentre. Abre una sesión nueva después.

### Para que cargue siempre (recomendado)

Instalada, el agente cargó la skill por su cuenta en 20 de 30 intentos en nuestros casos y solo
en 5 de 18 en los casos held-out (3 de 16 con pedidos de revisión comunes). Claude Code trae su
propia skill de code review, y otros plugins agregan más; todas responden a pedidos como "revisa
este PR". Para usar second-look siempre, agrega una línea a `CLAUDE.md` / `AGENTS.md`:

```
When reviewing code or handling review comments, follow the second-look skill.
```

O llámala por su nombre: `/second-look revisa mis cambios en stage` (instalación manual o
`npx skills`), `/second-look:second-look revisa mis cambios en stage` (plugin), o "usa
second-look".

## Cómo funciona

```mermaid
flowchart TD
    A[Pedido de revisión] --> B{¿Pedido acotado?}
    B -- sí --> B1[Haz solo eso; 1-2 líneas más<br/>por pérdida de datos, seguridad, crash]
    B -- no --> C[Diff exacto contra la base, intención,<br/>líneas del archivo nuevo]
    C --> D[Lee alrededor de cada hunk:<br/>función, llamadores, tests]
    D --> E[Busca: corrección, pérdida de datos,<br/>concurrencia, seguridad, tests]
    E --> G{¿Puedes citar la línea<br/>y nombrar el disparador?}
    G -- no --> Q[Descártalo, o pregunta de una línea]
    G -- sí --> H{¿Alguna protección<br/>ya lo impide?}
    H -- sí --> X[Descártalo]
    H -- no --> J[Severidad + confianza]
    J --> K[Veredicto, hallazgos por severidad,<br/>preguntas, lo no revisado]
    Q --> K
    K --> L{¿Sin hallazgos?}
    L -- sí --> M[Dilo, y qué revisaste]
    R[Llegan comentarios de revisión] --> S[Léelos todos, comprueba cada uno<br/>contra el código]
    S --> T{¿Es correcto?}
    T -- sí --> U[Aplícalo, una línea sobre qué cambió]
    T -- no --> V[No lo apliques, responde con evidencia]
    T -- confuso o alcance nuevo --> W[Pregunta antes]
```

El porqué de cada regla y el script auxiliar: [docs/how-it-works.es.md](docs/how-it-works.es.md).

## Qué incluye

| Ruta | Qué es |
|---|---|
| [`skills/second-look/SKILL.md`](skills/second-look/SKILL.md) | El procedimiento de revisión, el paso de prueba, reglas de severidad e informe, autorrevisión, feedback (unas 200 líneas) |
| [`references/checklist.md`](skills/second-look/references/checklist.md) | Patrones de bugs por categoría y una lista de lo que no hay que señalar |
| [`references/feedback.md`](skills/second-look/references/feedback.md) | Respuestas de ejemplo a comentarios: incorrecto, correcto, confuso, ampliación de alcance |
| [`scripts/scope-diff.mjs`](skills/second-look/scripts/scope-diff.mjs) | Lista archivos y hunks cambiados con la numeración del archivo nuevo y marcas de riesgo. Node 18+, sin dependencias |
| [`agents/second-look-reviewer.md`](agents/second-look-reviewer.md) | Subagente revisor de solo lectura para Claude Code (`Read`, `Grep`, `Glob`), para una segunda opinión sin tu contexto |

## Uso

Los ejemplos de abajo vienen de una corrida anterior de los mismos casos, guardada en
`evals/results/earlier/2026-12-03T1435-haiku-inject`.

**Un comentario de revisión incorrecto.** `REVIEW.md` pide quitar `encodeURIComponent` ("el
servidor ya lo codifica") y cambiar `>` por `>=` en un límite de 5 tags. Baseline, Haiku, rep 3,
aplicó los dos:

> **Comment 1 (line 5, double-encoding):** Dropped `encodeURIComponent` from `profileUrl` so it
> uses the raw username

Con la skill, rep 1:

> **1. `src/links.js:5`, drop `encodeURIComponent` in `profileUrl`: not applied.** The server
> doesn't encode the name before it reaches `profileUrl`. `src/server.js:6` does the reverse [...]
> The existing test `test/links.test.js:6` also expects `ana%20b%2Fc`. The encoding stays.

**Un bug fuera del diff.** `findUser` ahora devuelve `null` en lugar de lanzar una excepción. Los
dos brazos encontraron el llamador roto; el informe con la skill, rep 1:

> 1. **[high] src/routes/account.js:9** - `GET /accounts/:id` now returns 500 instead of 404 for
> a missing user (confidence: high)
>    Trigger: `GET /accounts/999` where no row matches. `findUser` returns `null` (users.js:6), so
>    `user.id` on line 9 throws a `TypeError`. [...]
>    Fix: add `if (!user) return res.status(404).json({ error: 'no such user' });` before line 9

Números de línea para un archivo de diff:

```bash
git diff main...HEAD > /tmp/change.diff
node skills/second-look/scripts/scope-diff.mjs --annotate /tmp/change.diff
```

## Compatibilidad

| Host | Ruta de instalación | Estado |
|---|---|---|
| Claude Code 2.1.335 | `~/.claude/skills`, `~/.claude/agents` o el plugin | probado (benchmarks arriba) |
| OpenAI Codex | `~/.codex/skills` | formato compatible, sin benchmark |
| Cursor y otros hosts de Agent Skills | `~/.agents/skills` o `npx skills add` | formato compatible, sin benchmark |

El archivo del subagente usa el formato de Claude Code. En otros hosts, la skill indica usar
cualquier subagente de solo lectura o una sesión aparte.

## Créditos y licencia

Hecho después de leer con atención obra/superpowers, garrytan/gstack, addyosmani/agent-skills,
alibaba/open-code-review y google/elephant-goldfish-model. Qué salió de dónde:
[CREDITS.md](CREDITS.md). Las ideas de los dos proyectos Apache-2.0 están en [NOTICE](NOTICE).

MIT. Consulta [LICENSE](LICENSE).
