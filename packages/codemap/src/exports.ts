/** The exports of one file, each with its signature and the first line of its JSDoc, read with the oxc parser. */
import fs from 'node:fs'
import path from 'node:path'
import { parseSync } from 'oxc-parser'

export interface ExportInfo {
  kind: 'function' | 'const' | 'type' | 'interface' | 'class' | 'enum' | 'default' | 'reexport'
  name: string
  signature: string
  summary?: string
}

/** The parts of a syntax tree node that are read here. */
interface Node {
  type: string
  start: number
  end: number
  [key: string]: any
}

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()
const stripExport = (text: string) => text.replace(/^export\s+(default\s+)?/, '')

/** Every export of the file, in source order. Constants show the type they are written with, never one inferred. */
export function exportsOf(file: string): ExportInfo[] {
  const source = fs.readFileSync(path.resolve(file), 'utf8')
  const { program, comments } = parseSync(path.basename(file), source)
  const text = (from: number, to: number) => squash(source.slice(from, to))
  const slice = (node: Node) => source.slice(node.start, node.end)

  /** The first line of the JSDoc block right before a node, with only whitespace between. */
  const summaryBefore = (node: Node): string | undefined => {
    const doc = [...comments].reverse().find(c => c.type === 'Block' && c.value.startsWith('*') && c.end <= node.start && !source.slice(c.end, node.start).trim())
    return doc?.value.split('\n').map(l => l.replace(/^\s*\*+ ?/, '').trim()).find(Boolean)
  }

  const nameOf = (n: Node) => n.name ?? n.value
  const docs = new Map<string, string | undefined>()
  for (const st of program.body as Node[]) {
    const decl: Node = st.declaration ?? st
    const doc = summaryBefore(st)
    if (decl.id?.name) docs.set(decl.id.name, doc)
    if (decl.type === 'VariableDeclaration') for (const d of decl.declarations) if (d.id.type === 'Identifier') docs.set(d.id.name, doc)
  }

  const out: ExportInfo[] = []
  for (const st of program.body as Node[]) {
    const summary = summaryBefore(st)
    if (st.type === 'ExportNamedDeclaration' && st.declaration) {
      const d: Node = st.declaration
      if (d.type === 'FunctionDeclaration' || d.type === 'TSDeclareFunction') {
        out.push({ kind: 'function', name: d.id.name, signature: stripExport(text(st.start, d.body ? d.body.start : d.end).replace(/;$/, '')), summary })
      } else if (d.type === 'ClassDeclaration') {
        out.push({ kind: 'class', name: d.id.name, signature: stripExport(text(st.start, d.body.start)), summary })
      } else if (d.type === 'TSInterfaceDeclaration') {
        out.push({ kind: 'interface', name: d.id.name, signature: stripExport(text(st.start, d.body.start)), summary })
      } else if (d.type === 'TSEnumDeclaration') {
        out.push({ kind: 'enum', name: d.id.name, signature: `enum ${d.id.name}`, summary })
      } else if (d.type === 'TSTypeAliasDeclaration') {
        out.push({ kind: 'type', name: d.id.name, signature: stripExport(squash(slice(st))).replace(/;$/, ''), summary })
      } else if (d.type === 'VariableDeclaration') {
        for (const v of d.declarations as Node[]) {
          if (v.id.type !== 'Identifier') continue
          const init: Node | undefined = v.init
          const fn = init && (init.type === 'ArrowFunctionExpression' || init.type === 'FunctionExpression')
          const signature = v.id.typeAnnotation ? `${d.kind} ${text(v.id.start, v.id.end)}` : fn ? `${d.kind} ${v.id.name} = ${text(init.start, init.body.start)}` : `${d.kind} ${v.id.name}`
          out.push({ kind: 'const', name: v.id.name, signature, summary })
        }
      }
    } else if (st.type === 'ExportNamedDeclaration') {
      const from = st.source ? ` from ${slice(st.source)}` : ''
      const type = st.exportKind === 'type' ? 'type ' : ''
      for (const el of st.specifiers as Node[]) {
        const local = nameOf(el.local)
        const exported = nameOf(el.exported)
        out.push({ kind: 'reexport', name: exported, signature: `export ${type}{ ${local !== exported ? `${local} as ` : ''}${exported} }${from}`, summary: summary ?? (from ? undefined : docs.get(local)) })
      }
    } else if (st.type === 'ExportAllDeclaration') {
      const from = ` from ${slice(st.source)}`
      const type = st.exportKind === 'type' ? 'type ' : ''
      if (st.exported) out.push({ kind: 'reexport', name: nameOf(st.exported), signature: `export ${type}* as ${nameOf(st.exported)}${from}`, summary })
      else out.push({ kind: 'reexport', name: '*', signature: `export ${type}*${from}`, summary })
    } else if (st.type === 'ExportDefaultDeclaration') {
      const d: Node = st.declaration
      if (d.type === 'FunctionDeclaration' || d.type === 'TSDeclareFunction') {
        out.push({ kind: 'default', name: d.id?.name ?? 'default', signature: stripExport(text(st.start, d.body ? d.body.start : d.end).replace(/;$/, '')), summary })
      } else if (d.type === 'ClassDeclaration') {
        out.push({ kind: 'default', name: d.id?.name ?? 'default', signature: stripExport(text(st.start, d.body.start)), summary })
      } else {
        out.push({ kind: 'default', name: 'default', signature: `export default ${text(d.start, d.end).slice(0, 60)}`, summary })
      }
    } else if (st.type === 'TSExportAssignment') {
      out.push({ kind: 'default', name: 'default', signature: `export = ${text(st.expression.start, st.expression.end).slice(0, 60)}`, summary })
    }
  }
  return out
}
