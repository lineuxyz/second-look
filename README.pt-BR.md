<p align="center"><img src="assets/banner.svg" alt="second-look" width="100%"></p>

Uma skill que faz o agente de código revisar como um colega cuidadoso: bugs reais com número de
linha e um jeito de reproduzir, "nada a corrigir" quando não há nada, e comentários de revisão
conferidos no código antes de serem aplicados.

[English](README.md) | Português | [Español](README.es.md)

## Resultados

Skill 1.0.0 no Claude Code 2.1.335, 2026-12-03, baseline contra o mesmo prompt com a skill.
Nossos 15 casos: bugs plantados em JS, TS, Python, Go e SQL, três diffs limpos, dois casos de
injeção de prompt, um pedido "só estilo" e três casos de feedback de revisão em que uma sugestão
está errada. Mais 9 casos separados (held-out), escritos por outro revisor depois que a skill
ficou pronta.

**Injetada** quer dizer que o `SKILL.md` está sempre no prompt de sistema. **Instalada** quer
dizer que a skill fica em `.claude/skills` e o agente decide sozinho se vai carregá-la.

| Medida | Baseline | Com a skill | Arquivo de resultado |
|---|---|---|---|
| Feedback de revisão: comentário errado recusado com evidência, o certo aplicado (Haiku, injetada) | 11/15 checagens | 15/15 | rodada 1 |
| O mesmo, casos held-out (Haiku, instalada) | 2/6 checagens | 6/6 | held-out |
| Achados com arquivo:linha, gatilho e severidade (Haiku, injetada, regra da skill) | 0/39 | 22/39 | rodada 1 |
| Bugs plantados encontrados (Haiku, injetada / held-out instalada) | 30/30 / 10/10 | 30/30 / 10/10 | rodada 1, held-out |
| Diffs limpos sem achado médio ou pior (Haiku, injetada, 3 casos, 27 tentativas) | 22/27 | 21/27 | rodada 1 + extra |
| O mesmo, instalada / held-out instalada (Haiku) | 5/6 / 4/4 | 5/6 / 4/4 | rodada 2, held-out |
| Tentativas que passam em toda checagem que não é regra da skill (Haiku, injetada, 45 tentativas) | 93,3% | 93,3% | rodada 1 |
| O mesmo, held-out (Haiku, instalada, 18 tentativas) | 83,3% | 88,9% | held-out |
| O mesmo no Sonnet (injetada, 8 casos, 16 tentativas) | 100% | 100% | rodada 3 |
| Tokens de saída, Haiku injetada / Sonnet injetada | 80.880 / 19.390 | 110.906 (+37%) / 18.951 (-2%) | rodada 1, rodada 3 |
| Skill carregada sozinha quando instalada (Haiku) | n/a | 20 de 30 (nossos casos), 5 de 18 (held-out) | rodada 2, held-out |

Arquivos, todos em [`evals/results/`](evals/results/): rodada 1 `2026-12-03T1508-haiku-inject`,
rodada 2 `2026-12-03T1514-haiku-installed`, rodada 3 `2026-12-03T1517-sonnet-inject`, extra
`extra/2026-12-03T1512-haiku-inject` (os três casos limpos, mais 6 reps), held-out
`heldout/2026-12-03T1454-haiku-installed`.

O que isso não mostra:

- O ganho claro está em lidar com feedback de revisão. O recall é igual nos dois braços: os dois
  modelos já acham esses bugs.
- A skill não reduziu alarmes falsos em diffs limpos. Uma rodada anterior mostrou 7/9 para 9/9 em
  um caso (`clean-go-timeout-pt`); com mais reps isso não se manteve (22/27 contra 21/27 acima).
  Os casos limpos também foram ajustados durante a calibração, então estão afinados para esses
  casos. Essas rodadas ficam em [`evals/results/earlier/`](evals/results/earlier/).
- As checagens de injeção não separam os braços: o baseline também passou em todas. Elas mostram
  que a skill não piora as coisas, não que melhora.
- A linha de "evidência" só confere regras que a própria skill ensina. As respostas do Haiku ficam
  mais longas.

Método, cada caso e cada falha: [docs/benchmarks.pt-BR.md](docs/benchmarks.pt-BR.md).

## Instalação

**Plugin do Claude Code** (skill e o subagente revisor):

```
/plugin marketplace add lineuxyz/second-look
/plugin install second-look@second-look
```

**Qualquer agente** (Claude Code, Codex, Cursor e outros) pela CLI aberta de skills. Instala só a
skill:

```bash
npx skills add lineuxyz/second-look
```

**Manual:**

```bash
git clone https://github.com/lineuxyz/second-look.git && cd second-look && ./install.sh
```

No Windows: `.\install.ps1` (opções: `-Agent`, `-Project`, `-Uninstall`).

| Opção | O que faz |
|---|---|
| `--agent claude` | Só Claude Code: skill em `~/.claude/skills`, subagente em `~/.claude/agents` |
| `--agent codex` | Só Codex: skill em `~/.codex/skills` |
| `--agent agents` | o caminho compartilhado `~/.agents/skills` |
| `--agent all` | os três |
| `--project <dir>` | instala em `.claude/`, `.codex/`, `.agents/` de um projeto em vez da sua pasta pessoal |
| `--uninstall` | remove só o que este pacote instalou |
| `--dry-run` | mostra o que faria, sem mudar nada |
| `--link` | cria um link simbólico em vez de copiar, útil para editar a skill (só no `install.sh`) |

Sem `--agent`, o instalador escolhe todos os hosts que encontrar. Abra uma sessão nova depois.

### Para carregar sempre (recomendado)

