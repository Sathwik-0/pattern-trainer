import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ANALYSIS_SCHEMA } from '../lib/analysisSchema'
import { ALL_PATTERNS } from '../types'

// Groq strict mode rejects a schema unless every object is closed and fully required
function checkStrict(node: any, path: string) {
  if (node.type === 'object') {
    assert.equal(node.additionalProperties, false, path)
    assert.deepEqual(node.required, Object.keys(node.properties), path)
    for (const [key, child] of Object.entries(node.properties)) checkStrict(child, `${path}.${key}`)
  }
  if (node.type === 'array') checkStrict(node.items, `${path}[]`)
}

test('meets the strict mode rules at every level', () => {
  checkStrict(ANALYSIS_SCHEMA, 'root')
})

test('asks for every field the result screen reads', () => {
  assert.deepEqual(Object.keys(ANALYSIS_SCHEMA.properties).sort(), [
    'approaches', 'difficulty', 'followUpVariants', 'guessExplanation', 'highlightedText',
    'keyIntuition', 'optimalApproach', 'pattern', 'patternTemplate', 'recruiterInsight',
    'signals', 'similar', 'why',
  ])
})

test('only allows patterns the app knows', () => {
  assert.deepEqual(ANALYSIS_SCHEMA.properties.pattern.enum, ALL_PATTERNS)
})
