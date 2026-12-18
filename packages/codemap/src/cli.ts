#!/usr/bin/env node
/** The `codemap` command: list files with their headers, show one file's exports, or check that every file has a header. */
import fs from 'node:fs'
import path from 'node:path'
import { projectRoot } from './files.ts'
import { missingHeaders, renderFile, renderMap } from './render.ts'

const args = process.argv.slice(2)
const check = args.includes('--check')
const target = args.find(a => !a.startsWith('--'))

try {
  const root = projectRoot(process.cwd())
  if (check) {
    const found = missingHeaders(root)
    if (found.length) {
      console.log(found.join('\n'))
      process.exit(1)
    }
  } else if (!target) {
    process.stdout.write(renderMap(root, ''))
  } else {
    const abs = path.resolve(process.cwd(), target)
    if (!fs.existsSync(abs)) throw new Error(`${target}: no such file or folder`)
    const rel = path.relative(root, abs)
    if (fs.statSync(abs).isDirectory()) process.stdout.write(renderMap(root, rel))
    else process.stdout.write(renderFile(root, rel))
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e))
  process.exit(2)
}
