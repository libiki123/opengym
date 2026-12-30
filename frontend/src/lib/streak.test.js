import { describe, it, expect } from 'vitest'
import { streakWeeks, weekProgress } from './history.js'
import { isoOf } from './format.js'

// Monday-based day `wd` (0-6) of the week `ago` weeks back.
const day = (ago, wd) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7 - ago * 7 + wd); return isoOf(d) }
const wk = (ago, ids, plan) => ids.map((routineId, i) => ({ d: day(ago, i), routineId, entries: [], ...(plan ? { plan } : {}) }))
const all = ['a', 'b', 'c']
const state = (...workouts) => ({ routines: all.map(id => ({ id })), week: { 1: 'a', 3: 'b', 5: 'c' }, dayPlan: {}, workouts: workouts.flat() })

describe('week streak', () => {
  it('counts only weeks with every planned routine finished', () => {
    expect(streakWeeks(state(wk(2, all), wk(1, all), wk(0, all)))).toBe(3)
    expect(streakWeeks(state(wk(3, all), wk(2, ['a', 'b']), wk(1, all)))).toBe(1)
    expect(streakWeeks(state(wk(2, all), wk(1, ['a', 'b'])))).toBe(0)
  })
  it('does not fail the running week before it is over', () => {
    expect(streakWeeks(state(wk(1, all), wk(0, ['a'])))).toBe(1)
    expect(streakWeeks(state(wk(1, all)))).toBe(1)
  })
  it('ignores the day and the order, but not repeats or freestyle', () => {
    expect(streakWeeks(state(wk(1, ['c', 'a', 'b'])))).toBe(1)
    expect(streakWeeks(state(wk(1, ['a', 'a', 'b'])))).toBe(0)
    expect(streakWeeks(state(wk(1, ['a', 'b', null])))).toBe(0)
  })
  it('needs a routine scheduled twice to be done twice', () => {
    const S = state(wk(1, all)); S.week[6] = 'a'
    expect(streakWeeks(S)).toBe(0)
    S.workouts.push(...wk(1, ['a']))
    expect(streakWeeks(S)).toBe(1)
  })
  it('judges a past week by the plan it was trained under', () => {
    expect(streakWeeks(state(wk(1, ['a', 'b'], ['a', 'b'])))).toBe(1)
    expect(streakWeeks(state(wk(1, ['a', 'old'], ['a', 'old', 'b'])))).toBe(0)
  })
  it('lets a since-deleted routine stand in when the old plan is unknown', () => {
    expect(streakWeeks(state(wk(1, ['a', 'b', 'old'])))).toBe(1)
  })
  it('keeps the streak on any workout without a schedule', () => {
    const S = state(wk(2, ['a']), wk(1, [null])); S.week = {}
    expect(streakWeeks(S)).toBe(2)
  })
  it('reports progress for the running week from the current plan', () => {
    const S = state()
    expect(weekProgress(S, wk(0, ['a', 'a', null], ['a']), true)).toEqual({ done: 1, need: 3, full: false })
  })
})
