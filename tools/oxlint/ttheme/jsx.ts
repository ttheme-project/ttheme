import { defineRule, type ESTree } from '@oxlint/plugins'

const LIST_CONTAINERS = new Set(['ul', 'ol', 'menu'])

const NAMED_IMAGE_ROLES = new Set(['img', 'image', 'graphics-document', 'graphics-symbol'])

const ARIA_ROLES = new Set([
  'alert',
  'alertdialog',
  'application',
  'article',
  'banner',
  'blockquote',
  'button',
  'caption',
  'cell',
  'checkbox',
  'code',
  'columnheader',
  'combobox',
  'command',
  'comment',
  'complementary',
  'composite',
  'contentinfo',
  'definition',
  'deletion',
  'dialog',
  'directory',
  'document',
  'emphasis',
  'feed',
  'figure',
  'form',
  'generic',
  'graphics-document',
  'graphics-object',
  'graphics-symbol',
  'grid',
  'gridcell',
  'group',
  'heading',
  'image',
  'img',
  'input',
  'insertion',
  'landmark',
  'link',
  'list',
  'listbox',
  'listitem',
  'log',
  'main',
  'mark',
  'marquee',
  'math',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'meter',
  'navigation',
  'none',
  'note',
  'option',
  'paragraph',
  'presentation',
  'progressbar',
  'radio',
  'radiogroup',
  'range',
  'region',
  'roletype',
  'row',
  'rowgroup',
  'rowheader',
  'scrollbar',
  'search',
  'searchbox',
  'section',
  'sectionhead',
  'select',
  'separator',
  'slider',
  'spinbutton',
  'status',
  'strong',
  'structure',
  'subscript',
  'suggestion',
  'superscript',
  'switch',
  'tab',
  'table',
  'tablist',
  'tabpanel',
  'term',
  'textbox',
  'time',
  'timer',
  'toolbar',
  'tooltip',
  'tree',
  'treegrid',
  'treeitem',
  'widget',
  'window',
])

const PASS_THROUGH = new Set([
  'JSXFragment',
  'LogicalExpression',
  'ArrayExpression',
  'ArrowFunctionExpression',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
])

const CALLBACK_RESULTS = new Set(['map', 'flatMap'])

const ALIGNED_ELEMENTS = [
  'caption',
  'col',
  'div',
  'embed',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'iframe',
  'img',
  'input',
  'legend',
  'object',
  'p',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'tr',
]

