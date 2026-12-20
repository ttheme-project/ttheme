import { defineRule, type ESTree } from '@oxlint/plugins'

const TYPESCRIPT = /\.[cm]?tsx?$/

const DEFINITION = /\.d\.[cm]?ts$/

const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement'])

const CASE_CALLS = new Map([
  ['toLowerCase', 'lower'],
  ['toUpperCase', 'upper'],
])

const UPPER = /\p{Uppercase}/u

const LOWER = /\p{Lowercase}/u

const ESCAPE_WIDTHS = new Map([
  ['x', 2],
  ['u', 4],
])

const quoted = (node: ESTree.Node): node is ESTree.StringLiteral =>
  node.type === 'Literal' && /^['"]/.test(node.raw ?? '')

const memberName = (node: ESTree.Node): string | undefined => {
  if (node.type !== 'MemberExpression') {
    return undefined
  }

  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }

  if (node.computed && quoted(node.property)) {
    return String(node.property.value)
  }

  return undefined
}

function cases(text: string): string[] {
  const found: string[] = []
  let at = 0

  while (at < text.length) {
    const char = text[at] ?? ''

    if (char === '\\') {
      const kind = text[at + 1] ?? ''

      if (kind === 'u' && text[at + 2] === '{') {
        const close = text.indexOf('}', at + 3)

        at = close === -1 ? text.length : close + 1
      } else {
        at += 2 + (ESCAPE_WIDTHS.get(kind) ?? 1)
      }
    } else {
      if (UPPER.test(char)) {
        found.push('upper')
      } else if (LOWER.test(char)) {
        found.push('lower')
      }

      at += char.length
    }
  }

  return found
}

const rawText = (node: ESTree.Node): string | undefined => {
  if (quoted(node)) {
    return node.raw?.slice(1, -1)
  }

  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0]?.value.raw
  }

  return undefined
}

const unchained = (node: ESTree.Node) => (node.type === 'ChainExpression' ? node.expression : node)

const caseOf = (call: ESTree.Node): string | undefined => {
  if (call.type !== 'CallExpression' || call.arguments.length > 0) {
    return undefined
  }

  const name = memberName(call.callee)

  return name === undefined ? undefined : CASE_CALLS.get(name)
}

const mismatched = (call: ESTree.Node, other: ESTree.Node) => {
  const expected = caseOf(call)
  const text = rawText(other)

  return expected !== undefined && text !== undefined && cases(text).some((found) => found !== expected)
}

export const noImplicitAnyLet = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'A let or var with neither a type nor a value is any.' },
    messages: {
      implicit: 'This variable has neither a type nor a value, so it is any: declare its type or give it a value.',
    },
  },
  createOnce(context) {
    return {
      VariableDeclaration(node) {
        const file = context.physicalFilename

        if (!TYPESCRIPT.test(file) || DEFINITION.test(file) || node.kind === 'const') {
          return
        }

        const parent = node.parent

        if ((parent.type === 'ForInStatement' || parent.type === 'ForOfStatement') && parent.left === node) {
          return
        }

        const bare = node.declarations.find(
          (declarator) =>
            declarator.init === null && !(declarator.id.type === 'Identifier' && declarator.id.typeAnnotation),
        )

        if (bare) {
          context.report({ node: bare.id, messageId: 'implicit' })
        }
      },
    }
  },
})

function inStatic(node: ESTree.Node): boolean {
  let child: ESTree.Node = node
  let parent: ESTree.Node | null = node.parent

  while (parent) {
    if (parent.type === 'StaticBlock') {
      return true
    }

    if (
      parent.type === 'PropertyDefinition' ||
      parent.type === 'AccessorProperty' ||
      (parent.type === 'MethodDefinition' && parent.key === child)
    ) {
      return parent.static
    }

    if (parent.type === 'FunctionExpression' || parent.type === 'FunctionDeclaration') {
      const owner = parent.parent

      return owner?.type === 'MethodDefinition' && owner.value === parent && owner.static
    }

    child = parent
    parent = parent.parent
  }

  return false
}

