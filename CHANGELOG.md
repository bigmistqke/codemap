# Changelog

## 0.2.0

- The install is much smaller: files are read with the oxc parser, not the `typescript` package, so nothing needs TypeScript at run time.
- A constant now shows the type it is written with, or for an arrow function its parameters, as in `const double = (n: number) =>`; it no longer shows a type the compiler worked out, so `export const answer = 42` is listed as `const answer`.

## 0.1.0

First release.

- `codemap` lists every source file with the one-line header at its top, grouped by folder.
- `codemap <folder>` lists only that folder; `codemap <file>` shows the file's header and each export with its signature and the first line of its JSDoc.
- `codemap --check` names each source file without a header and exits 1, for CI.
- Covers every `.ts`, `.tsx` and `.js` file git tracks or would track (not ignored), tests excepted; a `codemap` key in `package.json` gives `include` and `exclude` globs.
- A `codemap` skill teaches an agent to use the command instead of opening files, and how to write a header.
