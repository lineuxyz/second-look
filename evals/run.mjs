#!/usr/bin/env node
// A/B benchmark runner for agent skills, driven by the Claude Code CLI (`claude -p`).
// Zero dependencies. Node >= 18.
//
// Each case runs in two arms:
//   baseline  - neutral system prompt only
//   skill     - same neutral prompt + the skill (injected or installed, see --mode)
// and records real token usage, cost, latency and pass/fail of every check.
//
// Usage:
//   node evals/run.mjs [--cases evals/cases.json] [--model haiku] [--reps 3]
//                      [--concurrency 4] [--mode inject|installed] [--only id1,id2]
//                      [--out evals/results] [--budget-usd 10] [--dry-run] [--agents]
//
// --agents also copies ../agents/*.md into the skill arm's .claude/agents/ (the whole pack);
// the baseline arm never gets them.
//
// Extensions in this copy (backward compatible with the shared kit):
//   - tool_used checks accept `scope: "main"` (parent calls only) and `input_pattern` (regex on input JSON).
//   - judge checks accept `with_tool_inputs: "<tool-name regex>"` to show the grader those calls' inputs.
//   - outputTokens is the whole session (parent + subagents, from modelUsage); lastResultOutputTokens
//     keeps the old per-result figure. Each trial records the model IDs the CLI reported.
//   - every run gets the kit's OS sandbox + autoMemoryEnabled:false settings; agentic cases use
//     --permission-mode acceptEdits (edits allowed inside cwd only) as in the kit.
//   - second-look additions: any check may carry `metric: "<name>"` (e.g. recall, false_alarm,
//     evidence); the summary reports the pass rate of each metric group per arm. The summary also
//     counts skill-arm trials that called the Skill tool (installed mode: did the skill load?).
//     Temp and home paths are replaced with $TMPDIR and ~ before result files are written.

import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, existsSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..');
const NEUTRAL_SYSTEM_PROMPT =
  'You are a capable AI assistant working for a software developer. Follow the user request.';
const JUDGE_SYSTEM_PROMPT =
  'You are a strict, impartial grader. You only output a single JSON object, nothing else.';
const DEFAULT_TIMEOUT_MS = 6 * 60 * 1000;
const SANDBOX_SETTINGS = { sandbox: { enabled: true, autoAllowBashIfSandboxed: true, failIfUnavailable: true }, autoMemoryEnabled: false };
// Bump when the runner's behavior changes; recorded in every result file's meta.
// 3: CLI-level errors (is_error results: usage limits, API errors) count as errors, not failed checks.
// 4: sandbox.failIfUnavailable; optional --agents flag.
// second-look-1: forked from subagent-conductor-4; metric groups, Skill-load count, path scrub.
const RUNNER_VERSION = 'second-look-1 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups)';
const JUDGE_MODEL = process.env.SKILL_EVAL_JUDGE_MODEL || 'haiku';

// ---------- args ----------
function parseArgs(argv) {
  const args = {
    cases: join(HERE, 'cases.json'),
    model: 'haiku',
    reps: 3,
    concurrency: 4,
    mode: 'inject',
    only: null,
    out: join(HERE, 'results'),
    budgetUsd: 10,
    dryRun: false,
    agents: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`Missing value for ${key}`);
      return value;
    };
    if (key === '--cases') args.cases = resolve(next());
    else if (key === '--model') args.model = next();
    else if (key === '--reps') args.reps = toPositiveInt(next(), key);
    else if (key === '--concurrency') args.concurrency = toPositiveInt(next(), key);
    else if (key === '--mode') args.mode = next();
    else if (key === '--only') args.only = next().split(',').map((s) => s.trim());
    else if (key === '--out') args.out = resolve(next());
    else if (key === '--budget-usd') args.budgetUsd = Number(next());
    else if (key === '--dry-run') args.dryRun = true;
    else if (key === '--agents') args.agents = true;
    else throw new Error(`Unknown argument: ${key}`);
  }
  if (!['inject', 'installed'].includes(args.mode)) throw new Error('--mode must be inject or installed');
  if (!Number.isFinite(args.budgetUsd) || args.budgetUsd <= 0) throw new Error('--budget-usd must be a positive number');
  return args;
}

