import { describe, it, expect } from 'vitest'
import { mergeStates } from './syncMerge.js'

const w = (id, done, end = 1) => ({ id, d: '2026-12-16', start: 0, end, entries: [{ id: 'x', sets: Array.from({ length: 4 }, (_, i) => ({ w: 10, r: 5, done: i < done })) }] })

describe('mergeStates', () => {
  it('keeps workouts that only one copy has', () => {
    const m = mergeStates({ _ts: 1, workouts: [w('a', 4)] }, { _ts: 2, workouts: [w('b', 4)] })
    expect(m.workouts.map(x => x.id).sort()).toEqual(['a', 'b'])
  })
  it('a stale partial copy of the same workout never beats the full one, even if newer', () => {
    const full = w('leg', 4, 100), partial = w('leg', 1, 999)
    expect(mergeStates({ _ts: 1, workouts: [full] }, { _ts: 9, workouts: [partial] }).workouts[0]).toBe(full)
    expect(mergeStates({ _ts: 9, workouts: [partial] }, { _ts: 1, workouts: [full] }).workouts[0]).toBe(full)
  })
  it('drops an active session that is already finished, and honours deletions', () => {
    const m = mergeStates({ _ts: 1, workouts: [w('a', 4)], active: null }, { _ts: 2, workouts: [w('c', 2)], active: { id: 'a', entries: [] }, _gone: ['c'] })
    expect(m.active).toBe(null)
    expect(m.workouts.map(x => x.id)).toEqual(['a'])
  })
  it('settings come from the newer copy', () => {
    expect(mergeStates({ _ts: 1, unit: 'kg', workouts: [] }, { _ts: 2, unit: 'lb', workouts: [] }).unit).toBe('lb')
  })
})