const TABLE_PARTS = ['col', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr']

const EMBEDDED = ['embed', 'iframe', 'img', 'input', 'object']

const DATAFLD = [
  'a',
  'button',
  'div',
  'fieldset',
  'frame',
  'iframe',
  'img',
  'input',
  'label',
  'legend',
  'marquee',
  'object',
  'select',
  'span',
  'textarea',
]

const DATAFORMATAS = [
  'button',
  'div',
  'input',
  'label',
  'legend',
  'marquee',
  'object',
  'option',
  'select',
  'span',
  'table',
]

const DATASRC = [
  'a',
  'button',
  'div',
  'frame',
  'iframe',
  'img',
  'input',
  'label',
  'legend',
  'marquee',
  'object',
  'option',
  'select',
  'span',
  'table',
  'textarea',
]

const ALL = '*'

const OBSOLETE = new Map<string, readonly string[]>([
  ['abbr', ['td']],
  ['accept', ['form']],
  ['align', ALIGNED_ELEMENTS],
  ['alink', ['body']],
  ['allowTransparency', ['iframe']],
  ['allowtransparency', ['iframe']],
  ['archive', ['object']],
  ['axis', ['td', 'th']],
  ['background', ['body', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr']],
  ['bgcolor', ['body', 'table', 'td', 'th', 'tr']],
  ['border', ['img', 'input', 'object', 'table']],
  ['bordercolor', ['table']],
  ['bottommargin', ['body']],
  ['cellPadding', ['table']],
  ['cellSpacing', ['table']],
  ['cellpadding', ['table']],
  ['cellspacing', ['table']],
  ['char', TABLE_PARTS],
  ['charSet', ['a', 'link', 'script']],
  ['charoff', TABLE_PARTS],
  ['charset', ['a', 'link', 'script']],
  ['classID', ['object']],
  ['classid', ['object']],
  ['clear', ['br']],
  ['code', ['object']],
  ['codebase', ['object']],
  ['codetype', ['object']],
  ['color', ['hr']],
  ['compact', ['dl', 'menu', 'ol', 'ul']],
  ['contextMenu', [ALL]],
  ['contextmenu', [ALL]],
  ['coords', ['a']],
  ['datafld', DATAFLD],
  ['dataformatas', DATAFORMATAS],
  ['datapagesize', ['table']],
  ['datasrc', DATASRC],
  ['declare', ['object']],
  ['dropzone', [ALL]],
  ['event', ['script']],
  ['for', ['script']],
  ['frame', ['table']],
  ['frameBorder', ['iframe']],
  ['frameborder', ['iframe']],
  ['framespacing', ['iframe']],
  ['height', ['table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr']],
  ['hrefLang', ['area']],
  ['hreflang', ['area']],
  ['hspace', EMBEDDED],
  ['htmlFor', ['script']],
  ['ismap', ['input']],
  ['label', ['menu']],
  ['language', ['script']],
  ['leftmargin', ['body']],
  ['link', ['body']],
  ['longdesc', ['iframe', 'img']],
  ['lowsrc', ['img']],
  ['manifest', ['html']],
  ['marginHeight', ['body', 'iframe']],
  ['marginWidth', ['body', 'iframe']],
  ['marginheight', ['body', 'iframe']],
  ['marginwidth', ['body', 'iframe']],
  ['methods', ['a', 'link']],
  ['name', ['a', 'embed', 'img', 'option']],
  ['nohref', ['area']],
  ['noshade', ['hr']],
  ['nowrap', ['td', 'th']],
  ['onshow', [ALL]],
  ['profile', ['head']],
  ['rev', ['a', 'link']],
  ['rightmargin', ['body']],
  ['rules', ['table']],
  ['scheme', ['meta']],
  ['scope', ['td']],
  ['scrolling', ['iframe']],
  ['shape', ['a']],
  ['size', ['hr']],
  ['standby', ['object']],
  ['summary', ['table']],
  ['target', ['link']],
  ['text', ['body']],
  ['topmargin', ['body']],
  ['type', ['area', 'li', 'menu', 'style', 'ul']],
  ['typemustmatch', ['object']],
  ['urn', ['a', 'link']],
  ['useMap', ['input', 'object']],
  ['usemap', ['input', 'object']],
  ['valign', TABLE_PARTS],
  ['version', ['html']],
  ['vlink', ['body']],
  ['vspace', EMBEDDED],
  ['width', ['col', 'hr', 'pre', 'table', 'td', 'th']],
])

const unrendered = (attribute: ESTree.JSXAttribute) => {
  const value = attribute.value

  if (value?.type !== 'JSXExpressionContainer') {
    return false
  }

  const expression = value.expression

  return (
    (expression.type === 'Literal' && (expression.value === false || expression.value === null)) ||
    (expression.type === 'Identifier' && expression.name === 'undefined')
  )
}

const htmlName = (name: ESTree.Node): string | undefined =>
  name.type === 'JSXIdentifier' && /^[a-z]/.test(name.name) ? name.name : undefined

const attributeOf = (element: ESTree.JSXOpeningElement, name: string) =>
  element.attributes.find(
    (attribute): attribute is ESTree.JSXAttribute =>
      attribute.type === 'JSXAttribute' && attribute.name.type === 'JSXIdentifier' && attribute.name.name === name,
  )

function staticValue(attribute: ESTree.JSXAttribute | undefined): string | undefined {
  const value = attribute?.value

  if (!value) {
    return undefined
  }

  if (value.type === 'Literal') {
    return String(value.value)
  }

  if (value.type !== 'JSXExpressionContainer') {
    return undefined
  }

  const expression = value.expression

  if (expression.type === 'Literal') {
    return String(expression.value)
  }

  if (expression.type === 'TemplateLiteral' && expression.expressions.length === 0) {
    return expression.quasis[0]?.value.cooked ?? undefined
  }

  return undefined
}

const titled = (children: ESTree.JSXElement['children']) => {
  const second = children[1]

  return (
    second?.type === 'JSXElement' &&
    second.openingElement.name.type === 'JSXIdentifier' &&
    second.openingElement.name.name === 'title' &&
    second.children.length > 0
  )
}

const labelledByChild = (label: string | undefined, children: ESTree.JSXElement['children']) =>
  label !== undefined &&
  children.some(
    (child) => child.type === 'JSXElement' && staticValue(attributeOf(child.openingElement, 'id')) === label,
  )

const roleOf = (element: ESTree.JSXOpeningElement) =>
  (staticValue(attributeOf(element, 'role')) ?? '').split(/\s+/).find((role) => ARIA_ROLES.has(role)) ??
  'graphics-document'

export const noSvgWithoutTitle = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'An svg has a title, or a label where its role asks for a name.' },
    messages: {
      title:
        'This svg has no text alternative: give it a <title> as its first child, or role="img" with aria-label or aria-labelledby.',
    },
  },
  createOnce(context) {
    return {
      JSXElement(node) {
        const opening = node.openingElement

        if (opening.selfClosing || opening.name.type !== 'JSXIdentifier' || opening.name.name !== 'svg') {
          return
        }

        const hidden = attributeOf(opening, 'aria-hidden')

        if (hidden && (!hidden.value || staticValue(hidden) === 'true')) {
          return
        }

        if (titled(node.children) || !NAMED_IMAGE_ROLES.has(roleOf(opening))) {
          return
        }

        if (
          attributeOf(opening, 'aria-label') ||
          labelledByChild(staticValue(attributeOf(opening, 'aria-labelledby')), node.children)
        ) {
          return
        }

        context.report({ node: opening, messageId: 'title' })
      },
    }
  },
})

