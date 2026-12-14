import { NextRequest, NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { calcMasteryLevel } from '@/lib/mastery'
import { nextReviewDate } from '@/lib/spacedRepetition'

export const dynamic = 'force-dynamic'

// Supabase returns failures instead of throwing them
function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

export async function POST(req: NextRequest) {
  const supabase = getSupabase(true)
  try {
    const {
      userId,
      problemText,
      correctPattern,
      guessedPattern,
      confidence,
      isCorrect,
      signals,
      explanation,
      guessExplanation,
      similarProblems,
      difficulty,
    } = await req.json()

    const reviewAt = isCorrect === false ? nextReviewDate(0).toISOString() : null

    // Save attempt
    unwrap(await supabase.from('attempts').insert({
      user_id: userId,
      problem_text: problemText,
      correct_pattern: correctPattern,
      guessed_pattern: guessedPattern || null,
      confidence: confidence || null,
      is_correct: isCorrect ?? null,
      signals: signals || [],
      explanation,
      guess_explanation: guessExplanation || null,
      similar_problems: similarProblems || [],
      next_review_at: reviewAt,
      review_count: 0,
      difficulty: difficulty || null,
    }))

    // Upsert pattern_stats
    const existing = unwrap(await supabase
      .from('pattern_stats')
      .select('*')
      .eq('user_id', userId)
      .eq('pattern', correctPattern)
      .maybeSingle())

    const total = (existing?.total_attempts || 0) + 1
    const correct = (existing?.correct_count || 0) + (isCorrect ? 1 : 0)
    const mastery = calcMasteryLevel(total, correct)

    unwrap(await supabase.from('pattern_stats').upsert({
      user_id: userId,
      pattern: correctPattern,
      total_attempts: total,
      correct_count: correct,
      mastery_level: mastery,
      last_seen: new Date().toISOString(),
    }, { onConflict: 'user_id,pattern' }))

    // Update confusion matrix if guess was wrong
    if (guessedPattern && guessedPattern !== correctPattern) {
      const conf = unwrap(await supabase
        .from('pattern_confusion')
        .select('*')
        .eq('user_id', userId)
        .eq('correct_pattern', correctPattern)
        .eq('guessed_pattern', guessedPattern)
        .maybeSingle())

      unwrap(await supabase.from('pattern_confusion').upsert({
        user_id: userId,
        correct_pattern: correctPattern,
        guessed_pattern: guessedPattern,
        count: (conf?.count || 0) + 1,
        last_seen: new Date().toISOString(),
      }, { onConflict: 'user_id,correct_pattern,guessed_pattern' }))
    }

    // Update streak
    const today = new Date().toISOString().split('T')[0]
    const streak = unwrap(await supabase
      .from('user_streaks')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle())

    if (!streak) {
      unwrap(await supabase.from('user_streaks').insert({
        user_id: userId,
        current_streak: 1,
        longest_streak: 1,
        last_active_date: today,
      }))
    } else {
      const last = streak.last_active_date
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yStr = yesterday.toISOString().split('T')[0]

      let newStreak = streak.current_streak
      if (last === today) {
        // already active today, no change
      } else if (last === yStr) {
        newStreak += 1
      } else {
        newStreak = 1
      }

      unwrap(await supabase.from('user_streaks').update({
        current_streak: newStreak,
        longest_streak: Math.max(newStreak, streak.longest_streak),
        last_active_date: today,
        updated_at: new Date().toISOString(),
      }).eq('user_id', userId))
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Save attempt error:', err)
    const message = err instanceof Error ? err.message : 'Failed to save'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
