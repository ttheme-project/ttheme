import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { DRAG, History } from './history.ts'

function counter() {
  const state = { value: 0 }

  const history = new History<number>({
    take: () => state.value,
    put: (value) => {
      state.value = value
    },
    same: (one, other) => one === other,
  })

  const to = (value: number, run?: string) =>
    history.change(() => {
      state.value = value
    }, run)

  return { state, history, to }
}

test('edits of one run are one step until a pause, another run or an undo, and a held drag never pauses', () => {
  mock.timers.enable({ apis: ['Date'] })

  try {
    const { state, history, to } = counter()
    to(1, 'size')
    to(2, 'size')
    mock.timers.tick(5000)
    to(3, 'size')
    to(4, 'opacity')
    to(5, DRAG)
    mock.timers.tick(5000)
    to(6, DRAG)
    history.pause()
    to(7, DRAG)

    const back: number[] = []

    while (history.undo()) {
      back.push(state.value)
    }

    assert.deepEqual(back, [6, 4, 3, 2, 0])
  } finally {
    mock.timers.reset()
  }
})

test('an edit that changes nothing is no step, and one that does drops what could be redone', () => {
  const { state, history, to } = counter()
  to(1)
  assert.equal(to(1), false)
  history.undo()
  assert.equal(to(0), false)
  assert.equal(history.redo(), true)
  assert.equal(state.value, 1)
  history.undo()
  to(2)
  assert.equal(history.redo(), false)
})

test('undo stops at the mark it is given, fold joins the steps past it, and drop takes them back', () => {
  const { state, history, to } = counter()
  to(1)
  const mark = history.mark()
  to(2)
  to(3)
  assert.equal(history.undo(mark), true)
  assert.equal(history.undo(mark), true)
  assert.equal(history.undo(mark), false)
  assert.equal(state.value, 1)
  to(4)
  to(5)
  history.fold(mark)
  history.undo()
  assert.equal(state.value, 1)
  history.mark()
  to(6)
  history.drop(mark)
  assert.equal(state.value, 1)
  assert.equal(history.redo(), false)
  history.undo()
  assert.equal(state.value, 0)
})