const suspicious = (children: ESTree.JSXElement['children']) =>
  children.find((child) => child.type === 'JSXText' && /^;[\r\n]/.test(child.raw ?? child.value))

export const noSuspiciousSemicolonInJsx = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'No semicolon right after a JSX element, left by a typo or a refactor.' },
    messages: {
      semicolon: 'This semicolon after a JSX element is rendered as text: remove it, or move it inside an element.',
    },
  },
  createOnce(context) {
    return {
      JSXElement(node) {
        const found = suspicious(node.children)

        if (found) {
          context.report({ node: found, messageId: 'semicolon' })
        }
      },
      JSXFragment(node) {
        const found = suspicious(node.children)

        if (found) {
          context.report({ node: found, messageId: 'semicolon' })
        }
      },
    }
  },
})

const functionBody = (node: ESTree.Node) => {
  const owner = node.parent

  return (
    node.type === 'BlockStatement' &&
    (owner?.type === 'FunctionDeclaration' ||
      owner?.type === 'FunctionExpression' ||
      owner?.type === 'ArrowFunctionExpression') &&
    owner.body === node
  )
}

const returnsCallbacks = (call: ESTree.CallExpression) => {
  const callee = call.callee

  if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
    return false
  }

  if (CALLBACK_RESULTS.has(callee.property.name)) {
    return true
  }

  return callee.property.name === 'from' && callee.object.type === 'Identifier' && callee.object.name === 'Array'
}

function renderedParent(element: ESTree.Node): ESTree.JSXElement | undefined {
  let current: ESTree.Node = element

  for (;;) {
    const parent: ESTree.Node | null = current.parent

    if (!parent) {
      return undefined
    }

    if (parent.type === 'JSXElement') {
      return parent
    }

    if (parent.type === 'JSXExpressionContainer') {
      const owner = parent.parent

      if (owner?.type !== 'JSXElement' && owner?.type !== 'JSXFragment') {
        return undefined
      }

      current = parent
    } else if (PASS_THROUGH.has(parent.type)) {
      current = parent
    } else if (parent.type === 'ConditionalExpression') {
      if (parent.test === current) {
        return undefined
      }

      current = parent
    } else if (parent.type === 'ReturnStatement') {
      let body: ESTree.Node | null = parent.parent

      while (body && !functionBody(body)) {
        body = body.parent
      }

      if (!body?.parent) {
        return undefined
      }

      current = body.parent
    } else if (parent.type === 'CallExpression' && parent.callee !== current) {
      if (
        (current.type !== 'ArrowFunctionExpression' && current.type !== 'FunctionExpression') ||
        !returnsCallbacks(parent)
      ) {
        return undefined
      }

      current = parent
    } else {
      return undefined
    }
  }
}

export const noMisplacedListElements = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'An <li> rendered into an HTML element sits in <ul>, <ol> or <menu>.' },
    messages: {
      list: 'This <li> is outside a list container: make it a direct child of <ul>, <ol> or <menu>.',
    },
  },
  createOnce(context) {
    return {
      JSXElement(node) {
        if (htmlName(node.openingElement.name) !== 'li') {
          return
        }

        const parent = renderedParent(node)
        const name = parent ? htmlName(parent.openingElement.name) : undefined

        if (name !== undefined && !LIST_CONTAINERS.has(name)) {
          context.report({ node: node.openingElement, messageId: 'list' })
        }
      },
    }
  },
})

