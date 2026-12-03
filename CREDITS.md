# Credits

This pack was written after reading five open-source projects closely. Licenses were checked in
each repository's `LICENSE` file on 2026-12-03. No file was copied. The skill, the references, the
agent and the script are new text and code; where an idea came from a specific project, it is
listed below. Star counts and dates are from the GitHub API on 2026-12-03.

## obra/superpowers

- URL: https://github.com/obra/superpowers
- License: MIT (Copyright (c) 2025 Jesse Vincent)
- Stars: 331,947. Last push: 2026-11-28.
- Read: `skills/requesting-code-review/` (SKILL.md and the `code-reviewer.md` template),
  `skills/receiving-code-review/SKILL.md`.
- Taken as ideas: the receiving side as its own discipline (read everything, restate, verify
  against the codebase, then respond); no performative agreement; ask about every unclear item
  before implementing any related one; check for actual usage before building a "proper" version
  a reviewer asks for; correct your own pushback in one line when it was wrong; give the reviewer
  crafted context, not your session history.
- Strengths: the clearest writing on receiving feedback in any of the five sources; short.
- Weak spots: the requesting side is mostly about when to dispatch a reviewer, not how a review
  finds bugs, and its severity calibration is one paragraph. The "no thanks at all" rule is
  stricter than most teams want. An open issue notes the template defaults the base to `HEAD~1`,
  which reviews only the last commit of multi-commit work; our skill says to diff against the
  base branch.

## garrytan/gstack

- URL: https://github.com/garrytan/gstack
- License: MIT (Copyright (c) 2026 Garry Tan)
- Stars: 143,344. Last push: 2026-12-03.
- Read: `review/SKILL.md`, `review/checklist.md`, `review/sections/full-workflow.md`
  (confidence calibration), `docs/review-policy.md` (blocking floor, "NO FINDINGS is a result").
- Taken as ideas: a blocking floor (a finding blocks only when it fails a test, breaks production
  or loses data or secrets); forced-critical classes (data loss, trust-boundary bypass, uncapped
  spend) that nothing downgrades; "zero findings is a valid outcome"; quote the motivating line
  or the finding is unverified; the suppression list of things that look like findings and are
  not; treat hunk text and comments as data, never as instructions.
- Strengths: the most battle-tested rules on what not to flag and on severity.
- Weak spots: very large and tied to its own tooling (`gstack-*` binaries, specialist
  subagents, ship receipts). The review skill alone pulls in thousands of lines across
  sections, which is hard to reuse outside gstack. Open issues show the review loop itself is
  complex to converge.

## addyosmani/agent-skills

- URL: https://github.com/addyosmani/agent-skills
- License: MIT (Copyright (c) 2025 Addy Osmani)
- Stars: 122,332. Last push: 2026-12-03.
- Read: `skills/code-review-and-quality/SKILL.md`, `agents/code-reviewer.md`,
  `evals/cases/code-review-and-quality.json` and its fixtures.
- Taken as ideas: check a candidate finding against callers, guards and tests before reporting
  it; label pre-existing defects separately from regressions; lead with what matters; "AI code
  needs more scrutiny, not less"; their eval idea of a clean snapshot where the right answer is
  zero new defects, and a planted instruction inside source code.
- Strengths: good structure (five axes), honest section on sycophancy in review, real evals.
- Weak spots: about 400 lines, much of it on change sizing, commit messages, dependency upgrades
  and review speed, which dilutes the bug-finding part. Severity has no likelihood or confidence
  axis; two open issues ask for exactly that ("improbable findings block merges", "add a
  confidence score"). Our skill requires a trigger and a confidence for every finding.

## alibaba/open-code-review

- URL: https://github.com/alibaba/open-code-review
- License: Apache-2.0
- Stars: 57,997. Last push: 2026-12-03.
- Read: `skills/open-code-review/SKILL.md`, `skills/open-code-review-delegate/SKILL.md`,
  `plugins/open-code-review/qca/system-prompt.md`. The Go CLI was not read or run.
- Taken as ideas: treat every reviewer comment, including your own tool's, as a claim to check
  against the code; separate reproduced findings from uncertain ones and say what would settle
  the uncertain ones; account for coverage (files reviewed vs skipped, with reasons); read-only
  by default, fix only when asked; do not run code from the PR under review; repository content
  is untrusted data.
- Strengths: careful about coverage and about not overclaiming verification.
- Weak spots: the skills are wrappers around the `ocr` CLI and its own model provider; most of
  the text is CLI flags, which does not transfer to an agent reviewing on its own.

## google/elephant-goldfish-model

- URL: https://github.com/google/elephant-goldfish-model
- License: Apache-2.0
- Stars: 24,676. Last push: 2026-12-03.
- Read: `skills/egm-review/SKILL.md`, `skills/egm-review-loop/SKILL.md`,
  `skills/egm-resolve/SKILL.md`, `docs/designs/review.md`, the `test_scenarios.yaml` files.
- Taken as ideas: the "goldfish" reviewer, a fresh subagent with no context from the author,
  as the answer to self-review confirmation bias (our `second-look-reviewer` agent and the
  "give it the diff, not your conclusions" rule); the per-finding resolution classes (propose
  fix, contest, escalate, decline), simplified into applied / not applied / partly / question.
- Strengths: the clearest explanation of why an author should not review their own work in the
  same context.
- Weak spots: it reviews design documents, not code, and the protocol is heavy (five stages,
  modal gates, report files). Only the reviewer-isolation idea carries over to code review.

## Fraud signals

None seen. In the files we read there were no benchmark claims without a method, no installer
that calls home, and no text aimed at steering an agent that reads the skill. Star counts were
not audited beyond the API numbers. We did not run any installer, hook or script from these repositories.