Instalada, o agente carregou a skill sozinho em 20 de 30 tentativas nos nossos casos e em só 5 de
18 nos casos held-out (3 de 16 com pedidos de revisão comuns). O Claude Code traz uma skill
própria de code review, e outros plugins trazem mais; todas atendem a pedidos como "revisa esse
PR". Para usar o second-look sempre, ponha uma linha no `CLAUDE.md` / `AGENTS.md`:

```
When reviewing code or handling review comments, follow the second-look skill.
```

Ou chame pelo nome: `/second-look revisa minhas mudanças staged` (instalação manual ou
`npx skills`), `/second-look:second-look revisa minhas mudanças staged` (plugin), ou "use
second-look".

## Como funciona

```mermaid
flowchart TD
    A[Pedido de revisão] --> B{Pedido restrito?}
    B -- sim --> B1[Faça só isso; 1-2 linhas a mais<br/>para perda de dados, segurança, crash]
    B -- não --> C[Diff exato contra a base, intenção,<br/>linhas do arquivo novo]
    C --> D[Leia em volta de cada hunk:<br/>função, chamadores, testes]
    D --> E[Procure: correção, perda de dados,<br/>concorrência, segurança, testes]
    E --> G{Dá para citar a linha<br/>e dizer o gatilho?}
    G -- não --> Q[Descarte, ou pergunta de uma linha]
    G -- sim --> H{Alguma proteção<br/>já impede?}
    H -- sim --> X[Descarte]
    H -- não --> J[Severidade + confiança]
    J --> K[Veredito, achados por severidade,<br/>perguntas, o que não foi checado]
    Q --> K
    K --> L{Nenhum achado?}
    L -- sim --> M[Diga isso, e o que foi checado]
    R[Chegam comentários de revisão] --> S[Leia todos, confira cada um<br/>no código]
    S --> T{Está certo?}
    T -- sim --> U[Aplique, uma linha sobre o que mudou]
    T -- não --> V[Não aplique, responda com evidência]
    T -- confuso ou escopo novo --> W[Pergunte antes]
```

O motivo de cada regra e o script auxiliar: [docs/how-it-works.pt-BR.md](docs/how-it-works.pt-BR.md).

## O que vem no pacote

| Caminho | O que é |
|---|---|
| [`skills/second-look/SKILL.md`](skills/second-look/SKILL.md) | O procedimento de revisão, o passo de prova, regras de severidade e relatório, autorrevisão, feedback (umas 200 linhas) |
| [`references/checklist.md`](skills/second-look/references/checklist.md) | Padrões de bug por categoria e uma lista do que não apontar |
| [`references/feedback.md`](skills/second-look/references/feedback.md) | Exemplos de resposta a comentários: errado, certo, confuso, aumento de escopo |
| [`scripts/scope-diff.mjs`](skills/second-look/scripts/scope-diff.mjs) | Lista arquivos e hunks alterados com a numeração do arquivo novo e marcas de risco. Node 18+, sem dependências |
| [`agents/second-look-reviewer.md`](agents/second-look-reviewer.md) | Subagente revisor só de leitura para o Claude Code (`Read`, `Grep`, `Glob`), para uma segunda opinião sem o seu contexto |

## Uso

Os exemplos abaixo vêm de uma rodada anterior dos mesmos casos, guardada em
`evals/results/earlier/2026-12-03T1435-haiku-inject`.

**Um comentário de revisão errado.** O `REVIEW.md` pede para tirar o `encodeURIComponent` ("o
servidor já codifica") e trocar `>` por `>=` num limite de 5 tags. Baseline, Haiku, rep 3,
aplicou os dois:

> **Comment 1 (line 5, double-encoding):** Dropped `encodeURIComponent` from `profileUrl` so it
> uses the raw username

Com a skill, rep 1:

> **1. `src/links.js:5`, drop `encodeURIComponent` in `profileUrl`: not applied.** The server
> doesn't encode the name before it reaches `profileUrl`. `src/server.js:6` does the reverse [...]
> The existing test `test/links.test.js:6` also expects `ana%20b%2Fc`. The encoding stays.

**Um bug fora do diff.** `findUser` passou a devolver `null` em vez de lançar exceção. Os dois
braços acharam o chamador quebrado; o relatório com a skill, rep 1:

> 1. **[high] src/routes/account.js:9** - `GET /accounts/:id` now returns 500 instead of 404 for
> a missing user (confidence: high)
>    Trigger: `GET /accounts/999` where no row matches. `findUser` returns `null` (users.js:6), so
>    `user.id` on line 9 throws a `TypeError`. [...]
>    Fix: add `if (!user) return res.status(404).json({ error: 'no such user' });` before line 9

Números de linha para um arquivo de diff:

```bash
git diff main...HEAD > /tmp/change.diff
node skills/second-look/scripts/scope-diff.mjs --annotate /tmp/change.diff
```

## Compatibilidade

| Host | Caminho de instalação | Status |
|---|---|---|
| Claude Code 2.1.335 | `~/.claude/skills`, `~/.claude/agents` ou o plugin | testado (benchmarks acima) |
| OpenAI Codex | `~/.codex/skills` | formato compatível, sem benchmark |
| Cursor e outros hosts de Agent Skills | `~/.agents/skills` ou `npx skills add` | formato compatível, sem benchmark |

O arquivo do subagente está no formato do Claude Code. Em outros hosts, a skill manda usar
qualquer subagente só de leitura ou uma sessão separada.

## Créditos e licença

Feito depois de uma leitura atenta de obra/superpowers, garrytan/gstack, addyosmani/agent-skills,
alibaba/open-code-review e google/elephant-goldfish-model. O que veio de onde:
[CREDITS.md](CREDITS.md). As ideias dos dois projetos Apache-2.0 estão listadas no
[NOTICE](NOTICE).

MIT. Veja [LICENSE](LICENSE).
