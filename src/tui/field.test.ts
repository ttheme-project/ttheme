import assert from 'node:assert/strict'
import { test } from 'node:test'
import { characters } from '../core/text.ts'
import { edit, Field } from './field.ts'

test('a C1 control is no character a field takes, typed or pasted', () => {
  assert.equal(edit('ab', '\x85'), undefined)
  assert.equal(edit('ab', '\x9f'), undefined)
  assert.equal(edit('ab', '\xa0'), 'ab\xa0')
  const field = new Field('a')
  field.paste('b\x9bc\x80d')
  assert.equal(field.value, 'abcd')
})

test('a bidi control is no character a field takes, typed or pasted', () => {
  assert.equal(edit('ab', '‮'), undefined)
  assert.equal(edit('ab', '‎'), undefined)
  const field = new Field('a')
  field.paste('b⁧c‏d')
  assert.equal(field.value, 'abcd')
})

test('a paste stops at 1024 characters, so a stray megabyte does not slow every key after it', () => {
  const field = new Field('a')
  field.paste('한'.repeat(5000))
  assert.equal(characters(field.value).length, 1024)
  field.paste('more')
  assert.equal(characters(field.value).length, 1024)
})

test('a paste that reaches the limit keeps a character made of several code points whole', () => {
  const field = new Field('x'.repeat(1023))
  field.paste('👨‍👩‍👧é')
  assert.equal(field.value.slice(1023), '👨‍👩‍👧')
})
