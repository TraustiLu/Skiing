import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findLiftStatus, parseLiftReport } from '../src/liftStatus.ts'

const now = Date.parse('2026-12-08T12:00:00+01:00')
const fetched = '2026-12-08T09:40:00+01:00'
const checkedAt = Date.parse(fetched)

test('lift statuses match normalized names and lift types', () => {
  const tignes = parseLiftReport({ id: 'tignes', fetched_at: fetched, lifts: [
    { name: 'TSD  DES LANCHES', type: 'chairlift', status: 'open' },
    { name: 'TC DE TOVIERE', type: 'gondola', status: 'preparation' },
    { name: 'TSD DU BOLLIN', type: 'chairlift', status: 'open' },
  ] }, 'tignes')!
  const val = parseLiftReport({ id: 'val-d-isere', fetched_at: fetched, lifts: [
    { name: 'TK LANCHES', type: 'drag_lift', status: 'closed' },
    { name: 'TSD MARMOTTES', type: 'chairlift', status: 'open' },
  ] }, 'val-d-isere')!
  assert.deepEqual(findLiftStatus({ name: 'Lanches', kind: 'chair_lift' }, [tignes, val], now), { status: 'open', checkedAt })
  assert.deepEqual(findLiftStatus({ name: 'Lanche', kind: 'drag_lift' }, [tignes, val], now), { status: 'closed', checkedAt })
  assert.equal(findLiftStatus({ name: 'Tovière', kind: 'gondola' }, [tignes, val], now)?.status, 'preparation')
  assert.equal(findLiftStatus({ name: 'TSD6 Bollin', kind: 'chair_lift' }, [tignes, val], now)?.status, 'open')
  assert.equal(findLiftStatus({ name: 'Marmottes Express', kind: 'chair_lift' }, [tignes, val], now)?.status, 'open')
  assert.equal(findLiftStatus({ name: 'Bollin', kind: 'gondola' }, [tignes, val], now), undefined)
})

test('old, missing, and ambiguous readings do not claim a lift is open', () => {
  const lift = { name: 'Borsat', kind: 'chair_lift' }
  const value = { id: 'val-d-isere', fetched_at: fetched, lifts: [{ name: 'TSD BORSAT', type: 'chairlift', status: 'open' }] }
  const report = parseLiftReport(value, 'val-d-isere')!
  const stale = parseLiftReport({ ...value, updated_at: '2026-12-07T16:30:00+01:00' }, 'val-d-isere')!
  assert.deepEqual(findLiftStatus(lift, [stale], now), { checkedAt: stale.checkedAt })
  assert.equal(findLiftStatus(lift, [report, report], now), undefined)
  assert.equal(findLiftStatus(lift, [], now), undefined)
  assert.equal(parseLiftReport(value, 'tignes'), undefined)
  assert.equal(parseLiftReport({ ...value, fetched_at: 'invalid' }, 'val-d-isere'), undefined)
})
