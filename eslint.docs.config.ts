import json from '@eslint/json'
import markdown from '@eslint/markdown'

const config = [
  {
    ignores: ['site/app/terminals/**', 'tests/screens/**', 'tools/oxlint/anti-slop/**'],
  },
  {
    files: ['**/*.json'],
    ignores: ['**/tsconfig.json', '**/tsconfig.*.json'],
    plugins: { json },
    language: 'json/json',
    rules: { 'json/no-duplicate-keys': 'error' },
  },
  {
    files: ['**/*.jsonc', '**/tsconfig.json', '**/tsconfig.*.json'],
    plugins: { json },
    language: 'json/jsonc',
    rules: { 'json/no-duplicate-keys': 'error' },
  },
  {
    files: ['docs/**/*.md', 'README.md', 'CONTRIBUTING.md'],
    plugins: { markdown },
    language: 'markdown/gfm',
    languageOptions: { frontmatter: 'yaml' },
    rules: {
      'markdown/heading-increment': 'error',
      'markdown/fenced-code-language': 'error',
      'markdown/no-multiple-h1': 'error',
    },
  },
]

export default config
