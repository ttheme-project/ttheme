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

test('a run that comes back to where it began is no step, and goes on as a new one', () => {
  const { state, history, to } = counter()
  to(1)
  to(2, DRAG)
  to(1, DRAG)
  history.undo()
  assert.equal(state.value, 0)
  to(2, DRAG)
  to(0, DRAG)
  assert.equal(history.undoable(), false)
  to(3, DRAG)
  history.undo()
  assert.equal(state.value, 0)
})

test('between a mark and its end undo and redo stay past it, fold joins the steps and drop takes them back', () => {
  const { state, history, to } = counter()
  to(1)
  history.mark()
  to(2)
  to(3)
  assert.deepEqual([history.undo(), history.undo(), history.undo()], [true, true, false])
  assert.equal(state.value, 1)
  to(4)
  to(5)
  history.fold()
  history.undo()
  assert.equal(state.value, 1)
  history.mark()
  to(6)
  history.drop()
  assert.equal(state.value, 1)
  assert.equal(history.redo(), false)
  history.undo()
  assert.equal(state.value, 0)
})

test('a mark ended with nothing changed keeps what could be redone, and cannot redo it itself', () => {
  for (const end of ['fold', 'drop'] as const) {
    const { state, history, to } = counter()
    to(1)
    history.undo()
    history.mark()
    assert.equal(history.redo(), false)
    history[end]()
    assert.equal(history.redo(), true)
    assert.equal(state.value, 1)
  }
})
