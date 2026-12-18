# codemap

An agent skill and a command line tool that answer "which file does what" from the one-line JSDoc header at the top of each source file, so a codebase needs no hand-kept map.

Say a file starts with

```ts
/** Tells which agent wrote each message in a chat. */
```

Then `codemap` lists it next to every other file, with its line, and an agent finds the file it needs without opening the large ones. Nothing is generated or committed, so the map cannot go stale: change the file's header, and the map changes.

```
$ codemap plugins/chat
.
  authors.ts  Tells which agent wrote each message in a chat, so each shows as itself.
  autosize.ts  A textarea that grows with its text.
  client.tsx  The chat block's browser islands.
```

## Install

The command, in a project:

```
npm add -D @bigmistqke/codemap
```

The skill, which tells an agent to use it:

Any agent that reads [Agent Skills](https://agentskills.io):

```
npx skills add bigmistqke/codemap
```

Claude Code, as a plugin:

```
/plugin marketplace add bigmistqke/codemap
/plugin install codemap@bigmistqke-codemap
```

## Use

```
codemap                 every file with its header, grouped by folder
codemap src/server      only that folder, paths relative to it
codemap src/index.ts    the file's header, then each export with its signature and summary
codemap --check         prints `path: no header` per file lacking one; exits 1 if any
```

Covered: every git-tracked `.ts`, `.tsx` and `.js` file that is not a test. A `codemap` key in `package.json` with `include` and `exclude` globs overrides that.

- [`skills/codemap`](skills/codemap/SKILL.md): when to run the command, and how to write a header.
- [`packages/codemap`](packages/codemap): the command, published as `@bigmistqke/codemap`.

To fail CI on a file without a header, run `codemap --check` there, for example as part of an `npm run check`.

## Development

```
pnpm install
pnpm build
pnpm test
```
