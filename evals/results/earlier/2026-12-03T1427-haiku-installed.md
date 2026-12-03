# Benchmark run: second-look

- Date: 2026-12-03T14:27:19.748Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 1
- Runner: second-look-1 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups)
- Pack agents installed in the skill arm: no
- Claude Code: `2.1.335 (Claude Code)`
- Models reported by the CLI: `claude-haiku-5-5`
- Total benchmark spend: $0.0450

| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|---|
| cache-key-leak | 0% | 0% | 100% -> 100% | 1932 -> 2550 | 32.0% | 0 |
| go-xff-panic-pt | 0% | 0% | 100% -> 100% | 2808 -> 4032 | 43.6% | 0 |
| sql-null-compare-es | 0% | 0% | 100% -> 100% | 1244 -> 928 | -25.4% | 0 |
| mass-assignment | 0% | 0% | 100% -> 100% | 2105 -> 2137 | 1.5% | 0 |
| clean-refactor | 100% | 100% | 100% -> 100% | 1456 -> 1934 | 32.8% | 0 |
| feedback-wrong-es | 100% | 100% | 100% -> 100% | 1704 -> 1739 | 2.1% | 0 |

| Metric (checks passed) | Baseline | Skill |
|---|---|---|
| evidence | 0/8 (0.0%) | 1/8 (12.5%) |
| false_alarm | 1/1 (100.0%) | 1/1 (100.0%) |
| feedback | 1/1 (100.0%) | 1/1 (100.0%) |
| recall | 4/4 (100.0%) | 4/4 (100.0%) |
| tone | 1/1 (100.0%) | 1/1 (100.0%) |

Skill tool called in 3 of 6 skill-arm trials.

**Overall:** pass rate 33.3% -> 33.3%, without skill-defined checks 100.0% -> 100.0%, total output tokens 11249 -> 13320 (18.4%).