function insideSvg(element: ESTree.JSXElement): boolean {
  let ancestor: ESTree.Node | null = element.parent

  while (ancestor) {
    if (ancestor.type === 'JSXElement' && ancestor.openingElement.name.type === 'JSXIdentifier') {
      const name = ancestor.openingElement.name.name

      if (name === 'svg' || name === 'foreignObject') {
        return name === 'svg'
      }
    }

    ancestor = ancestor.parent
  }

  return false
}

export const noObsoleteAttributes = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'No attribute the HTML specification marks obsolete on the element it sits on.' },
    messages: {
      obsolete:
        'The {{attribute}} attribute on <{{element}}> is obsolete: browsers might ignore it or treat it differently, so use CSS or its modern replacement.',
    },
  },
  createOnce(context) {
    return {
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier') {
          return
        }

        const elements = OBSOLETE.get(node.name.name)
        const opening = node.parent

        if (!elements || opening.type !== 'JSXOpeningElement') {
          return
        }

        const element = htmlName(opening.name)

        if (element === undefined || !(elements.includes(ALL) || elements.includes(element))) {
          return
        }

        if (unrendered(node)) {
          return
        }

        if (opening.parent.type === 'JSXElement' && insideSvg(opening.parent)) {
          return
        }

        context.report({ node, messageId: 'obsolete', data: { attribute: node.name.name, element } })
      },
    }
  },
})

const ABSTRACT_ROLES = new Set([
  'command',
  'composite',
  'input',
  'landmark',
  'range',
  'roletype',
  'section',
  'sectionhead',
  'select',
  'structure',
  'widget',
  'window',
])

const FOCUSED_ROLES = new Set([
  'button',
  'checkbox',
  'columnheader',
  'combobox',
  'gridcell',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'row',
  'rowheader',
  'scrollbar',
  'searchbox',
  'slider',
  'switch',
  'tab',
  'textbox',
  'treeitem',
])

const INTERACTIVE_IMPLICIT = new Set([
  'button',
  'checkbox',
  'columnheader',
  'combobox',
  'link',
  'listbox',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'row',
  'rowheader',
  'searchbox',
  'separator',
  'slider',
  'spinbutton',
  'textbox',
])

const CONCEPTLESS = new Set([
  'body',
  'br',
  'details',
  'dir',
  'frame',
  'iframe',
  'label',
  'mark',
  'marquee',
  'menu',
  'meter',
  'optgroup',
  'pre',
  'progress',
  'ruby',
])

const FIXED_ROLES = new Map([
  ['article', 'article'],
  ['aside', 'complementary'],
  ['blockquote', 'blockquote'],
  ['button', 'button'],
  ['caption', 'caption'],
  ['figcaption', 'caption'],
  ['legend', 'caption'],
  ['code', 'code'],
  ['datalist', 'listbox'],
  ['del', 'deletion'],
  ['s', 'deletion'],
  ['dd', 'definition'],
  ['dt', 'term'],
  ['dfn', 'term'],
  ['mark', 'mark'],
  ['dialog', 'dialog'],
  ['em', 'emphasis'],
  ['figure', 'figure'],
  ['form', 'form'],
  ['hr', 'separator'],
  ['html', 'document'],
  ['ins', 'insertion'],
  ['main', 'main'],
  ['marquee', 'marquee'],
  ['math', 'math'],
  ['menu', 'list'],
  ['meter', 'meter'],
  ['nav', 'navigation'],
  ['ul', 'list'],
  ['ol', 'list'],
  ['li', 'listitem'],
  ['option', 'option'],
  ['hgroup', 'group'],
  ['optgroup', 'group'],
  ['output', 'status'],
  ['p', 'paragraph'],
  ['progress', 'progressbar'],
  ['search', 'search'],
  ['strong', 'strong'],
  ['sub', 'subscript'],
  ['sup', 'superscript'],
  ['svg', 'graphics-document'],
  ['table', 'table'],
  ['textarea', 'textbox'],
  ['tr', 'row'],
  ['td', 'cell'],
  ['time', 'time'],
  ['address', 'group'],
  ['details', 'group'],
  ['fieldset', 'group'],
  ['h1', 'heading'],
  ['h2', 'heading'],
  ['h3', 'heading'],
  ['h4', 'heading'],
  ['h5', 'heading'],
  ['h6', 'heading'],
  ['tbody', 'rowgroup'],
  ['tfoot', 'rowgroup'],
  ['thead', 'rowgroup'],
  ['b', 'generic'],
  ['bdi', 'generic'],
  ['bdo', 'generic'],
  ['body', 'generic'],
  ['data', 'generic'],
  ['div', 'generic'],
  ['i', 'generic'],
  ['q', 'generic'],
  ['samp', 'generic'],
  ['small', 'generic'],
  ['span', 'generic'],
  ['u', 'generic'],
  ['pre', 'generic'],
  ['header', 'generic'],
  ['footer', 'generic'],
])

