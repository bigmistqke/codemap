---
name: codemap
description: Find which file does what in a codebase without reading files. Use when you need to locate where something lives, see what a folder or file is for, or list a file's exports; and when writing a new source file, which must start with a one-line JSDoc header saying what the file is for. Run `codemap`, `codemap <folder>` or `codemap <file>` instead of opening files, and `codemap --check` to find files that lack a header.
---

# Codemap

The map of a codebase is the one-line JSDoc header at the top of each source file. The `codemap` command reads those headers, so the map is never out of date and there is no file to maintain.

## Finding things

Run the command instead of reading files:

- `codemap`: every source file with its header, grouped by folder, as `name  header`.
- `codemap <folder>`: only that folder and its subfolders, with paths relative to it.
- `codemap <file>`: the file's path, its header, then each export with its signature and the first line of its JSDoc (functions, consts, types, interfaces, classes).

Start with `codemap`, narrow to a folder, then to a file. Open a file only when you need its body.

Install it with `pnpm add -D @bigmistqke/codemap`, or run it with `npx @bigmistqke/codemap`.

## Writing the header

Each source file starts with one JSDoc block whose first line says what the file is for:

```ts
/** Parses a CHANGELOG section into the notes of one release. */
```

The header names the file's purpose, in one line. It is not the name of one function, a list of what the file currently contains, or the format of its data: those change when the code changes, and a header that goes stale misleads. Put a shebang line above it when the file needs one.

Tests are not covered. Every other tracked `.ts`, `.tsx` and `.js` file is.

`codemap --check` prints `path: no header` for each covered file without a header and exits 1; with none missing it prints nothing and exits 0. Run it before finishing, and in CI.

## Choosing the files

By default the map covers every git-tracked `.ts`, `.tsx` and `.js` file that is not a test (`*.test.*`, `*.spec.*`). A `codemap` key in the project's `package.json` overrides this with glob lists:

```json
{ "codemap": { "include": ["src/**/*.ts", "bin/*.js"], "exclude": ["src/generated/**"] } }
```
