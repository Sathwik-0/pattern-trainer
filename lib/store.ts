import type { Attempt, ConfusionEntry, PatternStat } from '../types'
import { calcMasteryLevel } from './mastery'
import { nextReviewDate } from './spacedRepetition'

const STORAGE_KEY = 'pt_data_v1'
const MAX_ATTEMPTS = 500
const DAY_MS = 86_400_000

export interface Streak {
  current_streak: number
  longest_streak: number
  last_active_date: string
}

export interface State {
  attempts: Attempt[]
  stats: Record<string, PatternStat>
  confusion: Record<string, ConfusionEntry>
  streak: Streak | null
}

export interface NewAttempt {
  problemText: string
  correctPattern: string
  guessedPattern: string | null
  confidence: number | null
  isCorrect: boolean | null
  explanation: string
}

type ReadWrite = Pick<Storage, 'getItem' | 'setItem'>

export const EMPTY_STATE: State = { attempts: [], stats: {}, confusion: {}, streak: null }

const dateKey = (d: Date) => d.toISOString().split('T')[0]

function nextStreak(streak: Streak | null, now: Date): Streak {
  const today = dateKey(now)
  if (streak?.last_active_date === today) return streak
  const continues = streak?.last_active_date === dateKey(new Date(now.getTime() - DAY_MS))
  const current = continues ? streak!.current_streak + 1 : 1
  return {
    current_streak: current,
    longest_streak: Math.max(current, streak?.longest_streak ?? 0),
    last_active_date: today,
  }
}

function nextStat(stat: PatternStat | undefined, input: NewAttempt, now: Date): PatternStat {
  const total = (stat?.total_attempts ?? 0) + 1
  const correct = (stat?.correct_count ?? 0) + (input.isCorrect ? 1 : 0)
  return {
    pattern: input.correctPattern,
    total_attempts: total,
    correct_count: correct,
    mastery_level: calcMasteryLevel(total, correct),
    last_seen: now.toISOString(),
  }
}

function nextConfusion(confusion: State['confusion'], input: NewAttempt): State['confusion'] {
  const { correctPattern, guessedPattern } = input
  if (!guessedPattern || guessedPattern === correctPattern) return confusion
  const key = `${correctPattern}|${guessedPattern}`
  return {
    ...confusion,
    [key]: {
      correct_pattern: correctPattern,
      guessed_pattern: guessedPattern,
      count: (confusion[key]?.count ?? 0) + 1,
    },
  }
}

export function recordAttempt(state: State, input: NewAttempt, now: Date = new Date()): State {
  const attempt: Attempt = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    problem_text: input.problemText,
    correct_pattern: input.correctPattern,
    guessed_pattern: input.guessedPattern,
    confidence: input.confidence,
    is_correct: input.isCorrect,
    explanation: input.explanation,
    created_at: now.toISOString(),
    next_review_at: input.isCorrect === false ? nextReviewDate(0, now).toISOString() : null,
    review_count: 0,
  }
  return {
    attempts: [...state.attempts, attempt].slice(-MAX_ATTEMPTS),
    stats: {
      ...state.stats,
      [input.correctPattern]: nextStat(state.stats[input.correctPattern], input, now),
    },
    confusion: nextConfusion(state.confusion, input),
    streak: nextStreak(state.streak, now),
  }
}

export function summarize(state: State, now: Date = new Date()) {
  return {
    stats: Object.values(state.stats).sort((a, b) => b.total_attempts - a.total_attempts),
    confusion: Object.values(state.confusion).sort((a, b) => b.count - a.count).slice(0, 10),
    streak: state.streak,
    reviewQueue: state.attempts
      .filter(a => a.is_correct === false && a.next_review_at !== null && new Date(a.next_review_at) <= now)
      .sort((a, b) => a.next_review_at!.localeCompare(b.next_review_at!))
      .slice(0, 5),
  }
}

const isObject = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v)

export function loadState(storage: ReadWrite = window.localStorage): State {
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null')
    const isValid = Array.isArray(saved?.attempts) && isObject(saved.stats) && isObject(saved.confusion)
    return isValid ? saved : EMPTY_STATE
  } catch {
    return EMPTY_STATE
  }
}

// Returns false when the browser refuses the write (storage full or blocked)
export function saveAttempt(input: NewAttempt, storage?: ReadWrite): boolean {
  try {
    const target = storage ?? window.localStorage
    target.setItem(STORAGE_KEY, JSON.stringify(recordAttempt(loadState(target), input)))
    return true
  } catch {
    return false
  }
}
