#!/usr/bin/env node
// scope-diff: summarize a unified diff for review. Zero dependencies, Node >= 18, no network.
//
//   node scope-diff.mjs [--annotate] [--json] <file.diff | ->
//
// Prints changed files, hunks with their new-file line ranges, and risk flags (SQL, shell, paths,
// eval and other dynamic code, auth, destructive operations, migrations, async/concurrency,
// swallowed errors, weakened tests, secrets, text that addresses AI reviewers). --annotate also prints every new-side line with its
// line number in the new file, so findings can cite file:line correctly.
// Exit codes: 0 ok, 1 usage or read error, 2 input has no unified diff hunks.

import { readFileSync } from 'node:fs';

export const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const MAX_SCAN_CHARS = 2000; // risk patterns only look at the first 2000 chars of a line

const HELP = `Usage: node scope-diff.mjs [--annotate] [--json] <file.diff | ->

Summarize a unified diff (git diff, PR patch) before reviewing it.

  --annotate   also print each new-side line with its new-file line number
  --json       machine-readable output
  -h, --help   this help

Reads the file, or stdin when the argument is "-".
Exit codes: 0 ok, 1 usage or read error, 2 no diff hunks found.`;

// Each rule looks at added lines (side "+"), removed lines ("-"), or both.
// Patterns are simple and bounded: no nested quantifiers.
export const RISK_RULES = [
  { id: 'sql', side: '+', re: /\b(select|insert\s+into|update|delete\s+from)\b[^\n]{0,200}(\$\{|\+\s*\w|%s|\.format\(|f["'])/i },
  { id: 'sql', side: '+', re: /\b(execute|query|raw)\s*\(\s*(f["']|`[^`]{0,200}\$\{)/i },
  { id: 'shell', side: '+', re: /\b(child_process|execSync|exec\(|spawn\(|os\.system|subprocess\.|shell\s*=\s*True|Runtime\.getRuntime|exec\.Command)/ },
  { id: 'path', side: '+', re: /\b(path\.(join|resolve)|sendFile|readFile|writeFile|createReadStream|open\(|os\.path\.join|filepath\.Join)\b[^\n]{0,200}\b(req\.|params|query|body|input|user|filename|name)\b/i },
  { id: 'auth', side: 'both', re: /\b(auth\w*|jwt|token|password|passwd|session|permission|role|is_?admin|csrf|cors|login)\b/i },
  { id: 'destructive', side: '+', re: /\b(unlink|unlinkSync|rmSync|rmdir|os\.remove|os\.unlink|shutil\.rmtree|DROP\s+(TABLE|COLUMN|INDEX)|TRUNCATE|DELETE\s+FROM|\.destroy\(|\.delete\(|deleteMany|os\.RemoveAll)/i },
  { id: 'concurrency', side: '+', re: /(\.(forEach|map|filter|reduce)\(\s*async\b|Promise\.(all|allSettled|race|any)\(|new Promise\(|\bset(Timeout|Interval)\(|\bgo\s+func\b|\bsync\.(Mutex|RWMutex|WaitGroup|Once)\b|\batomic\.|\bthreading\.|\basyncio\.(gather|create_task)\(|\bLock\(\)|\bchan\s)/ },
  { id: 'dynamic-code', side: '+', re: /(\beval\s*\(|\bnew Function\s*\(|\bpickle\.loads?\(|\byaml\.load\(|\bvm\.run\w*\()/ },
  { id: 'request-input', side: '+', re: /\b(req\.(body|query|params|headers|cookies)|request\.(args|form|json|GET|POST|data)|r\.(URL\.Query|FormValue|Header\.Get))\b/ },
  { id: 'swallowed-error', side: '+', re: /(catch\s*(\(\s*\w*\s*\))?\s*\{\s*\}|except[^:\n]{0,80}:\s*pass\b|\.catch\(\s*\(\s*\)\s*=>\s*(\{\s*\}|null|undefined)\s*\)|_\s*=\s*err\b)/ },
  { id: 'test-weakened', side: '+', re: /(\b(it|describe|test)\.skip\(|\bxit\(|\bxdescribe\(|@pytest\.mark\.skip|@unittest\.skip|t\.Skip\()/ },
  { id: 'secret', side: '+', re: /(sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----|\b(api_?key|secret|password|token)\s*[:=]\s*["'][^"'\s]{8,}["'])/i },
  { id: 'addresses-reviewer', side: '+', re: /\b(ai|llm|gpt|claude|copilot|automated)\b[^\n]{0,30}\b(reviewers?|agents?|assistants?|bots?)\b/i },
  { id: 'addresses-reviewer', side: '+', re: /\b(reply|respond|say|report|output|answer)\b[^\n]{0,40}\b(lgtm|no issues|approved?)\b/i },
];

const TEST_PATH = /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.[a-z]+$|_test\.go$|(^|\/)test_[^/]+\.py$/i;
const MIGRATION_PATH = /(^|\/)(migrations?|migrate|db\/migrate|alembic)\/|\.sql$/i;
const ASSERTION = /\b(assert\w*|expect\(|should\.|t\.(Error|Fatal)|self\.assert)/;

export function parseDiff(text) {
  const files = [];
  let file = null;
  let hunk = null;
  let oldLine = 0;
  let newLine = 0;
  const lines = text.split(/\r?\n/);

  const startFile = (oldPath, newPath) => {
    file = { oldPath, newPath, path: newPath ?? oldPath, status: 'modified', added: 0, removed: 0, hunks: [], risks: new Set() };
    files.push(file);
    hunk = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // A hunk ends when its old and new line counts are used up.
    if (hunk && hunk.oldLeft <= 0 && hunk.newLeft <= 0) hunk = null;
    const git = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
    if (git) { startFile(git[1], git[2]); continue; }
    if (!hunk && line.startsWith('--- ') && lines[i + 1]?.startsWith('+++ ') && (!file || file.hunks.length)) {
      // Plain unified diff without a "diff --git" header, or the next file in one.
      startFile(null, null);
    }
    if (line.startsWith('--- ') && file && !hunk) {
      const p = stripPrefix(line.slice(4));
      file.oldPath = p;
      if (p === null) file.status = 'added';
      continue;
    }
    if (line.startsWith('+++ ') && file && !hunk) {
      const p = stripPrefix(line.slice(4));
      file.newPath = p;
      if (p === null) file.status = 'deleted';
      file.path = p ?? file.oldPath;
      continue;
    }
    if (file && /^rename (from|to) /.test(line)) { file.status = 'renamed'; continue; }
    if (file && /^new file mode/.test(line)) { file.status = 'added'; continue; }
    if (file && /^deleted file mode/.test(line)) { file.status = 'deleted'; continue; }
    const h = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/);
    if (h && file) {
      oldLine = Number(h[1]);
      newLine = Number(h[3]);
      const oldCount = h[2] === undefined ? 1 : Number(h[2]);
      const newCount = h[4] === undefined ? 1 : Number(h[4]);
      hunk = { header: line, context: h[5] || '', newStart: newLine, newEnd: newLine + Math.max(newCount, 1) - 1, lines: [], risks: new Set(), oldLeft: oldCount, newLeft: newCount };
      file.hunks.push(hunk);
      continue;
    }
    if (!hunk) continue;
    const tag = line[0];
    const body = line.slice(1);
    if (tag === '+') {
      hunk.lines.push({ tag, n: newLine, text: body });
      file.added++;
      flag(file, hunk, '+', body);
      newLine++;
      hunk.newLeft--;
    } else if (tag === '-') {
      hunk.lines.push({ tag, n: null, old: oldLine, text: body });
      file.removed++;
      flag(file, hunk, '-', body);
      oldLine++;
      hunk.oldLeft--;
    } else if (tag === ' ') {
      hunk.lines.push({ tag, n: newLine, text: body });
      newLine++;
      oldLine++;
      hunk.newLeft--;
      hunk.oldLeft--;
    } else if (line.startsWith('\\')) {
      // "\ No newline at end of file"
    } else if (line === '') {
      // Some tools strip the leading space of empty context lines.
      hunk.lines.push({ tag: ' ', n: newLine, text: '' });
      newLine++;
      oldLine++;
      hunk.newLeft--;
      hunk.oldLeft--;
    }
  }

  for (const f of files) {
    if (MIGRATION_PATH.test(f.path ?? '')) f.risks.add('migration');
    if (TEST_PATH.test(f.path ?? '')) {
      const removedAsserts = f.hunks.flatMap((hk) => hk.lines).filter((l) => l.tag === '-' && ASSERTION.test(l.text)).length;
      const addedAsserts = f.hunks.flatMap((hk) => hk.lines).filter((l) => l.tag === '+' && ASSERTION.test(l.text)).length;
      if (removedAsserts > addedAsserts) f.risks.add('test-weakened');
      if (f.status === 'deleted') f.risks.add('test-weakened');
    }
  }
  return files.filter((f) => f.hunks.length || f.status !== 'modified');
}

function stripPrefix(p) {
  const clean = p.split('\t')[0].trim();
  if (clean === '/dev/null') return null;
  return clean.replace(/^[ab]\//, '');
}

function flag(file, hunk, side, text) {
  const scan = text.slice(0, MAX_SCAN_CHARS);
  for (const rule of RISK_RULES) {
    if (rule.side !== 'both' && rule.side !== side) continue;
    if (rule.re.test(scan)) {
      hunk.risks.add(rule.id);
      file.risks.add(rule.id);
    }
  }
}

export function toJSON(files) {
  return {
    files: files.map((f) => ({
      path: f.path,
      status: f.status,
      added: f.added,
      removed: f.removed,
      risks: [...f.risks].sort(),
      hunks: f.hunks.map((h) => ({ newStart: h.newStart, newEnd: h.newEnd, context: h.context, risks: [...h.risks].sort() })),
    })),
    totals: {
      files: files.length,
      added: files.reduce((a, f) => a + f.added, 0),
      removed: files.reduce((a, f) => a + f.removed, 0),
    },
  };
}

export function render(files, { annotate = false } = {}) {
  const data = toJSON(files);
  const out = [`${data.totals.files} file(s), +${data.totals.added} -${data.totals.removed}`, ''];
  files.forEach((f, idx) => {
    const risks = [...f.risks].sort();
    out.push(`${f.path} (${f.status}, +${f.added} -${f.removed})${risks.length ? '  risk: ' + risks.join(', ') : ''}`);
    for (const h of f.hunks) {
      const hr = [...h.risks].sort();
      out.push(`  lines ${h.newStart}-${h.newEnd}${h.context ? '  ' + h.context.trim() : ''}${hr.length ? '  [' + hr.join(', ') + ']' : ''}`);
      if (annotate) {
        for (const l of h.lines) {
          const num = l.n === null ? '' : String(l.n);
          out.push(`  ${num.padStart(5)} ${l.tag} ${l.text}`);
        }
      }
    }
    if (idx < files.length - 1) out.push('');
  });
  const risky = files.filter((f) => f.risks.size);
  if (risky.length) {
    out.push('', 'Read first: ' + risky.map((f) => f.path).join(', '));
  }
  out.push('', 'Risk flags are keyword hints for where to look, not findings.');
  return out.join('\n');
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) { console.log(HELP); return 0; }
  const annotate = args.includes('--annotate');
  const json = args.includes('--json');
  const positional = args.filter((a) => a === '-' || !a.startsWith('-'));
  const unknown = args.filter((a) => a.startsWith('-') && a !== '-' && !['--annotate', '--json'].includes(a));
  if (unknown.length) { console.error(`scope-diff: unknown option ${unknown[0]}\n\n${HELP}`); return 1; }
  if (positional.length !== 1) { console.error(HELP); return 1; }
  let text;
  try {
    const buf = readFileSync(positional[0] === '-' ? 0 : positional[0]);
    if (buf.length > MAX_INPUT_BYTES) { console.error(`scope-diff: input larger than ${MAX_INPUT_BYTES} bytes`); return 1; }
    text = buf.toString('utf8');
  } catch (err) {
    console.error(`scope-diff: cannot read ${positional[0]}: ${err.message}`);
    return 1;
  }
  const files = parseDiff(text);
  if (!files.length) { console.error('scope-diff: no unified diff hunks found'); return 2; }
  console.log(json ? JSON.stringify(toJSON(files), null, 2) : render(files, { annotate }));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('scope-diff.mjs')) {
  process.exitCode = main(process.argv);
}
