// Two games as two islands. While nothing differs they are one: each half of the screen shows its half of
// it. Where the games part, it tears down the middle and both drift clear. What lies on the seam belongs to both.
import HexBoard from './HexBoard'
import { BOARD_WIDTH, BOARD_HEIGHT } from '../game/gameRules'
import { shade } from './pictures'

// `real` and `line`: { board: props for the board, title, whose, text, points }. `whose`: the player with these points.
// `legend` on a side: what its gold and its dashes mean. `one`: 'real' or 'line' to show that one alone, over the whole height.
export default function Twin({ parted, real, line, one = null, onPick, className = '', children }) {
  return (
    <div className={`g-twin${parted ? ' g-twin-parted' : ''} ${one ? ` g-twin-one g-twin-only-${one}` : ''} ${className}`} style={{ '--shape': BOARD_WIDTH / BOARD_HEIGHT }}>
      {[['real', real], ['line', line]].map(([kind, side]) => (
        <section key={kind} className={`g-twin-side g-twin-${kind}`} aria-label={side.title}>
          <div className="g-isle" aria-hidden={side.quiet} onClick={onPick && (() => onPick(kind))}><HexBoard apart other={parted && kind === 'line'} {...side.board} /></div>
          <header>
            <h2 className={`g-twin-name${side.points === undefined ? ' g-twin-bare' : ''}`}>{side.points !== undefined && <b key={side.points}>{side.points}<small> points</small></b>}<span>{side.title}</span>{side.whose && <i style={{ '--who': shade(side.whose.colour) }}>{side.whose.name}</i>}</h2>
            {side.legend}
            {side.text && <p className="g-twin-text">{side.text}</p>}
          </header>
        </section>
      ))}
      <div className="g-twin-seam">{children}</div>
    </div>
  )
}
