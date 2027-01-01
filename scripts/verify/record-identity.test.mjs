import assert from 'node:assert/strict'
import test from 'node:test'
import { recordId } from '../../src/lib/ermApiAdapter.js'

test('uses the category record ID rather than its related risk ID', () => {
  assert.equal(recordId({ riskId: 10, riskReviewId: 20 }, 'riskReviewId'), 20)
  assert.equal(recordId({ riskId: 10, riskControlId: 30 }, 'controlId'), 30)
  assert.equal(recordId({ riskId: 10, riskResponseTreatmentId: 40 }, 'riskResponseTreatmentId'), 40)
  assert.equal(recordId({ riskId: 10, assessmentId: 50 }, 'assessmentId'), 50)
  assert.equal(recordId({ riskId: 10 }, 'riskId'), 10)
})

test('handles field arrays and missing identities', () => {
  assert.equal(recordId([{ fieldName: 'id', value: 12 }], 'riskReviewId'), 12)
  assert.equal(recordId(null, 'riskReviewId'), null)
})
