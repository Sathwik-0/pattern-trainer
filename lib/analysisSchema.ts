import { ALL_PATTERNS } from '../types'

const text = { type: 'string' }
const texts = { type: 'array', items: text }
const oneOf = (values: readonly string[]) => ({ type: 'string', enum: values })
const list = (items: object) => ({ type: 'array', items })
const object = <T extends Record<string, object>>(properties: T) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})

const difficulty = oneOf(['Easy', 'Medium', 'Hard'])

// The shape of types/AnalysisResult. Groq enforces it while generating, so the
// reply is always valid JSON with these fields.
export const ANALYSIS_SCHEMA = object({
  pattern: oneOf(ALL_PATTERNS),
  difficulty,
  why: text,
  keyIntuition: text,
  signals: texts,
  highlightedText: text,
  patternTemplate: text,
  approaches: list(object({
    name: text,
    timeComplexity: text,
    spaceComplexity: text,
    idea: text,
    whenToUse: text,
    steps: list(object({ step: { type: 'integer' }, title: text, detail: text, code: text })),
    tradeoffs: text,
  })),
  optimalApproach: text,
  similar: list(object({
    title: text,
    difficulty,
    reason: text,
    keyDifference: text,
    leetcodeNumber: { type: 'integer' },
  })),
  followUpVariants: texts,
  recruiterInsight: object({
    verdict: oneOf(['strong', 'acceptable', 'weak']),
    summary: text,
    whatInterviewerLooksFor: texts,
    commonMistakes: texts,
    optimalFollowUp: text,
    edgeCases: texts,
    interviewTip: text,
  }),
  guessExplanation: text,
})
