import { useEffect, useRef, useState } from 'react'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'

const W = 88   // width of the revealed button

// Swipe a row left to reveal a red Delete button. Only one row is open at a time; tapping
// anywhere else closes it. A swipe never counts as a tap on the row underneath.
let closeOpen = null

export default function SwipeRow({ onDelete, label, children }) {
  const [x, setX] = useState(0)
  const [drag, setDrag] = useState(false)
  const st = useRef(null)
  const moved = useRef(false)
  const ref = useRef(null)
  const close = () => setX(0)

  useEffect(() => {
    if (x === 0) return
    const away = e => { if (!ref.current?.contains(e.target)) close() }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [x])

  const down = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    st.current = { x0: e.clientX, y0: e.clientY, base: x, axis: null }
    moved.current = false
  }
  const move = e => {
    const s = st.current
    if (!s) return
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0
    if (!s.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
      s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (s.axis === 'x') {
        if (closeOpen && closeOpen !== close) closeOpen()
        closeOpen = close
        e.currentTarget.setPointerCapture?.(e.pointerId)
        setDrag(true)
      }
    }
    if (s.axis !== 'x') return
    moved.current = true
    setX(Math.max(-W * 1.5, Math.min(0, s.base + dx)))
  }
  const up = () => {
    const s = st.current
    st.current = null
    setDrag(false)
    if (!s || s.axis !== 'x') return
    setX(cur => (cur < -W / 2 ? -W : 0))
  }

  return <div ref={ref} className="swipe">
    <button className="swipe-del" style={{ width: Math.max(W, -x), visibility: x || drag ? "visible" : "hidden" }} aria-label={label || t('Delete')}
      tabIndex={x || drag ? 0 : -1} onClick={() => { close(); onDelete() }}>
      <Icon name="trash" /><span>{t('Delete')}</span>
    </button>
    <div className="swipe-fg"
      style={{ transform: `translateX(${x}px)`, transition: drag ? 'none' : 'transform .2s ease' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onClickCapture={e => {
        if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false }
        else if (x) { e.stopPropagation(); e.preventDefault(); close() }
      }}>
      {children}
    </div>
  </div>
}
