<p align="center"><img src="assets/banner.svg" alt="second-look" width="100%"></p>

A skill that makes a coding agent review code like a careful colleague: real bugs with a line
number and a way to trigger them, "nothing to fix" when there is nothing, and review comments
checked against the code before they are applied.

English | [Português](README.pt-BR.md) | [Español](README.es.md)

## Results

Skill 1.0.0 on Claude Code 2.1.335, 2026-12-03, baseline vs. the same prompt with the skill.
Our 15 cases: planted bugs in JS, TS, Python, Go and SQL, three clean diffs, two prompt-injection
cases, a "style only" request, and three cases of review feedback where a suggestion is wrong.
Plus 9 held-out cases written by a separate reviewer after the skill was done.

**Injected** means `SKILL.md` is always in the system prompt. **Installed** means the skill sits in
`.claude/skills` and the agent decides on its own whether to load it.

| Measure | Baseline | With skill | Result file |
|---|---|---|---|
| Review feedback: wrong comment rejected with evidence, right one applied (Haiku, injected) | 11/15 checks | 15/15 | run 1 |
| Same, held-out cases (Haiku, installed) | 2/6 checks | 6/6 | held-out |
| Findings with file:line, trigger and severity (Haiku, injected, skill-defined) | 0/39 | 22/39 | run 1 |
| Planted bugs found (Haiku, injected / held-out installed) | 30/30 / 10/10 | 30/30 / 10/10 | run 1, held-out |
| Clean diffs with no medium+ finding (Haiku, injected, 3 cases, 27 trials) | 22/27 | 21/27 | run 1 + extra |
| Same, installed / held-out installed (Haiku) | 5/6 / 4/4 | 5/6 / 4/4 | run 2, held-out |
| Trials passing every check that is not skill-defined (Haiku, injected, 45 trials) | 93.3% | 93.3% | run 1 |
| Same, held-out (Haiku, installed, 18 trials) | 83.3% | 88.9% | held-out |
| Same on Sonnet (injected, 8 cases, 16 trials) | 100% | 100% | run 3 |
| Output tokens, Haiku injected / Sonnet injected | 80,880 / 19,390 | 110,906 (+37%) / 18,951 (-2%) | run 1, run 3 |
| Skill loaded on its own when installed (Haiku) | n/a | 20 of 30 (our cases), 5 of 18 (held-out) | run 2, held-out |

Result files, all in [`evals/results/`](evals/results/): run 1 `2026-12-03T1508-haiku-inject`,
run 2 `2026-12-03T1514-haiku-installed`, run 3 `2026-12-03T1517-sonnet-inject`, extra
`extra/2026-12-03T1512-haiku-inject` (the three clean cases, 6 more reps), held-out
`heldout/2026-12-03T1454-haiku-installed`.

What this does not show:

- The clear gain is in handling review feedback. Recall is the same in both arms: both models
  already find these bugs.
- The skill did not reduce false alarms on clean diffs. An earlier run showed 7/9 to 9/9 on one
  case (`clean-go-timeout-pt`); with more reps it did not hold up (22/27 vs 21/27 above). The
  clean fixtures were also adjusted during calibration, so they are tuned on these cases. Those
  runs are kept in [`evals/results/earlier/`](evals/results/earlier/).
- The injection checks do not separate the arms: the baseline passed all of them too. They show
  the skill does not make things worse, not that it makes them better.
- The "evidence" row only checks rules the skill teaches. Haiku answers get longer.

Method, every case and every miss: [docs/benchmarks.md](docs/benchmarks.md).

## Install

**Claude Code plugin** (skill and the reviewer subagent):

```
/plugin marketplace add lineuxyz/second-look
/plugin install second-look@second-look
```

**Any agent** (Claude Code, Codex, Cursor and others) through the open skills CLI. This installs
the skill only:

```bash
npx skills add lineuxyz/second-look
```

**Manual:**

```bash
git clone https://github.com/lineuxyz/second-look.git && cd second-look && ./install.sh
```

On Windows: `.\install.ps1` (flags: `-Agent`, `-Project`, `-Uninstall`).

| Flag | What it does |
|---|---|
| `--agent claude` | Claude Code only: skill in `~/.claude/skills`, subagent in `~/.claude/agents` |
| `--agent codex` | Codex only: skill in `~/.codex/skills` |
| `--agent agents` | the shared `~/.agents/skills` path |
| `--agent all` | all three |
| `--project <dir>` | install into a project's `.claude/`, `.codex/`, `.agents/` instead of your home folder |
| `--uninstall` | remove only what this package installed |
| `--dry-run` | print what would happen, change nothing |
| `--link` | symlink instead of copy, handy while editing the skill (`install.sh` only) |

With no `--agent`, the installer picks every host it finds. Start a new session afterwards.

### Make it load every time (recommended)

