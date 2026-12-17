// Combine two copies of the state (this device + the GitHub copy) without losing workouts.
// Settings/plan come from whichever copy was saved last; workout history is a union by id, so
// a workout finished on one device can't be wiped by an older copy from another. When both
// copies hold the same workout, the one with more logged sets wins (then the later end).
// `_gone` lists ids deleted/discarded on purpose so they don't come back.
const doneCount = w => (w.entries || []).reduce((n, e) => n + (e.sets || []).filter(s => s.done).length, 0)
const better = (a, b) => {
  const da = doneCount(a), db = doneCount(b)
  if (da !== db) return da > db ? a : b
  return (a.end || 0) >= (b.end || 0) ? a : b
}

export function mergeStates(local, remote) {
  if (!remote) return local
  if (!local) return remote
  const newer = (remote._ts || 0) > (local._ts || 0) ? remote : local
  const gone = [...new Set([...(local._gone || []), ...(remote._gone || [])])].slice(-200)
  const goneSet = new Set(gone)
  const byId = new Map()
  for (const w of [...(local.workouts || []), ...(remote.workouts || [])]) {
    if (!w || goneSet.has(w.id)) continue
    byId.set(w.id, byId.has(w.id) ? better(byId.get(w.id), w) : w)
  }
  const workouts = [...byId.values()].sort((a, b) => (a.d || '').localeCompare(b.d || '') || (a.start || 0) - (b.start || 0))
  // Active session: this device's own wins; a finished or discarded one never comes back.
  let active = local.active || remote.active || null
  if (local.active && remote.active && local.active.id === remote.active.id) {
    const dl = doneCount(local.active), dr = doneCount(remote.active)
    active = dr > dl ? remote.active : local.active
  }
  if (active && (byId.has(active.id) || goneSet.has(active.id))) active = null
  return { ...newer, workouts, active, _gone: gone, _ts: Math.max(local._ts || 0, remote._ts || 0) }
}

// True when merging changed anything worth saving/uploading.
export const sameState = (a, b) => JSON.stringify(a) === JSON.stringify(b)
