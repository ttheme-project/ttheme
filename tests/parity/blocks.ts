import { builtinModules } from 'node:module'
import { dirname, join, normalize } from 'node:path'
import { type ModuleExportName, type Node, type Program, parseSync } from 'oxc-parser'

type Field = Node | Node[] | string | number | boolean | bigint | null | undefined

export type Kind = 'type' | 'import' | 'export' | 'function' | 'class' | 'value' | 'other'

export interface Block {
  key: string
  kind: Kind
  names: string[]
  exported: string[]
  first: number
  last: number
  text: string
  pure: boolean
  source?: string
}

export interface Module {
  file: string
  text: string
  starts: number[]
  body: Program['body']
  blocks: Block[]
  functions: [number, number][]
}

const TYPE_ONLY = new Set([
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
  'TSModuleDeclaration',
  'TSDeclareFunction',
  'TSImportEqualsDeclaration',
])

const SKIPPED_KEYS = new Set([
  'typeAnnotation',
  'returnType',
  'typeParameters',
  'typeArguments',
  'superTypeArguments',
  'implements',
])

const PURE_CALLEES = new Set([
  'Set',
  'Map',
  'WeakMap',
  'WeakSet',
  'RegExp',
  'URL',
  'Symbol',
  'Number',
  'String',
  'Boolean',
  'BigInt',
  'Array.from',
  'Array.of',
  'Object.freeze',
  'Object.fromEntries',
  'Object.entries',
  'Object.keys',
  'Object.values',
  'String.raw',
  'JSON.parse',
  'JSON.stringify',
  'Math.max',
  'Math.min',
  'Math.round',
  'Math.floor',
  'Math.ceil',
  'Math.abs',
  'Math.pow',
  'Math.sqrt',
  'TextEncoder',
  'TextDecoder',
  'Intl.Collator',
  'Intl.Segmenter',
  'Intl.NumberFormat',
])

const PURE_METHODS = new Set([
  'map',
  'filter',
  'flatMap',
  'flat',
  'join',
  'split',
  'slice',
  'concat',
  'reduce',
  'includes',
  'some',
  'every',
  'find',
  'findIndex',
  'indexOf',
  'at',
  'toLowerCase',
  'toUpperCase',
  'trim',
  'replace',
  'replaceAll',
  'padStart',
  'padEnd',
  'repeat',
  'sort',
  'toSorted',
  'reverse',
  'keys',
  'values',
  'entries',
  'fill',
  'normalize',
  'codePointAt',
  'charCodeAt',
  'toString',
  'toFixed',
])

const PURE_IMPORTS = new Set(['node:path', 'node:url'])

function isNode(value: Field): value is Node {
  return value instanceof Object && !Array.isArray(value) && 'type' in value && 'start' in value
}

function children(node: Node): Node[] {
  const out: Node[] = []

  for (const [key, value] of Object.entries(node)) {
    if (SKIPPED_KEYS.has(key)) {
      continue
    }

    for (const child of Array.isArray(value) ? value : [value]) {
      if (isNode(child)) {
        out.push(child)
      }
    }
  }

  return out
}

function nameOf(name: ModuleExportName): string {
  return name.type === 'Literal' ? name.value : name.name
}

function lineStarts(text: string): number[] {
  const starts = [0]

  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1)
    }
  }

  return starts
}

export function lineOf(module: Module, offset: number): number {
  let lo = 0
  let hi = module.starts.length - 1

  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1

    if ((module.starts[mid] ?? 0) <= offset) {
      lo = mid
    } else {
      hi = mid - 1
    }
  }

  return lo + 1
}

function patternNames(node: Node | null | undefined): string[] {
  if (!node) {
    return []
  }

  if (node.type === 'Identifier') {
    return [node.name]
  }

  return children(node).flatMap(patternNames)
}

function calleeName(node: Node): string | undefined {
  if (node.type === 'Identifier') {
    return node.name
  }

  if (node.type === 'MemberExpression' && !node.computed && node.property.type !== 'PrivateIdentifier') {
    const object = calleeName(node.object)

    return object ? `${object}.${node.property.name}` : undefined
  }

  return undefined
}

function pureExpression(node: Node | null | undefined, pureLocals: Set<string>): boolean {
  if (!node) {
    return true
  }

  switch (node.type) {
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
      return true
    case 'CallExpression':
    case 'NewExpression': {
      const { callee } = node
      const name = calleeName(callee)
      const args = node.arguments.every((arg) => pureExpression(arg, pureLocals))
      const known = name !== undefined && (PURE_CALLEES.has(name) || pureLocals.has(name.split('.')[0] ?? ''))

      const method =
        callee.type === 'MemberExpression' &&
        !callee.computed &&
        callee.property.type !== 'PrivateIdentifier' &&
        PURE_METHODS.has(callee.property.name) &&
        pureExpression(callee.object, pureLocals)

      return args && (known || method)
    }

    case 'TaggedTemplateExpression':
    case 'AwaitExpression':
    case 'YieldExpression':
    case 'AssignmentExpression':
    case 'UpdateExpression':
    case 'ImportExpression':
      return false
    default:
      return children(node).every((child) => pureExpression(child, pureLocals))
  }
}

