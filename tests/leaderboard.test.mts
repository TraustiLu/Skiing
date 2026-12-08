import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoCompetition, rankCompetition } from '../src/leaderboard.ts'

test('trip totals add a skier’s daily distance and peaks retain the highest measurement', () => {
  const [distanceLeader] = rankCompetition(demoCompetition, 'distance')
  assert.deepEqual(distanceLeader, { skierId: 'emma', score: 80.1, rank: 1 })
  const [heartRateLeader] = rankCompetition(demoCompetition, 'heartRate')
  assert.deepEqual(heartRateLeader, { skierId: 'maya', score: 170, rank: 1 })
})

test('ties share a rank and the next rank accounts for both tied skiers', () => {
  const rankings = rankCompetition(demoCompetition, 'speed')
  assert.deepEqual(rankings.slice(0, 3).map(({ rank, score }) => ({ rank, score })), [
    { rank: 1, score: 56.9 }, { rank: 1, score: 56.9 }, { rank: 3, score: 51.4 },
  ])
})

test('the selected date limits results and missing sleep scores stay unranked', () => {
  const rankings = rankCompetition(demoCompetition, 'sleep', '2026-01-24')
  assert.deepEqual(rankings[0], { skierId: 'emma', score: 89, rank: 1 })
  assert.ok(!rankings.some(({ skierId }) => skierId === 'leo'))
  assert.deepEqual(rankCompetition(demoCompetition, 'sleep', '2026-01-27'), [])
})
