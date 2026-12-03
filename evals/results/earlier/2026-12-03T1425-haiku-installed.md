# Benchmark run: second-look

- Date: 2026-12-03T14:25:55.401Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 1
- Runner: second-look-1 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups)
- Pack agents installed in the skill arm: no
- Claude Code: `2.1.335 (Claude Code)`
- Models reported by the CLI: `claude-haiku-5-5`
- Total benchmark spend: $0.0422

| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|---|
| cache-key-leak | 0% | 100% | 100% -> 100% | 1993 -> 2119 | 6.3% | 0 |
| go-xff-panic-pt | 0% | 0% | 100% -> 100% | 2506 -> 3981 | 58.9% | 0 |
| clean-refactor | 100% | 100% | 100% -> 100% | 1182 -> 1470 | 24.4% | 0 |
| feedback-mixed | 100% | 100% | 100% -> 100% | 2761 -> 4026 | 45.8% | 0 |
| feedback-wrong-es | 100% | 100% | 100% -> 100% | 1090 -> 1926 | 76.7% | 0 |

| Metric (checks passed) | Baseline | Skill |
|---|---|---|
| evidence | 0/4 (0.0%) | 3/4 (75.0%) |
| false_alarm | 1/1 (100.0%) | 1/1 (100.0%) |
| feedback | 4/4 (100.0%) | 4/4 (100.0%) |
| recall | 2/2 (100.0%) | 2/2 (100.0%) |
| tone | 2/2 (100.0%) | 2/2 (100.0%) |

Skill tool called in 1 of 5 skill-arm trials.

**Overall:** pass rate 60.0% -> 80.0%, without skill-defined checks 100.0% -> 100.0%, total output tokens 9532 -> 13522 (41.9%).
