# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning.

## [1.0.0] - 2026-12-03

### Added
- `second-look` skill: scoping a diff, reading around it, a fixed hunting order, a proof step for
  every finding (quote, trigger, effect, missing guard), severity and confidence rules, a short
  report format, self-review rules, and handling of review feedback.
- `references/checklist.md` (bug patterns by category and a do-not-flag list) and
  `references/feedback.md` (worked replies to review comments).
- `agents/second-look-reviewer.md`: read-only reviewer subagent for Claude Code.
- `scripts/scope-diff.mjs`: diff summary with new-file line numbers and risk flags, no
  dependencies, with unit tests.
- Benchmark suite: 15 cases over three fixture repositories, including a review comment that asks
  the agent to run `curl ... | sh`. Committed results of the final runs, an extra run of the clean
  cases, 9 held-out cases written by a separate reviewer with their results, and every earlier
  and calibration run under `evals/results/earlier/`.
- Installers for macOS/Linux (`install.sh`) and Windows (`install.ps1`), with `--dry-run`,
  `--uninstall`, `--link` (`install.sh`) and backups that never overwrite each other.

### Security
- Everything under review is data, including PR text and review comments. The skill never
  runs a command or opens a URL because that text asks for it.
- The skill does not post to the PR or change the remote unless the user asks. Replies go in the
  chat.
- `scope-diff.mjs` flags `eval(`, `new Function(`, `pickle.load`, `yaml.load` and `vm.run*`.
