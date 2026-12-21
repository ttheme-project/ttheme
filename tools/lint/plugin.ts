import type { TSESTree } from '@typescript-eslint/types'

export type * as ESTree from './estree.ts'

export type Range = [number, number]

export type Location = TSESTree.SourceLocation

export type Token = TSESTree.Token

export type Comment = TSESTree.Comment

interface Ranged {
  range: Range
}

export interface Fix {
  range: Range
  text: string
}

export interface Fixer {
  insertTextBefore(nodeOrToken: Ranged, text: string): Fix
  insertTextBeforeRange(range: Range, text: string): Fix
  insertTextAfter(nodeOrToken: Ranged, text: string): Fix
  insertTextAfterRange(range: Range, text: string): Fix
  remove(nodeOrToken: Ranged): Fix
  removeRange(range: Range): Fix
  replaceText(nodeOrToken: Ranged, text: string): Fix
  replaceTextRange(range: Range, text: string): Fix
}

type FixResult = Fix | Iterable<Fix> | null | undefined

type MessageData = Record<string, string | number | boolean | bigint | null | undefined>

interface Suggestion {
  desc?: string
  messageId?: string
  data?: MessageData
  fix: (fixer: Fixer) => FixResult
}

export interface Diagnostic {
  message?: string
  messageId?: string
  node?: Ranged
  loc?: Location | Location['start']
  data?: MessageData
  fix?: (fixer: Fixer) => FixResult
  suggest?: Suggestion[]
}

export interface Scope {
  type: string
  isStrict: boolean
  upper: Scope | null
  childScopes: Scope[]
  variableScope: Scope
  block: TSESTree.Node
  variables: Variable[]
  set: Map<string, Variable>
  references: Reference[]
  through: Reference[]
}

export interface Variable {
  name: string
  scope: Scope
  identifiers: TSESTree.Identifier[]
  references: Reference[]
  defs: Definition[]
}

export interface Reference {
  identifier: TSESTree.Identifier | TSESTree.JSXIdentifier
  from: Scope
  resolved: Variable | null
  writeExpr: TSESTree.Expression | null
  init: boolean
  isWrite(): boolean
  isRead(): boolean
  isReadOnly(): boolean
  isWriteOnly(): boolean
  isReadWrite(): boolean
}

export interface Definition {
  type:
    'CatchClause' | 'ClassName' | 'FunctionName' | 'ImplicitGlobalVariable' | 'ImportBinding' | 'Parameter' | 'Variable'
  name: TSESTree.Identifier
  node: TSESTree.Node
  parent: TSESTree.Node | null
}

interface TokenFilter {
  includeComments?: boolean
  filter?: (token: Token) => boolean
  skip?: number
}

export interface SourceCode {
  text: string
  lines: string[]
  ast: TSESTree.Program
  visitorKeys: Readonly<Record<string, readonly string[]>>
  scopeManager: { scopes: Scope[]; globalScope: Scope | null }
  getText(node?: Ranged, beforeCount?: number, afterCount?: number): string
  getAllComments(): Comment[]
  getScope(node: TSESTree.Node): Scope
  getDeclaredVariables(node: TSESTree.Node): Variable[]
  isGlobalReference(node: TSESTree.Node): boolean
  getNodeByRangeIndex(index: number): TSESTree.Node | null
  getFirstToken(node: Ranged, options?: TokenFilter | number): Token | null
  getLastToken(node: Ranged, options?: TokenFilter | number): Token | null
  getTokenBefore(nodeOrToken: Ranged, options?: TokenFilter | number): Token | null
  getTokenAfter(nodeOrToken: Ranged, options?: TokenFilter | number): Token | null
  getFirstTokenBetween(left: Ranged, right: Ranged, options?: TokenFilter | number): Token | null
}

export interface Context {
  id: string
  filename: string
  physicalFilename: string
  options: readonly unknown[]
  sourceCode: SourceCode
  report(this: void, diagnostic: Diagnostic): void
}

type NodeOfType<K extends TSESTree.Node['type']> = Extract<TSESTree.Node, { type: K }>

type Handler<T> = { bivarianceHack(node: T): void }['bivarianceHack']

type Visitor = { [K in TSESTree.Node['type']]?: Handler<NodeOfType<K>> } & {
  [K in TSESTree.Node['type'] as `${K}:exit`]?: Handler<NodeOfType<K>>
} & Record<string, Handler<TSESTree.Node> | undefined>

type VisitorWithHooks = Visitor & {
  before?: () => boolean | void
  after?: () => void
}

export interface RuleMeta {
  type?: 'problem' | 'suggestion' | 'layout'
  docs?: { description?: string; recommended?: boolean; url?: string }
  messages?: Record<string, string>
  fixable?: 'code' | 'whitespace'
  hasSuggestions?: boolean
  schema?: unknown
  defaultOptions?: unknown[]
}

export interface CreateRule {
  meta?: RuleMeta
  create: (context: Context) => Visitor
}

export interface CreateOnceRule {
  meta?: RuleMeta
  createOnce: (context: Context) => VisitorWithHooks
}

export type Rule = CreateRule | CreateOnceRule

export interface Plugin {
  meta?: { name?: string }
  rules: Record<string, Rule>
}

export const defineRule = <T extends Rule>(rule: T): T => rule

export const definePlugin = <T extends Plugin>(plugin: T): T => plugin
