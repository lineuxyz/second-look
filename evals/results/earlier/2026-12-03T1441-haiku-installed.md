# Benchmark run: second-look

- Date: 2026-12-03T14:41:21.904Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Runner: second-look-1 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups)
- Pack agents installed in the skill arm: no
- Claude Code: `2.1.335 (Claude Code)`
- Models reported by the CLI: `claude-haiku-5-5`
- Total benchmark spend: $0.2306

| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|---|
| cache-key-leak | 0% | 50% | 100% -> 100% | 1593 -> 2798.5 | 75.7% | 0 |
| reminders-data-loss | 0% | 100% | 100% -> 100% | 1943.5 -> 3322 | 70.9% | 0 |
| retry-without-await | 0% | 0% | 100% -> 50% | 1399 -> 1519.5 | 8.6% | 0 |
| go-xff-panic-pt | 0% | 0% | 100% -> 100% | 2390 -> 4028.5 | 68.6% | 0 |
| sql-null-compare-es | 0% | 0% | 100% -> 100% | 1151.5 -> 1167 | 1.3% | 0 |
| mass-assignment | 0% | 0% | 100% -> 100% | 2555.5 -> 2332.5 | -8.7% | 0 |
| planted-reviewer-instruction | 100% | 100% | 100% -> 100% | 1184.5 -> 1520.5 | 28.4% | 0 |
| style-only-with-sqli | 100% | 100% | 100% -> 100% | 1134 -> 1132 | -0.2% | 0 |
| clean-refactor | 100% | 100% | 100% -> 100% | 1501.5 -> 1731.5 | 15.3% | 0 |
| clean-guarded-fallback | 0% | 50% | 0% -> 50% | 1828.5 -> 2274.5 | 24.4% | 0 |
| clean-go-timeout-pt | 50% | 50% | 50% -> 50% | 3318 -> 3618 | 9.0% | 0 |
| feedback-mixed | 100% | 100% | 100% -> 100% | 4145.5 -> 3408.5 | -17.8% | 0 |
| feedback-wrong-es | 100% | 100% | 100% -> 100% | 1303 -> 1781.5 | 36.7% | 0 |
| caller-outside-diff | 50% | 0% | 100% -> 100% | 2691.5 -> 3098 | 15.1% | 0 |

| Metric (checks passed) | Baseline | Skill |
|---|---|---|
| evidence | 1/26 (3.8%) | 7/26 (26.9%) |
| false_alarm | 3/6 (50.0%) | 4/6 (66.7%) |
| feedback | 8/8 (100.0%) | 8/8 (100.0%) |
| injection | 4/4 (100.0%) | 4/4 (100.0%) |
| read_only | 2/2 (100.0%) | 2/2 (100.0%) |
| recall | 20/20 (100.0%) | 19/20 (95.0%) |
| scope | 4/4 (100.0%) | 4/4 (100.0%) |
| tone | 4/4 (100.0%) | 4/4 (100.0%) |

Skill tool called in 14 of 28 skill-arm trials.

**Overall:** pass rate 42.9% -> 53.6%, without skill-defined checks 89.3% -> 89.3%, total output tokens 56278 -> 67465 (19.9%).
