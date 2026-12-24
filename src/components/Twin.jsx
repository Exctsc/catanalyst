// Two games as two islands. While nothing differs they are one: each half of the screen shows its half of
// it. Where the games part, it tears down the middle and both drift clear. What lies on the seam belongs to both.
import HexBoard from './HexBoard'
import { VERTICES, EDGES, HEX_CENTERS, BOARD_WIDTH, BOARD_HEIGHT, BOARD_MIN_Y } from '../game/gameRules'

// On a phone the halves are low, so they close in on what differs: how far to move up or down, and how much larger.
function closeIn(marks) {
  const ys = marks.flatMap(({ vertex, edge, hex }) => (vertex !== undefined ? [VERTICES[vertex].y] : edge !== undefined ? EDGES[edge].map(v => VERTICES[v].y) : [HEX_CENTERS[hex].cy]))
  if (!ys.length) return { '--up': 0, '--near': 1.08 }
  const top = Math.min(...ys), foot = Math.max(...ys), near = Math.min(1.46, Math.max(1.08, BOARD_HEIGHT / (foot - top + 190)))
  const reach = (1 - 1 / near) / 2 * BOARD_HEIGHT + 30, off = Math.max(-reach, Math.min(reach, (top + foot) / 2 - (BOARD_MIN_Y + BOARD_HEIGHT / 2)))
  return { '--up': (-off / BOARD_HEIGHT) * 100 * near, '--near': near }
}

// `real` and `line`: { board: props for the board, title, text, points, below }.
export default function Twin({ parted, real, line, marks = [], className = '', children }) {
  return (
    <div className={`g-twin${parted ? ' g-twin-parted' : ''} ${className}`} style={{ ...closeIn(marks), '--shape': BOARD_WIDTH / BOARD_HEIGHT }}>
      {[['real', real], ['line', line]].map(([kind, side]) => (
        <section key={kind} className={`g-twin-side g-twin-${kind}`} aria-label={side.title}>
          <div className="g-isle" aria-hidden={side.quiet}><HexBoard water {...side.board} /></div>
          <header>
            <h2 className={`g-twin-name${side.points === undefined ? ' g-twin-bare' : ''}`}>{side.points !== undefined && <b key={side.points}>{side.points}</b>}<span>{side.title}</span></h2>
            {side.text && <p className="g-twin-text">{side.text}</p>}
          </header>
          {side.below}
        </section>
      ))}
      <div className="g-twin-seam">{children}</div>
    </div>
  )
}
