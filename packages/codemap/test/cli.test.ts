/** Runs the codemap command on small fixture projects, each a fresh git repository. */
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'

const cli = path.resolve(import.meta.dirname, '../src/cli.ts')
const made: string[] = []

function project(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-'))
  made.push(dir)
  execFileSync('git', ['init', '-q'], { cwd: dir })
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    fs.writeFileSync(path.join(dir, name), text)
  }
  execFileSync('git', ['add', '-A'], { cwd: dir })
  return dir
}

function run(cwd: string, ...args: string[]) {
  const r = spawnSync('node', [cli, ...args], { cwd, encoding: 'utf8' })
  return { out: r.stdout, err: r.stderr, code: r.status }
}

afterAll(() => made.forEach(d => fs.rmSync(d, { recursive: true, force: true })))

const base = {
  'index.ts': '/** The entry point. */\nexport {}\n',
  'src/a.ts': '/**\n * Parses things.\n * More detail.\n */\nexport const x = 1\n',
  'src/deep/b.tsx': '#!/usr/bin/env node\n/** A view. */\nexport {}\n',
  'src/a.test.ts': 'test\n',
  'src/c.spec.js': 'spec\n',
  'README.md': '# x\n',
}

describe('codemap', () => {
  test('lists every non-test source file with its header, grouped by folder', () => {
    const { out, code } = run(project(base))
    expect(code).toBe(0)
    expect(out).toBe(['.', '  index.ts  The entry point.', '', 'src/', '  a.ts  Parses things.', '', 'src/deep/', '  b.tsx  A view.', ''].join('\n'))
  })

  test('a folder lists only itself and its subfolders, paths relative to it', () => {
    const { out } = run(project(base), 'src')
    expect(out).toBe(['.', '  a.ts  Parses things.', '', 'deep/', '  b.tsx  A view.', ''].join('\n'))
  })

  test('a file shows its header and each export with signature and summary', () => {
    const dir = project({
      'm.ts': [
        '/** A module of every kind. */',
        '/** Adds two numbers. */',
        'export function add(a: number, b: number): number {',
        '  return a + b',
        '}',
        '/** The answer. */',
        'export const answer = 42',
        '/** Doubles. */',
        'export const double = (n: number) => n * 2',
        '/** A shape. */',
        'export interface Shape { sides: number }',
        'export type Id = string | number',
        '/** A thing. */',
        'export class Thing extends Array<string> { x = 1 }',
        'const hidden = 1',
        'export default function () {}',
      ].join('\n'),
    })
    const { out, code } = run(dir, 'm.ts')
    expect(code).toBe(0)
    expect(out).toBe(
      [
        'm.ts',
        'A module of every kind.',
        '',
        'function add(a: number, b: number): number',
        '  Adds two numbers.',
        'const answer: 42',
        '  The answer.',
        'const double: (n: number) => number',
        '  Doubles.',
        'interface Shape',
        '  A shape.',
        'type Id = string | number',
        'class Thing extends Array<string>',
        '  A thing.',
        'function ()',
        '',
      ].join('\n'),
    )
  })

  test('--check prints each file without a header and exits 1', () => {
    const { out, code } = run(project({ ...base, 'src/bad.ts': 'export {}\n', 'src/doc.ts': '/** */\nexport {}\n' }), '--check')
    expect(code).toBe(1)
    expect(out).toBe('src/bad.ts: no header\nsrc/doc.ts: no header\n')
  })

  test('--check prints nothing and exits 0 when every file has a header', () => {
    const { out, err, code } = run(project(base), '--check')
    expect([out, err, code]).toEqual(['', '', 0])
  })

  test('the codemap key in package.json overrides the default files', () => {
    const dir = project({
      ...base,
      'package.json': JSON.stringify({ codemap: { include: ['src/**/*.ts', 'lib/*.js'], exclude: ['src/deep/**', '**/*.test.ts'] } }),
      'lib/l.js': '/** A lib. */\n',
      'lib/sub/m.js': 'no\n',
    })
    expect(run(dir).out).toBe(['lib/', '  l.js  A lib.', '', 'src/', '  a.ts  Parses things.', ''].join('\n'))
  })

  test('ignored and untracked-but-ignored files are left out', () => {
    const dir = project({ ...base, '.gitignore': 'src/deep\n' })
    expect(run(dir).out).not.toContain('b.tsx')
  })

  test('a missing path is an error', () => {
    const { err, code } = run(project(base), 'nope')
    expect(code).toBe(2)
    expect(err).toContain('no such file')
  })
})