function functionRanges(node: Node, out: [number, number][]): void {
  if (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression'
  ) {
    out.push([node.start, node.end])
  }

  for (const child of children(node)) {
    functionRanges(child, out)
  }
}

function blockOf(
  module: Module,
  node: Node,
  pureLocals: Set<string>,
  exported = false,
): Omit<Block, 'first' | 'last' | 'text'> {
  const names: string[] = []

  if (TYPE_ONLY.has(node.type) || ('declare' in node && node.declare === true)) {
    return { key: `type ${node.start}`, kind: 'type', names, exported: [], pure: true }
  }

  switch (node.type) {
    case 'ImportDeclaration': {
      const source = node.source.value

      if (node.importKind === 'type') {
        return { key: `type import ${source}`, kind: 'type', names, exported: [], pure: true }
      }

      for (const spec of node.specifiers) {
        names.push(spec.local.name)
      }

      return { key: `import ${source}`, kind: 'import', names, exported: [], pure: true, source }
    }

    case 'ExportNamedDeclaration': {
      if (node.declaration) {
        const inner = blockOf(module, node.declaration, pureLocals, true)

        return { ...inner, exported: inner.names }
      }

      if (node.exportKind === 'type') {
        return { key: `type export ${node.start}`, kind: 'type', names, exported: [], pure: true }
      }

      const local = node.specifiers.map((spec) => nameOf(spec.local))
      const outward = node.specifiers.map((spec) => nameOf(spec.exported))
      const source = node.source?.value

      return {
        key: `export ${source ?? ''} ${outward.join(',')}`,
        kind: 'export',
        names: source ? [] : local,
        exported: outward,
        pure: true,
        ...(source ? { source } : {}),
      }
    }

    case 'ExportAllDeclaration':
      return {
        key: `export * ${node.source.value}`,
        kind: 'export',
        names,
        exported: [],
        pure: true,
        source: node.source.value,
      }
    case 'ExportDefaultDeclaration': {
      const { declaration } = node

      if (declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration') {
        const name = declaration.id?.name ?? 'default'

        return {
          key: `${declaration.type === 'ClassDeclaration' ? 'class' : 'function'} ${name}`,
          kind: declaration.type === 'ClassDeclaration' ? 'class' : 'function',
          names: [name],
          exported: ['default'],
          pure: true,
        }
      }

      return {
        key: 'value default',
        kind: 'value',
        names: ['default'],
        exported: ['default'],
        pure: pureExpression(declaration, pureLocals),
      }
    }

    case 'FunctionDeclaration': {
      const name = node.id?.name ?? `anonymous ${node.start}`

      return { key: `function ${name}`, kind: 'function', names: [name], exported: exported ? [name] : [], pure: true }
    }

    case 'ClassDeclaration': {
      const name = node.id?.name ?? `anonymous ${node.start}`

      return { key: `class ${name}`, kind: 'class', names: [name], exported: exported ? [name] : [], pure: true }
    }

    case 'TSEnumDeclaration': {
      const name = node.id.name

      return { key: `value ${name}`, kind: 'value', names: [name], exported: exported ? [name] : [], pure: true }
    }

    case 'VariableDeclaration': {
      const { declarations } = node
      const declared = declarations.flatMap((d) => patternNames(d.id))

      return {
        key: `value ${declared.join(',')}`,
        kind: 'value',
        names: declared,
        exported: exported ? declared : [],
        pure: declarations.every((d) => pureExpression(d.init, pureLocals)),
      }
    }

    default:
      return {
        key: `other ${module.text.slice(node.start, node.end)}`,
        kind: 'other',
        names,
        exported: [],
        pure: false,
      }
  }
}