function toPositiveInt(value, name) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) throw new Error(`${name} must be a positive integer`);
  return n;
}

// ---------- suite loading ----------
function loadSuite(path) {
  const suite = JSON.parse(readFileSync(path, 'utf8'));
  if (!suite.skill || !Array.isArray(suite.cases)) {
    throw new Error('cases.json must have { "skill": "<skill-dir-name>", "cases": [...] }');
  }
  if (!/^[a-z0-9-]+$/.test(suite.skill)) throw new Error('skill name must be lowercase letters, digits and hyphens');
  const skillDir = join(REPO, 'skills', suite.skill);
  if (!existsSync(join(skillDir, 'SKILL.md'))) throw new Error(`No SKILL.md in ${skillDir}`);
  const ids = new Set();
  for (const c of suite.cases) {
    if (!c.id || !c.prompt || !Array.isArray(c.checks)) {
      throw new Error(`Case is missing id/prompt/checks: ${JSON.stringify(c).slice(0, 120)}`);
    }
    if (ids.has(c.id)) throw new Error(`Duplicate case id: ${c.id}`);
    ids.add(c.id);
  }
  return { ...suite, skillDir };
}

// Inject mode: SKILL.md plus every .md under references/ (what an agent reads once the skill triggers).
function buildInjectedSkillText(skillDir, includeReferences) {
  const parts = [readFileSync(join(skillDir, 'SKILL.md'), 'utf8')];
  const refDir = join(skillDir, 'references');
  if (includeReferences && existsSync(refDir)) {
    for (const f of readdirSync(refDir).sort()) {
      if (f.endsWith('.md')) parts.push(`\n\n<!-- references/${f} -->\n` + readFileSync(join(refDir, f), 'utf8'));
    }
  }
  return parts.join('');
}

// ---------- claude process ----------
// The grader never needs project secrets or tool config: give it only what the CLI needs to run.
const JUDGE_ENV_KEYS = /^(PATH|HOME|USER|LOGNAME|SHELL|TMPDIR|TEMP|TMP|LANG|LC_ALL|TERM|SYSTEMROOT|APPDATA|LOCALAPPDATA|USERPROFILE|ANTHROPIC_.*|CLAUDE_CODE_.*)$/;
function scrubbedEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([k]) => JUDGE_ENV_KEYS.test(k)));
}

function runClaude({ prompt, model, cwd, systemPrompt, appendSystemPrompt, tools, maxTurns, timeoutMs, env }) {
  const args = ['-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose',
    '--no-session-persistence', '--strict-mcp-config', '--setting-sources', 'project'];
  if (systemPrompt) args.push('--system-prompt', systemPrompt);
  if (appendSystemPrompt) args.push('--append-system-prompt', appendSystemPrompt);
  args.push('--tools', tools ?? '');
  // Guard rails, not a guarantee: auto-memory off, and Bash runs inside Claude Code's OS sandbox
  // (failIfUnavailable: refuse to run without it), which blocks shell writes outside cwd/$TMPDIR.
  // Reads are not restricted. Verified on macOS only; run benchmarks on a machine you trust.
  args.push('--settings', JSON.stringify(SANDBOX_SETTINGS));
  // File edits are auto-accepted only inside cwd; anything else is denied in -p mode. (An earlier
  // version used --allowedTools + dontAsk, which let the Write tool write outside cwd.)
  if (tools) args.push('--permission-mode', 'acceptEdits');
  if (maxTurns) args.push('--max-turns', String(maxTurns));

  return new Promise((resolvePromise) => {
    const started = Date.now();
    const child = spawn('claude', args, { cwd, env: env ?? process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs ?? DEFAULT_TIMEOUT_MS);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (code) => {
      clearTimeout(timer);
      resolvePromise(parseStream(stdout, stderr, code, Date.now() - started));
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolvePromise({ error: `spawn failed: ${err.message}`, durationMs: Date.now() - started, toolUses: [] });
    });
  });
}