const staticThis = (context: { report(report: { node: ESTree.Node; messageId: string }): void }, node: ESTree.Node) => {
  const parent = node.parent

  if (node.type === 'ThisExpression' && parent?.type === 'NewExpression' && parent.callee === node) {
    return
  }

  if (inStatic(node)) {
    context.report({ node, messageId: node.type === 'Super' ? 'super' : 'this' })
  }
}

export const noThisInStatic = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'A static member names its class, not this or super.' },
    messages: {
      this: 'In a static member `this` is the class: name the class instead.',
      super: 'In a static member `super` is the parent class: name that class instead.',
    },
  },
  createOnce(context) {
    return {
      ThisExpression(node) {
        staticThis(context, node)
      },
      Super(node) {
        staticThis(context, node)
      },
    }
  },
})

const lastOf = (block: ESTree.Node) => (block.type === 'BlockStatement' ? block.body.at(-1) : undefined)

function uselessContinue(node: ESTree.ContinueStatement): boolean {
  const ancestors: ESTree.Node[] = []
  let parent: ESTree.Node | null = node.parent

  while (parent && !LOOPS.has(parent.type)) {
    ancestors.push(parent)
    parent = parent.parent
  }

  if (ancestors.length === 0) {
    return true
  }

  const loop = parent

  if (!loop || ancestors.some((ancestor) => ancestor.type === 'SwitchStatement')) {
    return false
  }

  if (ancestors[0]?.type !== 'BlockStatement') {
    return false
  }

  if (node.label) {
    const labeled = loop.parent

    if (labeled?.type !== 'LabeledStatement' || labeled.label.name !== node.label.name) {
      return false
    }
  }

  let child: ESTree.Node = node

  for (const ancestor of ancestors) {
    if (ancestor.type === 'BlockStatement' && lastOf(ancestor) !== child) {
      return false
    }

    child = ancestor
  }

  return true
}

export const noUselessContinue = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'No continue where the loop moves on anyway.' },
    messages: {
      useless: 'The loop already moves on to the next iteration here, so this continue does nothing.',
    },
  },
  createOnce(context) {
    return {
      ContinueStatement(node) {
        if (uselessContinue(node)) {
          context.report({ node, messageId: 'useless' })
        }
      },
    }
  },
})

export const noUselessStringRaw = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'String.raw only where the template holds a backslash.' },
    messages: {
      raw: 'String.raw changes nothing in a template without a backslash: drop it.',
    },
  },
  createOnce(context) {
    return {
      TaggedTemplateExpression(node) {
        const tag = node.tag

        if (
          tag.type === 'MemberExpression' &&
          !tag.computed &&
          tag.object.type === 'Identifier' &&
          tag.object.name === 'String' &&
          tag.property.type === 'Identifier' &&
          tag.property.name === 'raw' &&
          !node.quasi.quasis.some((quasi) => quasi.value.raw.includes('\\'))
        ) {
          context.report({ node, messageId: 'raw' })
        }
      },
    }
  },
})

export const noStringCaseMismatch = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'A string put in one case is compared only with a value in that case.' },
    messages: {
      never:
        'This compares a string put in one case with a value that has letters in the other, so it is always false.',
      case: 'This case never matches: its value has letters in the other case than the string it is compared with.',
    },
  },
  createOnce(context) {
    return {
      BinaryExpression(node) {
        if (node.operator !== '==' && node.operator !== '===') {
          return
        }

        const left = unchained(node.left)
        const right = unchained(node.right)
        const [call, other] = left.type === 'CallExpression' ? [left, node.right] : [right, node.left]

        if (call.type === 'CallExpression' && mismatched(call, other)) {
          context.report({ node, messageId: 'never' })
        }
      },
      SwitchStatement(node) {
        const discriminant = unchained(node.discriminant)

        if (discriminant.type !== 'CallExpression') {
          return
        }

        for (const clause of node.cases) {
          if (clause.test && mismatched(discriminant, clause.test)) {
            context.report({ node: clause.test, messageId: 'case' })
          }
        }
      },
    }
  },
})

