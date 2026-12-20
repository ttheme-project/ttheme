import { defineRule, eslintCompatPlugin } from '@oxlint/plugins'
import {
  noAssignInExpressions,
  noDynamicNamespaceImportAccess,
  noFlatMapIdentity,
  noImplicitAnyLet,
  noShadowRestrictedNames,
  noStringCaseMismatch,
  noThisInStatic,
  noUselessContinue,
  noUselessStringRaw,
  noVoidTypeReturn,
  useSimpleNumberKeys,
} from './code.ts'
import {
  noMisplacedListElements,
  noObsoleteAttributes,
  noSuspiciousSemicolonInJsx,
  noSvgWithoutTitle,
  useFocusableInteractive,
} from './jsx.ts'

const DIRECTIVE = /^[*\s]*(?:oxlint-disable|oxlint-enable|eslint-disable|eslint-enable|@ts-expect-error|<reference\b)/

const WIDTH_PACKAGES = new Set(['fast-string-width', 'string-width'])

const ownFile = (context: { physicalFilename: string }, path: string) =>
  context.physicalFilename.replaceAll('\\', '/').endsWith(`/${path}`)

const testFile = (context: { physicalFilename: string }) => /\.test\.tsx?$/.test(context.physicalFilename)

const noComments = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'First-party code carries no comments.' },
    messages: {
      comment:
        'First-party code carries no comments: name things so the code says what it does, and put why in the commit body.',
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type !== 'Shebang' && !DIRECTIVE.test(comment.value)) {
            context.report({ node: comment, messageId: 'comment' })
          }
        }
      },
    }
  },
})

const packageRoot = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Only src/root.ts reaches the package root through import.meta.dirname.' },
    messages: {
      dirname:
        '`import.meta.dirname` moves with the file that reads it: join from `ROOT` (src/root.ts), the one file that reaches the package root through it.',
    },
  },
  createOnce(context) {
    return {
      MemberExpression(node) {
        if (
          node.object.type === 'MetaProperty' &&
          node.object.meta.name === 'import' &&
          node.property.type === 'Identifier' &&
          node.property.name === 'dirname' &&
          !ownFile(context, 'src/root.ts')
        ) {
          context.report({ node, messageId: 'dirname' })
        }
      },
    }
  },
})

const oneWidth = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Every width goes through cells in src/core/text.ts.' },
    messages: {
      width:
        'Measure a width with `cells` (src/core/text.ts), which splits text the way a terminal draws it, never with the string-width package itself.',
    },
  },
  createOnce(context) {
    return {
      ImportDeclaration(node) {
        if (
          WIDTH_PACKAGES.has(String(node.source.value)) &&
          !ownFile(context, 'src/core/text.ts') &&
          !testFile(context)
        ) {
          context.report({ node, messageId: 'width' })
        }
      },
    }
  },
})

const KEY_HOMES = ['src/tui/kit/', 'src/tui/keys.ts', 'src/tui/field.ts']

const keyHome = (context: { physicalFilename: string }) => {
  const file = context.physicalFilename.replaceAll('\\', '/')

  return KEY_HOMES.some((home) => file.includes(`/${home}`))
}

interface Tested {
  type: string
  operator?: string
  left?: Tested
  right?: Tested
  name?: string
  raw?: string
}

const namedKey = (node: Tested | undefined) => node?.type === 'Identifier' && node.name === 'key'

const literal = (node: Tested | undefined) => node?.type === 'Literal' && /^['"]/.test(node.raw ?? '')

function testsKey(node: Tested | undefined): boolean {
  if (!node) {
    return false
  }

  if (node.type === 'LogicalExpression') {
    return testsKey(node.left) || testsKey(node.right)
  }

  return (
    node.type === 'BinaryExpression' &&
    (node.operator === '===' || node.operator === '!==') &&
    ((namedKey(node.left) && literal(node.right)) || (literal(node.left) && namedKey(node.right)))
  )
}

const oneKey = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Keys reach a screen through the Action list of the component that owns them.' },
    messages: {
      chain:
        'Bind these keys as Actions on the component that owns them (src/tui/kit/action.ts) and dispatch them: an if/else or switch on `key` hides them from the snapshot, `mise run tui`, `mise run look` and the agents that read them.',
    },
  },
  createOnce(context) {
    return {
      IfStatement(node) {
        const alternate = node.alternate as { type: string; test?: Tested } | null

        if (
          !keyHome(context) &&
          !testFile(context) &&
          testsKey(node.test as Tested) &&
          alternate?.type === 'IfStatement' &&
          testsKey(alternate.test)
        ) {
          context.report({ node, messageId: 'chain' })
        }
      },
      SwitchStatement(node) {
        const cases = node.cases.filter((one) => literal(one.test as Tested | undefined))

        if (!keyHome(context) && !testFile(context) && namedKey(node.discriminant as Tested) && cases.length > 1) {
          context.report({ node, messageId: 'chain' })
        }
      },
    }
  },
})

export default eslintCompatPlugin({
  meta: { name: 'ttheme' },
  rules: {
    'no-comments': noComments,
    'package-root': packageRoot,
    'one-width': oneWidth,
    'one-key': oneKey,
    'no-implicit-any-let': noImplicitAnyLet,
    'no-this-in-static': noThisInStatic,
    'no-useless-continue': noUselessContinue,
    'no-useless-string-raw': noUselessStringRaw,
    'no-string-case-mismatch': noStringCaseMismatch,
    'no-dynamic-namespace-import-access': noDynamicNamespaceImportAccess,
    'use-simple-number-keys': useSimpleNumberKeys,
    'no-flat-map-identity': noFlatMapIdentity,
    'no-svg-without-title': noSvgWithoutTitle,
    'no-suspicious-semicolon-in-jsx': noSuspiciousSemicolonInJsx,
    'no-misplaced-list-elements': noMisplacedListElements,
    'no-obsolete-attributes': noObsoleteAttributes,
    'no-void-type-return': noVoidTypeReturn,
    'no-assign-in-expressions': noAssignInExpressions,
    'no-shadow-restricted-names': noShadowRestrictedNames,
    'use-focusable-interactive': useFocusableInteractive,
  },
})