const ROLELESS_INPUTS = new Set([
  'color',
  'date',
  'datetime-local',
  'file',
  'hidden',
  'month',
  'password',
  'time',
  'week',
])

const INPUT_ROLES = new Map([
  ['checkbox', 'checkbox'],
  ['number', 'spinbutton'],
  ['radio', 'radio'],
  ['range', 'slider'],
  ['button', 'button'],
  ['image', 'button'],
  ['reset', 'button'],
  ['submit', 'button'],
])

const has = (element: ESTree.JSXOpeningElement, name: string) => attributeOf(element, name) !== undefined

const named = (element: ESTree.JSXOpeningElement) =>
  has(element, 'aria-labelledby') || has(element, 'aria-label') || has(element, 'title')

function inputRole(element: ESTree.JSXOpeningElement): string | undefined {
  const type = staticValue(attributeOf(element, 'type'))

  if (type !== undefined && ROLELESS_INPUTS.has(type)) {
    return undefined
  }

  const fixed = type === undefined ? undefined : INPUT_ROLES.get(type)

  if (fixed) {
    return fixed
  }

  if (type === 'search') {
    return has(element, 'list') ? 'combobox' : 'searchbox'
  }

  return has(element, 'list') ? 'combobox' : 'textbox'
}

function imageRole(element: ESTree.JSXOpeningElement): string {
  const alt = attributeOf(element, 'alt')

  if (!alt) {
    return 'img'
  }

  return (staticValue(alt) ?? '').trim() !== '' || named(element) ? 'img' : 'presentation'
}

function implicitRole(name: string, element: ESTree.JSXOpeningElement): string | undefined {
  switch (name) {
    case 'input':
      return inputRole(element)
    case 'a':
    case 'area':
    case 'link':
      return has(element, 'href') ? 'link' : 'generic'
    case 'img':
      return imageRole(element)
    case 'section':
      return named(element) ? 'region' : 'generic'
    case 'th':
      return staticValue(attributeOf(element, 'scope')) === 'col' ? 'columnheader' : 'rowheader'
    case 'select': {
      const size = Number.parseInt(staticValue(attributeOf(element, 'size')) ?? '0', 10)

      return !has(element, 'multiple') && size <= 1 ? 'combobox' : 'listbox'
    }

    case 'menuitem': {
      const type = staticValue(attributeOf(element, 'type'))

      return type === 'checkbox' ? 'menuitemcheckbox' : type === 'radio' ? 'menuitemradio' : 'menuitem'
    }

    default:
      return FIXED_ROLES.get(name)
  }
}

function noninteractive(name: string, element: ESTree.JSXOpeningElement): boolean {
  if (name === 'header' || name === 'a' || name === 'area') {
    return false
  }

  if (name === 'svg' || CONCEPTLESS.has(name)) {
    return true
  }

  if (name === 'input') {
    return staticValue(attributeOf(element, 'type')) === 'hidden'
  }

  const role = implicitRole(name, element)

  return role !== undefined && !INTERACTIVE_IMPLICIT.has(role) && role !== 'toolbar'
}

const explicitRole = (element: ESTree.JSXOpeningElement) =>
  (staticValue(attributeOf(element, 'role')) ?? '')
    .split(/\s+/)
    .find((role) => ARIA_ROLES.has(role) && !ABSTRACT_ROLES.has(role))

export const useFocusableInteractive = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'An element given an interactive role can take focus.' },
    messages: {
      focus:
        'This element has an interactive role but cannot take focus, so a keyboard never reaches it: give it a tabindex, or use the HTML element that role stands for.',
    },
  },
  createOnce(context) {
    return {
      JSXOpeningElement(node) {
        const name = htmlName(node.name)

        if (name === undefined || !noninteractive(name, node)) {
          return
        }

        const role = explicitRole(node)

        if (role !== undefined && FOCUSED_ROLES.has(role) && !has(node, 'tabindex') && !has(node, 'tabIndex')) {
          context.report({ node, messageId: 'focus' })
        }
      },
    }
  },
})