export const noDynamicNamespaceImportAccess = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'A namespace import is read by static names alone.' },
    messages: {
      dynamic:
        'Reading a namespace import by a computed key keeps the whole module in a bundle: read it by name or import names.',
    },
  },
  createOnce(context) {
    return {
      ImportNamespaceSpecifier(node) {
        const declaration = node.parent

        if (declaration.type === 'ImportDeclaration' && declaration.importKind === 'type') {
          return
        }

        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          for (const reference of variable.references) {
            const member = reference.identifier.parent

            if (reference.isRead() && member?.type === 'MemberExpression' && member.computed) {
              context.report({ node: member, messageId: 'dynamic' })
            }
          }
        }
      },
    }
  },
})

function numberKind(raw: string): string | undefined {
  let firstZero = false
  let letter: string | undefined
  let dot = false
  let underscore = false
  let bigInt = false
  let largest = '0'

  for (const [index, char] of [...raw].entries()) {
    if (char === 'e' || char === 'E') {
      continue
    }

    if (char === '0' && index === 0 && raw.length > 1) {
      firstZero = true
    } else if (char === 'n') {
      bigInt = true
      break
    } else if (char === '_') {
      underscore = true
    } else if (char === '.') {
      dot = true
    } else if (index === 1 && /[a-z]/i.test(char)) {
      letter = char.toLowerCase()
    } else if (char > largest) {
      largest = char
    }
  }

  const decimal = bigInt ? 'bigint' : underscore ? 'underscore' : undefined

  if (dot) {
    return underscore ? 'underscore' : undefined
  }

  if (!firstZero) {
    return decimal
  }

  const based = letter === 'b' ? 'binary' : letter === 'o' ? 'octal' : letter === 'x' ? 'hexadecimal' : undefined

  return based ?? (largest < '8' ? 'octal' : decimal)
}

export const useSimpleNumberKeys = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'A number key of an object is written in plain base 10.' },
    messages: {
      bigint: 'A bigint key becomes the string of its digits: write the plain number.',
      underscore: 'A key with underscores becomes the string without them: write the plain number.',
      binary: 'A binary key becomes the string of its base 10 value: write that number.',
      octal: 'An octal key becomes the string of its base 10 value: write that number.',
      hexadecimal: 'A hexadecimal key becomes the string of its base 10 value: write that number.',
    },
  },
  createOnce(context) {
    return {
      ObjectExpression(node) {
        for (const property of node.properties) {
          if (property.type !== 'Property' || property.computed || property.key.type !== 'Literal') {
            continue
          }

          const raw = property.key.raw ?? ''
          const kind = /^[\d.]/.test(raw) ? numberKind(raw) : undefined

          if (kind) {
            context.report({ node: property.key, messageId: kind })
          }
        }
      },
    }
  },
})

const returnedName = (body: ESTree.Node | null): string | undefined => {
  if (body?.type !== 'BlockStatement') {
    return undefined
  }

  const first = body.body[0]

  return first?.type === 'ReturnStatement' && first.argument?.type === 'Identifier' ? first.argument.name : undefined
}

export const noFlatMapIdentity = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'flat() in place of flatMap with a callback that returns its argument.' },
    messages: {
      identity: 'This flatMap callback returns its argument as it is: call flat() instead.',
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        const callback = node.arguments[0]

        if (
          memberName(node.callee) !== 'flatMap' ||
          (callback?.type !== 'ArrowFunctionExpression' && callback?.type !== 'FunctionExpression')
        ) {
          return
        }

        const [param] = callback.params

        if (callback.params.length !== 1 || !param) {
          return
        }

        const name = context.sourceCode.getText(param)

        const returned =
          callback.type === 'ArrowFunctionExpression' && callback.expression
            ? context.sourceCode.getText(callback.body)
            : returnedName(callback.body)

        if (returned === name) {
          context.report({ node, messageId: 'identity' })
        }
      },
    }
  },
})
