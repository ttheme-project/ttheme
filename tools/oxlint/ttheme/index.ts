import { defineRule, eslintCompatPlugin } from '@oxlint/plugins'

const DIRECTIVE =
  /^[*\s]*(?:oxlint-disable|oxlint-enable|eslint-disable|eslint-enable|biome-ignore|@ts-expect-error|<reference\b)/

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

export default eslintCompatPlugin({
  meta: { name: 'ttheme' },
  rules: {
    'no-comments': noComments,
    'package-root': packageRoot,
    'one-width': oneWidth,
  },
})
