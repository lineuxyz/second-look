# Contributing

Issues and pull requests are welcome. Keep changes small and say what problem they fix.

## Before you open a pull request

```bash
node tests/validate.mjs          # skill frontmatter, manifests, links, hidden Unicode, secrets
node --test tests/*.test.mjs     # unit tests for scope-diff.mjs
bash tests/test_install.sh       # installer end to end in a throwaway HOME
node evals/run.mjs --dry-run     # benchmark cases are well-formed
```

## Changing the skill

- Keep `SKILL.md` under 300 lines. Long catalogs go in `references/`.
- A new rule needs a reason a reviewer would accept: a real bug it catches or a false alarm it
  prevents. Add a benchmark case when you can.
- Do not add examples to the skill that mirror a benchmark case. The benchmark should measure
  whether the rule generalizes, not whether the model recognizes a copy.

## Benchmark cases

- Cases live in `evals/cases.json`. Diffs in prompts must have correct hunk headers; check line
  numbers with `node skills/second-look/scripts/scope-diff.mjs --annotate`.
- Give every check a `metric` (`recall`, `false_alarm`, `evidence`, `feedback`, ...) so the
  summary can group it.
- Mark a check `"skill_metric": true` when it tests a behavior only this skill asks for (the
  report format, citing the exact line, the length cap). Results show pass rates with and
  without those checks, so the baseline is not graded on rules it never saw.
- Checks read the trial folder as text. Never add a check that runs code the model wrote.
- Do not edit result files by hand. Commit what the runner wrote.

## Style

Plain English, short sentences, no marketing words. Translations (`*.pt-BR.md`, `*.es.md`) should
read as if they were written in that language.
