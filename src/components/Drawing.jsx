import { useState } from 'react'
import { arrowPoints, draw } from '../game/arrows'
import { BOARD_MIN_X, BOARD_MIN_Y, BOARD_WIDTH, BOARD_HEIGHT } from '../game/gameRules'

// Arrows and rings on top of a board, inside its svg. The clear layer over
// everything takes the presses: a drag draws an arrow, a press a ring.
export default function Drawing({ drawing, onDraw }) {
  const [drag, setDrag] = useState(null) // { id, down, now } while the pointer is held
  const at = e => {
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse())
    return { x, y }
  }
  const shown = drag ? draw(drawing, drag.down, drag.now) : drawing
  return (
    <>
      {shown.map((m, i) => (
        <g key={i} pointerEvents="none" strokeLinejoin="round">
          {m.at
            ? <><circle cx={m.at.x} cy={m.at.y} r={20} fill="none" stroke="#15181f" strokeWidth={9} /><circle cx={m.at.x} cy={m.at.y} r={20} fill="none" stroke="#ff4fd8" strokeWidth={5} /></>
            : <polygon points={arrowPoints(m).map(p => `${p.x},${p.y}`).join(' ')} fill="#ff4fd8" stroke="#15181f" strokeWidth={2.5} />}
        </g>
      ))}
      <rect
        x={BOARD_MIN_X} y={BOARD_MIN_Y} width={BOARD_WIDTH} height={BOARD_HEIGHT} fill="transparent" style={{ cursor: 'crosshair' }}
        onPointerDown={e => {
          if (drag || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          const down = at(e)
          setDrag({ id: e.pointerId, down, now: down })
        }}
        onPointerMove={e => { if (drag?.id === e.pointerId) setDrag({ ...drag, now: at(e) }) }}
        onPointerUp={e => { if (drag?.id === e.pointerId) { onDraw(draw(drawing, drag.down, at(e))); setDrag(null) } }}
        onPointerCancel={() => setDrag(null)}
      />
    </>
  )
}