export function parseModule(file: string, text: string): Module | undefined {
  const parsed = parseSync(file, text)

  if (parsed.errors.length > 0) {
    return undefined
  }

  const module: Module = {
    file,
    text,
    starts: lineStarts(text),
    body: parsed.program.body,
    blocks: [],
    functions: [],
  }

  const pureLocals = new Set<string>()

  for (const node of module.body) {
    if (node.type === 'ImportDeclaration' && PURE_IMPORTS.has(node.source.value)) {
      for (const spec of node.specifiers) {
        pureLocals.add(spec.local.name)
      }
    }
  }

  const seen = new Map<string, number>()

  for (const node of module.body) {
    const block = blockOf(module, node, pureLocals)
    const count = seen.get(block.key) ?? 0
    seen.set(block.key, count + 1)
    module.blocks.push({
      ...block,
      key: count === 0 ? block.key : `${block.key} #${count}`,
      first: lineOf(module, node.start),
      last: lineOf(module, Math.max(node.start, node.end - 1)),
      text: text.slice(node.start, node.end),
    })
  }

  const ranges: [number, number][] = []

  for (const node of module.body) {
    functionRanges(node, ranges)
  }

  module.functions = ranges.map(([s, e]) => [lineOf(module, s), lineOf(module, Math.max(s, e - 1))])

  return module
}

export function insideFunction(module: Module, line: number): boolean {
  return module.functions.some(([s, e]) => s <= line && line <= e)
}

export function blockAt(module: Module, line: number): Block | undefined {
  return module.blocks.find((block) => block.first <= line && line <= block.last)
}

export function references(module: Module, name: string): number[] {
  const lines = new Set<number>()

  const visit = (node: Node, parent: Node | undefined, key: string) => {
    if (node.type === 'Identifier' && node.name === name) {
      const property =
        parent &&
        ((parent.type === 'MemberExpression' && key === 'property' && !parent.computed) ||
          (parent.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) ||
          ((parent.type === 'PropertyDefinition' || parent.type === 'MethodDefinition') &&
            key === 'key' &&
            !parent.computed) ||
          parent.type === 'ImportSpecifier' ||
          parent.type === 'ImportDefaultSpecifier' ||
          parent.type === 'ImportNamespaceSpecifier' ||
          (parent.type === 'ExportSpecifier' && key === 'exported'))

      if (!property) {
        lines.add(lineOf(module, node.start))
      }
    }

    for (const [childKey, value] of Object.entries(node)) {
      if (SKIPPED_KEYS.has(childKey)) {
        continue
      }

      for (const child of Array.isArray(value) ? value : [value]) {
        if (isNode(child) && !TYPE_ONLY.has(child.type)) {
          visit(child, node, childKey)
        }
      }
    }
  }

  for (const node of module.body) {
    visit(node, undefined, '')
  }

  return [...lines]
}

export function resolveImport(from: string, source: string, exists: (file: string) => boolean): string | undefined {
  if (!source.startsWith('.')) {
    return undefined
  }

  const base = normalize(join(dirname(from), source))

  return [base, `${base}.ts`, join(base, 'index.ts')].find(exists)
}

export function isBuiltin(source: string): boolean {
  return source.startsWith('node:') || source.startsWith('bun:') || builtinModules.includes(source)
}

export function packageOf(source: string): string {
  const parts = source.split('/')

  return source.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? source)
}

export interface Imported {
  source: string
  imported: string
  local: string
}

export function importsOf(module: Module): Imported[] {
  return module.body.flatMap((node) => {
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type') {
      return []
    }

    const source = node.source.value

    return node.specifiers.flatMap((spec) => {
      if (spec.type === 'ImportSpecifier' && spec.importKind === 'type') {
        return []
      }

      const local = spec.local.name

      if (spec.type === 'ImportDefaultSpecifier') {
        return [{ source, imported: 'default', local }]
      }

      if (spec.type === 'ImportNamespaceSpecifier') {
        return [{ source, imported: '*', local }]
      }

      return [{ source, imported: nameOf(spec.imported), local }]
    })
  })
}

export function reexportsOf(module: Module): Imported[] {
  return module.body.flatMap((node) => {
    if (node.type === 'ExportAllDeclaration') {
      return [{ source: node.source.value, imported: '*', local: '*' }]
    }

    if (node.type !== 'ExportNamedDeclaration' || !node.source || node.exportKind === 'type') {
      return []
    }

    const source = node.source.value

    return node.specifiers.map((spec) => ({ source, imported: nameOf(spec.local), local: nameOf(spec.exported) }))
  })
}

export function exportedAs(module: Module, name: string): string[] {
  return module.blocks.flatMap((block) => {
    if (block.kind === 'export' && block.source === undefined) {
      return block.names.flatMap((local, i) => (local === name ? [block.exported[i] ?? local] : []))
    }

    if (!block.names.includes(name) || block.exported.length === 0) {
      return []
    }

    return block.exported.includes('default') ? ['default'] : [name]
  })
}

export function sideEffects(module: Module): boolean {
  return module.blocks.some((block) => block.kind === 'other' || (block.kind === 'value' && !block.pure))
}