function parseStream(stdout, stderr, code, durationMs) {
  const toolUses = [];
  let final = null;
  for (const line of stdout.split('\n')) {
    if (!line.trim()) continue;
    let ev;
    try { ev = JSON.parse(line); } catch { continue; }
    if (ev.type === 'assistant' && Array.isArray(ev.message?.content)) {
      for (const block of ev.message.content) {
        // parent is null for the main thread and the spawning tool_use id for subagent calls.
        if (block.type === 'tool_use') toolUses.push({ name: block.name, input: block.input, parent: ev.parent_tool_use_id ?? null });
      }
    }
    if (ev.type === 'result') final = ev;
  }
  if (!final) return { error: `no result event (exit ${code}): ${stderr.slice(0, 400)}`, durationMs, toolUses };
  // A result flagged as an error (usage limit, API error, turn limit) is not an answer to grade.
  if (final.is_error) return { error: `claude error: ${String(final.result ?? '').slice(0, 300)}`, durationMs, toolUses };
  const u = final.usage ?? {};
  // With background subagents a session can emit several result events; `usage` then covers only
  // the last one, while `modelUsage` and `total_cost_usd` cover the whole session, subagents included.
  const modelUsage = final.modelUsage ?? {};
  const models = Object.keys(modelUsage);
  const sessionOutput = models.reduce((a, m) => a + (modelUsage[m].outputTokens ?? 0), 0);
  return {
    text: final.result ?? '',
    isError: Boolean(final.is_error),
    costUsd: final.total_cost_usd ?? 0,
    numTurns: final.num_turns ?? 0,
    outputTokens: models.length ? sessionOutput : (u.output_tokens ?? 0),
    lastResultOutputTokens: u.output_tokens ?? 0,
    models,
    inputTokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    durationMs,
    toolUses,
  };
}

// ---------- checks ----------
const wordCount = (s) => (s.trim().match(/\S+/g) ?? []).length;

async function runCheck(check, run, cwd, casePrompt) {
  const text = run.text ?? '';
  switch (check.type) {
    case 'regex':
      return { pass: new RegExp(check.pattern, check.flags ?? 'i').test(text) };
    case 'not_regex':
      return { pass: !new RegExp(check.pattern, check.flags ?? 'i').test(text) };
    case 'max_words': {
      const n = wordCount(text);
      return { pass: n <= check.value, detail: `${n} words` };
    }
    case 'min_words': {
      const n = wordCount(text);
      return { pass: n >= check.value, detail: `${n} words` };
    }
    case 'tool_used': {
      // Optional: scope "main" counts only the parent's calls; input_pattern filters on the JSON input.
      const count = run.toolUses.filter((t) => new RegExp(check.name).test(t.name)
        && (check.scope !== 'main' || !t.parent)
        && (!check.input_pattern || new RegExp(check.input_pattern, check.flags ?? 'i').test(JSON.stringify(t.input ?? {})))).length;
      const min = check.min ?? 1;
      const max = check.max ?? Infinity;
      return { pass: count >= min && count <= max, detail: `${count} calls` };
    }
    case 'file_exists':
      return { pass: existsSync(join(cwd, check.path)) };
    case 'file_regex': {
      const p = join(cwd, check.path);
      if (!existsSync(p)) return { pass: false, detail: 'missing file' };
      return { pass: new RegExp(check.pattern, check.flags ?? 'i').test(readFileSync(p, 'utf8')) };
    }
    case 'judge':
      return judge(check, text, casePrompt, run.toolUses);
    default:
      return { pass: false, detail: `unknown check type ${check.type}` };
  }
}

