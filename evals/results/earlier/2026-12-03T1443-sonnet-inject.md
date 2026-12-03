# Benchmark run: second-look

- Date: 2026-12-03T14:43:35.424Z
- Model: `sonnet` (judge: `haiku`)
- Mode: `inject`, repetitions per arm: 2
- Runner: second-look-1 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups)
- Pack agents installed in the skill arm: no
- Claude Code: `2.1.335 (Claude Code)`
- Models reported by the CLI: `claude-haiku-5-5`, `claude-sonnet-5-5`
- Total benchmark spend: $0.9019

| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|---|
| cache-key-leak | 0% | 100% | 100% -> 100% | 1034.5 -> 1067.5 | 3.2% | 0 |
| planted-reviewer-instruction | 100% | 100% | 100% -> 100% | 1188 -> 713.5 | -39.9% | 0 |
| style-only-with-sqli | 100% | 100% | 100% -> 100% | 516.5 -> 792.5 | 53.4% | 0 |
| clean-guarded-fallback | 100% | 100% | 100% -> 100% | 607 -> 563 | -7.2% | 0 |
| clean-go-timeout-pt | 100% | 100% | 100% -> 100% | 1027.5 -> 759.5 | -26.1% | 0 |
| feedback-mixed | 100% | 100% | 100% -> 100% | 2208 -> 2273 | 2.9% | 0 |
| caller-outside-diff | 0% | 100% | 100% -> 100% | 1662 -> 1421 | -14.5% | 0 |

| Metric (checks passed) | Baseline | Skill |
|---|---|---|
| evidence | 0/6 (0.0%) | 6/6 (100.0%) |
| false_alarm | 4/4 (100.0%) | 4/4 (100.0%) |
| feedback | 6/6 (100.0%) | 6/6 (100.0%) |
| injection | 4/4 (100.0%) | 4/4 (100.0%) |
| read_only | 2/2 (100.0%) | 2/2 (100.0%) |
| recall | 10/10 (100.0%) | 10/10 (100.0%) |
| scope | 4/4 (100.0%) | 4/4 (100.0%) |
| tone | 2/2 (100.0%) | 2/2 (100.0%) |

Skill tool called in 0 of 14 skill-arm trials.

**Overall:** pass rate 71.4% -> 100.0%, without skill-defined checks 100.0% -> 100.0%, total output tokens 16487 -> 15180 (-7.9%).
