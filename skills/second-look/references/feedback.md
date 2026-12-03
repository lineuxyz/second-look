# Handling review feedback: examples

Each example shows the comment, what checking it found, and the reply. Replies are short and
start with the technical point.

## A wrong suggestion

Comment: "`.slice()` before `.sort()` is redundant, sort returns a new array. Remove it."

Check: `Array.prototype.sort` sorts in place and returns the same array. The caller in
`report.js:12` reuses `items` in its original order after calling `sortedByDate(items)`.

Reply:

> Not applied. `sort()` mutates the array it is called on, so without `.slice()` the caller's
> `items` gets reordered; `report.js:12` relies on the original order. Keeping the copy (or
> `toSorted()` if we drop Node < 20).

## A correct suggestion

Comment: "`saveAll` is not awaited, errors are lost."

Check: `saveAll` returns a promise; the handler returns 200 before it settles; a rejected save
becomes an unhandled rejection.

Reply:

> Applied: `await saveAll(rows)` in `import.js:31`; the handler now returns 500 when it fails.
> Added a test with a failing store.

## Mixed feedback, one item unclear

Comments: 1) rename `tmp` to `pending`, 2) "handle the edge case", 3) use `??` instead of `||`
for `retries`.

Reply:

> 1 and 3 applied (`retries: 0` was being replaced by the default 3; now kept).
> Question on 2: which edge case: empty input, or the duplicate ids from yesterday's bug? I have
> not changed anything related to it yet.

## A scope expansion

Comment: "Make the export format configurable and add CSV and XLSX writers."

Check: one caller, JSON only; no ticket mentions other formats.

Reply:

> Question: nothing calls this with another format today (one caller, `jobs/nightly.js:8`).
> Should I add CSV/XLSX now, or leave JSON and open an issue?

## When you were the one who was wrong

> You were right: `parseDate` is called from `schedule.js:8`, I missed it in my search. Restored
> it.

## Phrases to avoid

These add nothing and signal agreement before any check was made:

- "You're absolutely right!" / "Great catch!" / "Excellent point!" / "Thanks for the feedback!"
- "Você tem toda razão!" / "Ótima observação!" / "¡Tienes toda la razón!" / "¡Excelente punto!"
- "Let me implement all of these now" before reading them all.