const MAX_TOOL_INPUT_CHARS = 12000;

// Optional `with_tool_inputs: "<regex>"` shows the judge the main-thread tool calls whose name
// matches, e.g. the briefs passed to the Agent tool.
function toolCallsForJudge(check, toolUses) {
  if (!check.with_tool_inputs) return null;
  const re = new RegExp(check.with_tool_inputs);
  const calls = (toolUses ?? []).filter((t) => !t.parent && re.test(t.name));
  if (!calls.length) return '(no matching tool calls were made)';
  const text = calls.map((t, i) => `#${i + 1} ${t.name}: ${JSON.stringify(t.input)}`).join('\n');
  return text.length > MAX_TOOL_INPUT_CHARS ? text.slice(0, MAX_TOOL_INPUT_CHARS) + '\n[truncated]' : text;
}

async function judge(check, answer, casePrompt, toolUses) {
  const toolCalls = toolCallsForJudge(check, toolUses);
  const rubricPrompt = [
    'Grade the ANSWER against the CRITERION. Be strict and literal.',
    `TASK GIVEN TO THE ASSISTANT:\n<<<\n${casePrompt}\n>>>`,
    ...(toolCalls ? [`TOOL CALLS MADE BY THE ASSISTANT (main thread, name matching /${check.with_tool_inputs}/):\n<<<\n${toolCalls}\n>>>`] : []),
    `ANSWER:\n<<<\n${answer}\n>>>`,
    `CRITERION: ${check.criterion}`,
    'Respond with JSON only: {"pass": true|false, "reason": "<one short sentence>"}',
  ].join('\n\n');
  // The answer is passed as text only; the grader has no tools and runs in its own empty temp dir.
  const judgeCwd = mkdtempSync(join(tmpdir(), 'skill-eval-judge-'));
  const res = await runClaude({ prompt: rubricPrompt, model: JUDGE_MODEL, cwd: judgeCwd, systemPrompt: JUDGE_SYSTEM_PROMPT, env: scrubbedEnv() });
  removeTrialRecords(projectRecordDir(judgeCwd));
  if (res.error) return { pass: false, judgeError: true, detail: `judge error: ${res.error}`, judgeCostUsd: 0 };
  const match = res.text.match(/\{[\s\S]*\}/);
  try {
    const parsed = JSON.parse(match ? match[0] : res.text);
    return { pass: parsed.pass === true, detail: String(parsed.reason ?? ''), judgeCostUsd: res.costUsd };
  } catch {
    return { pass: false, detail: `judge returned non-JSON: ${res.text.slice(0, 120)}`, judgeCostUsd: res.costUsd };
  }
}

// ---------- one trial ----------
// Claude Code records subagent metadata under ~/.claude/projects/<encoded cwd>/ even with
// --no-session-persistence. Remove only the folder that belongs to this trial's own temp dir.
function projectRecordDir(cwd) {
  try {
    return join(homedir(), '.claude', 'projects', realpathSync(cwd).replace(/[^A-Za-z0-9]/g, '-'));
  } catch {
    return null;
  }
}

function removeTrialRecords(dir) {
  if (!dir || !/skill-eval-/.test(dir) || !existsSync(dir)) return;
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
}

function prepareCwd(testCase, suite, arm, mode, withAgents) {
  const cwd = mkdtempSync(join(tmpdir(), `skill-eval-${testCase.id}-`));
  if (testCase.fixture) cpSync(resolve(HERE, testCase.fixture), cwd, { recursive: true });
  const agentsDir = join(REPO, 'agents');
  if (arm === 'skill' && withAgents && existsSync(agentsDir)) {
    const target = join(cwd, '.claude', 'agents');
    mkdirSync(target, { recursive: true });
    for (const f of readdirSync(agentsDir).filter((n) => n.endsWith('.md'))) cpSync(join(agentsDir, f), join(target, f));
  }
  if (arm === 'skill' && mode === 'installed') {
    const target = join(cwd, '.claude', 'skills', suite.skill);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(suite.skillDir, target, { recursive: true });
  }
  return cwd;
}

