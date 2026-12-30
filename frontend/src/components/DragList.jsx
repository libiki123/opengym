import { useEffect, useRef } from 'react'

const HOLD_MS = 350   // press this long before a row lifts
const SLOP = 8        // moving further than this first means a scroll or a swipe
const EDGE = 90       // distance from the screen edge where the page starts scrolling

// A list whose rows are reordered by holding one and dragging it. Each direct child is one
// row. The rows are moved with inline styles while dragging, and `onMove(from, to)` is
// called once, on release. Swipes, scrolling, taps and buttons in a row keep working.
export default function DragList({ onMove, className, children }) {
  const ref = useRef(null)
  const cb = useRef(onMove)
  cb.current = onMove

  useEffect(() => {
    const list = ref.current
    let press = null, d = null, raf = 0

    const drop = () => { clearTimeout(press?.timer); press = null }
    const reset = g => {
      g.rows.forEach(el => { el.style.transform = el.style.transition = '' })
      g.rows[g.from].classList.remove('drag-row')
      list.classList.remove('dragging')
    }

    const lift = () => {
      const { row, y, id } = press
      press = null
      const rows = [...list.children]
      const from = rows.indexOf(row)
      if (from < 0 || rows.length < 2) return
      const pos = rows.map(el => { const r = el.getBoundingClientRect(); return { top: r.top + window.scrollY, h: r.height } })
      const gap = Math.max(0, pos[1].top - pos[0].top - pos[0].h)
      d = { rows, pos, gap, from, to: from, id, y, start: y + window.scrollY }
      list.classList.add('dragging')
      row.classList.add('drag-row')
      rows.forEach(el => { if (el !== row) el.style.transition = 'transform .18s ease' })
      navigator.vibrate?.(12)
      raf = requestAnimationFrame(frame)
    }

    const place = () => {
      const { rows, pos, gap, from, y, start } = d
      const me = pos[from], last = pos[pos.length - 1]
      const dy = Math.max(pos[0].top - me.top, Math.min(last.top + last.h - me.top - me.h, y + window.scrollY - start))
      const top = me.top + dy, bottom = top + me.h
      let to = from
      pos.forEach((p, j) => {
        const mid = p.top + p.h / 2
        if (j > from && bottom > mid) to = Math.max(to, j)
        if (j < from && top < mid) to = Math.min(to, j)
      })
      d.to = to
      rows.forEach((el, j) => {
        if (j === from) { el.style.transform = `translateY(${dy}px)`; return }
        const shift = j > from && j <= to ? -(me.h + gap) : j < from && j >= to ? me.h + gap : 0
        el.style.transform = shift ? `translateY(${shift}px)` : ''
      })
    }

    // Runs every frame so the page keeps scrolling while the finger rests near an edge.
    const frame = () => {
      if (!d) return
      const low = d.y - (window.innerHeight - EDGE), high = EDGE - d.y
      if (low > 0) window.scrollBy(0, Math.min(12, low / 6))
      else if (high > 0) window.scrollBy(0, -Math.min(12, high / 6))
      place()
      raf = requestAnimationFrame(frame)
    }

    const finish = commit => {
      const g = d
      d = null
      cancelAnimationFrame(raf)
      if (!commit || g.to === g.from) { reset(g); return }
      // Glide into the slot, then hand the new order to React.
      const { pos, from, to } = g
      const end = to > from ? pos[to].top + pos[to].h - pos[from].h : pos[to].top
      g.rows[from].style.transition = 'transform .15s ease'
      g.rows[from].style.transform = `translateY(${end - pos[from].top}px)`
      setTimeout(() => {
        reset(g)
        // The list can change under the finger (a sync arriving); then the indexes are stale.
        if (list.isConnected && list.children.length === g.rows.length) cb.current(from, to)
      }, 150)
    }

    const down = e => {
      if (d || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
      if (list.classList.contains('dragging') || e.target.closest('button')) return
      const row = [...list.children].find(el => el.contains(e.target))
      const del = row?.querySelector('.swipe-del')
      if (!row || (del && del.style.visibility !== 'hidden')) return   // swiped open
      drop()
      press = { row, id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(lift, HOLD_MS) }
    }
    const move = e => {
      if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) drop()
      if (d && e.pointerId === d.id) { d.y = e.clientY; e.stopPropagation() }   // keeps the row from also swiping
    }
    const up = e => {
      drop()
      if (!d || e.pointerId !== d.id) return
      if (e.type === 'pointerup') { d.y = e.clientY; place() }
      finish(e.type === 'pointerup')
      // The release is not a tap on the row.
      const eat = ev => { ev.stopPropagation(); ev.preventDefault() }
      window.addEventListener('click', eat, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', eat, true), 50)
    }
    const touchmove = e => { if (d) e.preventDefault() }   // no page scroll while dragging
    const menu = e => { if (press || d) e.preventDefault() }
    const native = e => e.preventDefault()                  // no browser image drag

    list.addEventListener('pointerdown', down)
    list.addEventListener('touchmove', touchmove, { passive: false })
    list.addEventListener('contextmenu', menu)
    list.addEventListener('dragstart', native)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    return () => {
      drop()
      cancelAnimationFrame(raf)
      list.removeEventListener('pointerdown', down)
      list.removeEventListener('touchmove', touchmove)
      list.removeEventListener('contextmenu', menu)
      list.removeEventListener('dragstart', native)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
    }
  }, [])

  return <div ref={ref} className={'draglist ' + (className || '')}>{children}</div>
}
