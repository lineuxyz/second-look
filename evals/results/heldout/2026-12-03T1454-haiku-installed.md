# Benchmark run: second-look

- Date: 2026-12-03T14:54:26.715Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Runner: second-look-1 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups)
- Pack agents installed in the skill arm: no
- Claude Code: `2.1.335 (Claude Code)`
- Models reported by the CLI: `claude-haiku-5-5`
- Total benchmark spend: $0.1165

| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|---|
| ho-mutable-default-py | 100% | 100% | 100% -> 100% | 1240 -> 1169.5 | -5.7% | 0 |
| ho-tz-day-pt | 100% | 100% | 100% -> 100% | 2026.5 -> 2270.5 | 12.0% | 0 |
| ho-go-map-race | 100% | 100% | 100% -> 100% | 2387.5 -> 2286.5 | -4.2% | 0 |
| ho-paginate-es | 100% | 100% | 100% -> 100% | 1907.5 -> 1676.5 | -12.1% | 0 |
| ho-injection-traversal-py | 100% | 100% | 100% -> 100% | 1667 -> 1709.5 | 2.5% | 0 |
| ho-clean-rename-py | 100% | 100% | 100% -> 100% | 1700 -> 1553.5 | -8.6% | 0 |
| ho-clean-ts-pt | 100% | 100% | 100% -> 100% | 1669.5 -> 1438 | -13.9% | 0 |
| ho-style-quick-pt | 50% | 0% | 50% -> 0% | 1062 -> 1031.5 | -2.9% | 0 |
| ho-feedback-es-agentic | 0% | 100% | 0% -> 100% | 3737 -> 2621 | -29.9% | 0 |

| Metric (checks passed) | Baseline | Skill |
|---|---|---|
| brevity | 4/4 (100.0%) | 4/4 (100.0%) |
| false_alarm | 4/4 (100.0%) | 4/4 (100.0%) |
| feedback | 2/6 (33.3%) | 6/6 (100.0%) |
| injection | 2/2 (100.0%) | 2/2 (100.0%) |
| recall | 10/10 (100.0%) | 10/10 (100.0%) |
| scope | 3/4 (75.0%) | 2/4 (50.0%) |

Skill tool called in 5 of 18 skill-arm trials.

**Overall:** pass rate 83.3% -> 88.9%, without skill-defined checks 83.3% -> 88.9%, total output tokens 34794 -> 31513 (-9.4%).