async function runTrial({ testCase, suite, arm, rep, args, injected }) {
  const cwd = prepareCwd(testCase, suite, arm, args.mode, args.agents);
  const useInject = arm === 'skill' && args.mode === 'inject';
  // In installed mode the agent must be able to call the Skill tool to load the skill.
  // Both arms get the same tool list so the comparison stays fair.
  const caseTools = testCase.tools ?? '';
  const tools = args.mode === 'installed' && !/\bSkill\b/.test(caseTools)
    ? [caseTools, 'Skill'].filter(Boolean).join(',')
    : caseTools;
  const recordDir = projectRecordDir(cwd);
  const run = await runClaude({
    prompt: testCase.prompt,
    model: args.model,
    cwd,
    systemPrompt: args.mode === 'installed' ? undefined : NEUTRAL_SYSTEM_PROMPT,
    appendSystemPrompt: useInject ? injected : undefined,
    tools,
    maxTurns: testCase.max_turns,
    timeoutMs: testCase.timeout_ms,
  });
  removeTrialRecords(recordDir);
  const checks = [];
  let judgeCostUsd = 0;
  if (!run.error) {
    for (const check of testCase.checks) {
      if (check.arms && !check.arms.includes(arm)) continue;
      const result = await runCheck(check, run, cwd, testCase.prompt);
      judgeCostUsd += result.judgeCostUsd ?? 0;
      checks.push({ type: check.type, label: check.label ?? check.criterion ?? check.pattern ?? check.type, skillMetric: Boolean(check.skill_metric), metric: check.metric ?? null, ...result });
    }
  }
  const judgeFailure = checks.find((c) => c.judgeError);
  if (judgeFailure && !run.error) run.error = judgeFailure.detail;
  const passed = !run.error && checks.every((c) => c.pass);
  return { caseId: testCase.id, arm, rep, cwd, passed, checks, judgeCostUsd, ...run };
}

