import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_STATE, recordAttempt, summarize, loadState, saveAttempt, type NewAttempt } from '../lib/store'
import { dailyChallenge } from '../lib/dailyChallenge'

const DAY = 86_400_000
const at = (iso: string) => new Date(iso)

const attempt = (over: Partial<NewAttempt> = {}): NewAttempt => ({
  problemText: 'two sum in a sorted array',
  correctPattern: 'Two Pointers',
  guessedPattern: 'Two Pointers',
  confidence: 50,
  isCorrect: true,
  explanation: 'sorted input',
  ...over,
})

function memoryStorage(initial?: string) {
  let value = initial ?? null
  return { getItem: () => value, setItem: (_k: string, v: string) => { value = v } }
}

test('records stats without changing the previous state', () => {
  const next = recordAttempt(EMPTY_STATE, attempt(), at('2026-12-14T10:00:00Z'))

  assert.equal(EMPTY_STATE.attempts.length, 0)
  assert.equal(next.stats['Two Pointers'].total_attempts, 1)
  assert.equal(next.stats['Two Pointers'].correct_count, 1)
})

test('counts a confusion only when the guess was wrong', () => {
  let state = recordAttempt(EMPTY_STATE, attempt(), at('2026-12-14T10:00:00Z'))
  const wrong = attempt({ guessedPattern: 'Hash Map', isCorrect: false })
  state = recordAttempt(state, wrong, at('2026-12-14T11:00:00Z'))
  state = recordAttempt(state, wrong, at('2026-12-14T12:00:00Z'))

  const { confusion } = summarize(state, at('2026-12-14T13:00:00Z'))

  assert.deepEqual(confusion, [{ correct_pattern: 'Two Pointers', guessed_pattern: 'Hash Map', count: 2 }])
})

test('extends the streak on consecutive days and resets it after a gap', () => {
  const first = at('2026-12-10T10:00:00Z')
  let state = recordAttempt(EMPTY_STATE, attempt(), first)
  state = recordAttempt(state, attempt(), first)
  state = recordAttempt(state, attempt(), new Date(first.getTime() + DAY))
  assert.equal(state.streak?.current_streak, 2)

  state = recordAttempt(state, attempt(), new Date(first.getTime() + 4 * DAY))
  assert.equal(state.streak?.current_streak, 1)
  assert.equal(state.streak?.longest_streak, 2)
})

test('queues a wrong answer for review one day later', () => {
  const now = at('2026-12-14T10:00:00Z')
  const state = recordAttempt(EMPTY_STATE, attempt({ isCorrect: false }), now)

  assert.equal(summarize(state, now).reviewQueue.length, 0)
  assert.equal(summarize(state, new Date(now.getTime() + DAY)).reviewQueue.length, 1)
})

test('starts empty when stored data is missing or corrupted', () => {
  assert.deepEqual(loadState(memoryStorage()), EMPTY_STATE)
  assert.deepEqual(loadState(memoryStorage('not json')), EMPTY_STATE)
  assert.deepEqual(loadState(memoryStorage('{"attempts":5}')), EMPTY_STATE)
})

test('saves to storage and reports a failed write', () => {
  const storage = memoryStorage()
  assert.equal(saveAttempt(attempt(), storage), true)
  assert.equal(loadState(storage).attempts.length, 1)

  const full = { getItem: () => null, setItem: () => { throw new Error('quota') } }
  assert.equal(saveAttempt(attempt(), full), false)
})

test('gives the same daily challenge all day and a different one the next day', () => {
  const morning = dailyChallenge(at('2026-12-14T01:00:00Z'))
  const night = dailyChallenge(at('2026-12-14T23:00:00Z'))
  const tomorrow = dailyChallenge(at('2026-12-15T01:00:00Z'))

  assert.deepEqual(morning, night)
  assert.equal(morning.challenge_date, '2026-12-14')
  assert.notEqual(morning.problem_text, tomorrow.problem_text)
})