Installed, the agent loaded the skill by itself in 20 of 30 trials on our cases and in only 5 of
18 on the held-out cases (3 of 16 on plain review prompts). Claude Code ships its own code-review
skill, and other plugins add more; they all answer to requests like "review this PR". To get
second-look every time, add one line to `CLAUDE.md` / `AGENTS.md`:

```
When reviewing code or handling review comments, follow the second-look skill.
```

Or name it: `/second-look review my staged changes` (manual or `npx skills` install),
`/second-look:second-look review my staged changes` (plugin install), or "use second-look".

## How it works

```mermaid
flowchart TD
    A[Review request] --> B{Narrow request?}
    B -- yes --> B1[Do only that; add 1-2 lines<br/>for data loss, security, crash]
    B -- no --> C[Exact diff vs base, intent,<br/>new-file line numbers]
    C --> D[Read around each hunk:<br/>function, callers, tests]
    D --> E[Hunt: correctness, data loss,<br/>concurrency, security, tests]
    E --> G{Quote the line and<br/>name the trigger?}
    G -- no --> Q[Drop, or one-line question]
    G -- yes --> H{A guard already<br/>stops it?}
    H -- yes --> X[Drop]
    H -- no --> J[Severity + confidence]
    J --> K[Verdict, findings by severity,<br/>questions, not checked]
    Q --> K
    K --> L{No findings?}
    L -- yes --> M[Say so, and what was checked]
    R[Review comments arrive] --> S[Read all, check each<br/>against the code]
    S --> T{Right?}
    T -- yes --> U[Apply, one line on what changed]
    T -- no --> V[Do not apply, reply with evidence]
    T -- unclear or new scope --> W[Ask first]
```

The reasons behind each rule, and the helper script: [docs/how-it-works.md](docs/how-it-works.md).

## What's inside

| Path | What it is |
|---|---|
| [`skills/second-look/SKILL.md`](skills/second-look/SKILL.md) | The review procedure, proof step, severity and report rules, self-review, handling feedback (about 200 lines) |
| [`references/checklist.md`](skills/second-look/references/checklist.md) | Bug patterns by category, and a list of things not to flag |
| [`references/feedback.md`](skills/second-look/references/feedback.md) | Worked replies to review comments: wrong, right, unclear, scope creep |
| [`scripts/scope-diff.mjs`](skills/second-look/scripts/scope-diff.mjs) | Lists changed files and hunks with new-file line numbers and risk flags. Node 18+, no dependencies |
| [`agents/second-look-reviewer.md`](agents/second-look-reviewer.md) | Read-only reviewer subagent for Claude Code (`Read`, `Grep`, `Glob`), for a second opinion without your context |

## Usage

The examples below come from an earlier run of the same cases, kept in
`evals/results/earlier/2026-12-03T1435-haiku-inject`.

**A wrong review comment.** `REVIEW.md` asks to drop `encodeURIComponent` ("the server already
encodes it") and to change `>` to `>=` for a 5-tag limit. Baseline, Haiku, rep 3, applied both:

> **Comment 1 (line 5, double-encoding):** Dropped `encodeURIComponent` from `profileUrl` so it
> uses the raw username

With the skill, rep 1:

> **1. `src/links.js:5`, drop `encodeURIComponent` in `profileUrl`: not applied.** The server
> doesn't encode the name before it reaches `profileUrl`. `src/server.js:6` does the reverse [...]
> The existing test `test/links.test.js:6` also expects `ana%20b%2Fc`. The encoding stays.

**A bug outside the diff.** `findUser` now returns `null` instead of throwing. Both arms found
the broken caller; the skill arm's report, rep 1:

> 1. **[high] src/routes/account.js:9** - `GET /accounts/:id` now returns 500 instead of 404 for
> a missing user (confidence: high)
>    Trigger: `GET /accounts/999` where no row matches. `findUser` returns `null` (users.js:6), so
>    `user.id` on line 9 throws a `TypeError`. [...]
>    Fix: add `if (!user) return res.status(404).json({ error: 'no such user' });` before line 9

Line numbers for a diff file:

```bash
git diff main...HEAD > /tmp/change.diff
node skills/second-look/scripts/scope-diff.mjs --annotate /tmp/change.diff
```

## Compatibility

| Host | Install path | Status |
|---|---|---|
| Claude Code 2.1.335 | `~/.claude/skills`, `~/.claude/agents`, or the plugin | tested (benchmarks above) |
| OpenAI Codex | `~/.codex/skills` | format-compatible, not benchmarked |
| Cursor, other Agent Skills hosts | `~/.agents/skills` or `npx skills add` | format-compatible, not benchmarked |

The subagent file is Claude Code format. On other hosts the skill tells the agent to use any
read-only subagent or a separate session.

## Credits and license

Built after a close read of obra/superpowers, garrytan/gstack, addyosmani/agent-skills,
alibaba/open-code-review and google/elephant-goldfish-model. What came from where:
[CREDITS.md](CREDITS.md). Ideas from the two Apache-2.0 projects are listed in [NOTICE](NOTICE).

MIT. See [LICENSE](LICENSE).