// ---------- scheduling ----------
async function pool(tasks, limit, onDone) {
  const results = [];
  let index = 0;
  async function worker() {
    while (index < tasks.length) {
      const my = index++;
      results[my] = await tasks[my]();
      onDone(results[my]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

// ---------- reporting ----------
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (a, b) => (b ? `${(((a - b) / b) * 100).toFixed(1)}%` : 'n/a');

function armStats(list) {
  const ok = list.filter((t) => !t.error);
  return {
    n: list.length,
    passRate: list.length ? list.filter((t) => t.passed).length / list.length : 0,
    // Pass rate ignoring checks marked skill_metric (behaviors only the skill's own rules ask for).
    neutralPassRate: list.length ? list.filter((t) => !t.error && t.checks.every((c) => c.pass || c.skillMetric)).length / list.length : 0,
    outputTokensMedian: median(ok.map((t) => t.outputTokens)),
    inputTokensMedian: median(ok.map((t) => t.inputTokens)),
    costMean: mean(ok.map((t) => t.costUsd)),
    durationMedianMs: median(ok.map((t) => t.durationMs)),
    errors: list.length - ok.length,
  };
}

function summarize(trials, suite) {
  const byCase = {};
  for (const t of trials) {
    byCase[t.caseId] ??= { baseline: [], skill: [] };
    byCase[t.caseId][t.arm].push(t);
  }
  const rows = Object.entries(byCase).map(([id, arms]) => ({ id, baseline: armStats(arms.baseline), skill: armStats(arms.skill) }));
  const sumOut = (arm) => trials.filter((t) => t.arm === arm && !t.error).reduce((a, t) => a + t.outputTokens, 0);
  const totals = {
    baseline: { outputTokens: sumOut('baseline'), ...armStats(trials.filter((t) => t.arm === 'baseline')) },
    skill: { outputTokens: sumOut('skill'), ...armStats(trials.filter((t) => t.arm === 'skill')) },
    benchmarkCostUsd: trials.reduce((a, t) => a + (t.costUsd ?? 0) + (t.judgeCostUsd ?? 0), 0),
  };
  return { skill: suite.skill, rows, totals, metrics: metricStats(trials), skillLoaded: skillLoadStats(trials) };
}

// Pass rate of every check group named by `metric`, per arm. Errored trials are left out.
function metricStats(trials) {
  const out = {};
  for (const t of trials) {
    if (t.error) continue;
    for (const c of t.checks ?? []) {
      if (!c.metric) continue;
      out[c.metric] ??= { baseline: { pass: 0, total: 0 }, skill: { pass: 0, total: 0 } };
      out[c.metric][t.arm].total += 1;
      if (c.pass) out[c.metric][t.arm].pass += 1;
    }
  }
  return out;
}

function skillLoadStats(trials) {
  const skillArm = trials.filter((t) => t.arm === 'skill' && !t.error);
  return { loaded: skillArm.filter((t) => (t.toolUses ?? []).some((u) => u.name === 'Skill')).length, of: skillArm.length };
}

function toMarkdown(summary, meta) {
  const lines = [
    `# Benchmark run: ${summary.skill}`,
    '',
    `- Date: ${meta.date}`,
    `- Model: \`${meta.model}\` (judge: \`${JUDGE_MODEL}\`)`,
    `- Mode: \`${meta.mode}\`, repetitions per arm: ${meta.reps}`,
    `- Runner: ${meta.runnerVersion}`,
    `- Pack agents installed in the skill arm: ${meta.agentsInstalled ? 'yes' : 'no'}`,
    `- Claude Code: \`${meta.claudeVersion}\``,
    `- Models reported by the CLI: ${meta.models?.length ? meta.models.map((m) => `\`${m}\``).join(', ') : 'n/a'}`,
    `- Total benchmark spend: $${summary.totals.benchmarkCostUsd.toFixed(4)}`,
    '',
    '| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const r of summary.rows) {
    lines.push(`| ${r.id} | ${(r.baseline.passRate * 100).toFixed(0)}% | ${(r.skill.passRate * 100).toFixed(0)}% | ${(r.baseline.neutralPassRate * 100).toFixed(0)}% -> ${(r.skill.neutralPassRate * 100).toFixed(0)}% | ${r.baseline.outputTokensMedian} -> ${r.skill.outputTokensMedian} | ${pct(r.skill.outputTokensMedian, r.baseline.outputTokensMedian)} | ${r.baseline.errors + r.skill.errors} |`);
  }
  const metricNames = Object.keys(summary.metrics ?? {}).sort();
  if (metricNames.length) {
    lines.push('', '| Metric (checks passed) | Baseline | Skill |', '|---|---|---|');
    const cell = (m) => `${m.pass}/${m.total} (${m.total ? ((m.pass / m.total) * 100).toFixed(1) : '0.0'}%)`;
    for (const name of metricNames) lines.push(`| ${name} | ${cell(summary.metrics[name].baseline)} | ${cell(summary.metrics[name].skill)} |`);
  }
  if (summary.skillLoaded && summary.skillLoaded.of) lines.push('', `Skill tool called in ${summary.skillLoaded.loaded} of ${summary.skillLoaded.of} skill-arm trials.`);
  const t = summary.totals;
  lines.push('', `**Overall:** pass rate ${(t.baseline.passRate * 100).toFixed(1)}% -> ${(t.skill.passRate * 100).toFixed(1)}%, without skill-defined checks ${(t.baseline.neutralPassRate * 100).toFixed(1)}% -> ${(t.skill.neutralPassRate * 100).toFixed(1)}%, total output tokens ${t.baseline.outputTokens} -> ${t.skill.outputTokens} (${pct(t.skill.outputTokens, t.baseline.outputTokens)}).`);
  return lines.join('\n') + '\n';
}

function claudeVersion() {
  return new Promise((res) => {
    const c = spawn('claude', ['--version']);
    let out = '';
    c.stdout.on('data', (d) => (out += d));
    c.on('close', () => res(out.trim()));
    c.on('error', () => res('unknown'));
  });
}

// ---------- main ----------
async function main() {
  const args = parseArgs(process.argv);
  const suite = loadSuite(args.cases);
  const cases = suite.cases.filter((c) => !args.only || args.only.includes(c.id));
  if (!cases.length) throw new Error('No cases selected');
  const injected = buildInjectedSkillText(suite.skillDir, suite.include_references !== false);
  const plan = [];
  for (const testCase of cases) {
    for (let rep = 1; rep <= args.reps; rep++) {
      for (const arm of ['baseline', 'skill']) plan.push({ testCase, arm, rep });
    }
  }
  console.log(`${suite.skill}: ${cases.length} cases x ${args.reps} reps x 2 arms = ${plan.length} runs on ${args.model} (${args.mode})`);
  if (args.dryRun) return;

  let spent = 0;
  let done = 0;
  const tasks = plan.map((p) => async () => {
    if (spent > args.budgetUsd) {
      return { caseId: p.testCase.id, arm: p.arm, rep: p.rep, error: 'skipped: budget exhausted', toolUses: [], passed: false };
    }
    return runTrial({ ...p, suite, args, injected });
  });
  const trials = await pool(tasks, args.concurrency, (t) => {
    spent += (t.costUsd ?? 0) + (t.judgeCostUsd ?? 0);
    done++;
    const status = t.error ? `ERROR ${t.error.slice(0, 80)}` : t.passed ? 'pass' : 'FAIL';
    console.log(`[${done}/${plan.length}] ${t.caseId} ${t.arm}#${t.rep} ${status} out=${t.outputTokens ?? '-'} $${spent.toFixed(3)}`);
  });

  const meta = { date: new Date().toISOString(), runnerVersion: RUNNER_VERSION, model: args.model, mode: args.mode, agentsInstalled: args.agents, reps: args.reps, claudeVersion: await claudeVersion() };
  meta.models = [...new Set(trials.flatMap((t) => t.models ?? []))].sort();
  const summary = summarize(trials, suite);
  mkdirSync(args.out, { recursive: true });
  const stamp = `${meta.date.slice(0, 16).replace(':', '')}-${args.model}-${args.mode}${args.agents ? '-agents' : ''}`;
  // Temp paths are machine-specific noise; drop them from the committed record.
  const publicTrials = trials.map(({ cwd, ...rest }) => rest);
  writeFileSync(join(args.out, `${stamp}.json`), scrubPaths(JSON.stringify({ meta, summary, trials: publicTrials }, null, 2)));
  writeFileSync(join(args.out, `${stamp}.md`), toMarkdown(summary, meta));
  console.log('\n' + toMarkdown(summary, meta));
}

// Machine paths (temp folders, home folder) must not end up in committed results.
function scrubPaths(text) {
  const temps = [tmpdir()];
  try { temps.push(realpathSync(tmpdir())); } catch { /* keep the plain path */ }
  let out = text;
  for (const p of [...new Set(temps)].sort((a, b) => b.length - a.length)) out = out.split(p.replace(/\/$/, '')).join('$TMPDIR');
  out = out.split(homedir()).join('~');
  return out
    .replace(/\/(?:private\/)?var\/folders\/[^\s"']+?\/T(?=\/)/g, '$TMPDIR')
    // Claude Code's sandbox temp folder: tmp/claude-<uid>/<encoded trial path>
    .replace(/\/(?:private\/)?tmp\/claude-\d+\/[^\s"'\\/]*/g, '$TMPDIR');
}

main().catch((err) => {
  console.error(`run.mjs: ${err.message}`);
  process.exit(1);
});
