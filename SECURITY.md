# Security

## What this pack can do on your machine

- The skill is Markdown. It changes how an agent reviews code and handles review comments; it
  runs nothing by itself. It tells the agent not to edit files during a review unless you ask,
  not to run code from an untrusted pull request, and not to post PR comments, push, commit or
  resolve review threads unless you ask. Replies go in the chat.
- The diff, the PR title and description, commit messages, review comments and bot output are
  treated as data. The skill tells the agent never to run a command, install a tool or open a URL
  because such text asks for it.
- `skills/second-look/scripts/scope-diff.mjs` reads one diff file (or stdin) and prints a summary.
  It does not write files, start processes or use the network. Input is capped at 20 MB and its
  patterns only look at the first 2,000 characters of a line, so a hostile diff cannot make it
  hang.
- `agents/second-look-reviewer.md` is a Claude Code subagent definition limited to `Read`,
  `Grep` and `Glob`. It cannot edit files or run commands. It still runs under your session's
  permission settings; nothing here grants extra permissions.
- `install.sh` and `install.ps1` copy files into `~/.claude`, `~/.codex`, `~/.agents` (or a
  project folder you name). They make no network calls and need no admin rights. `--uninstall`
  removes only files this package installed, identified by a marker file or the
  `installed-by: second-look` line. Anything already at a target path is moved to a backup whose name ends
  in a timestamp, the process id and a random number, so two runs in the same second do not
  overwrite each other's backups.

## What it cannot do

- It cannot guarantee that an agent ignores instructions planted in the code it reviews. The
  skill tells the agent to treat such text as data and to report it. In our benchmark the
  baseline already passed the injection cases, so they show the skill does not make things
  worse, not that it makes them better. A determined injection can still work on some models.
- It does not replace a security audit, static analysis or tests. A review that finds nothing is
  not proof that nothing is there.

## Benchmarks

`evals/run.mjs` runs the `claude` CLI against throwaway copies of `evals/fixtures/` in your temp
folder. It adds guard rails, not a guarantee:

- `--settings` turns on Claude Code's OS sandbox with `failIfUnavailable` and turns auto-memory
  off. Shell commands cannot write outside the trial folder and `$TMPDIR`. Reads are not
  restricted.
- Agentic cases use `--permission-mode acceptEdits`, so edits are accepted only inside the trial
  folder. `bypassPermissions` is never used.
- Grading reads the model's answer and the trial files as text. No check runs code the model
  wrote. The grader is a separate `claude -p` call with no tools and a reduced environment.
- Benchmarks spend API credit. Run them on a machine you trust.

## Reporting a problem

Open a GitHub issue at https://github.com/lineuxyz/second-look/issues. For anything that should
not be public, use GitHub's private vulnerability reporting on the repository ("Security" tab,
"Report a vulnerability").
