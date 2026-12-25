// While the first settlements go down there is hardly a log to read, so its place says what the corner under the
// mouse (or the arrow keys) brings: its tiles with their numbers, and the pips it adds to those the player has.
import { useEffect, useState } from 'react'
import { cornerBrings, vertexPips, RESOURCES } from '../game/analysis'
import { HIDDEN_TILE } from '../game/twist'
import { Hex } from './HexBoard'
import { CardFace } from './Cards'

const PLACES = [[-37, 0], [37, 0], [0, 64]]

export default function Corner({ state, wire }) {
  const [vertex, setVertex] = useState(null)
  useEffect(() => wire.listen(setVertex), [wire])
  const player = state.currentPlayerIndex, { board, hidden } = state
  const { tiles, port, gain, now } = cornerBrings(state, player, vertex ?? 0)
  const pips = vertex === null ? null : vertexPips(board, vertex)
  const before = Object.values(now).some(n => n > 0)
  if (vertex === null && !before) return null
  return (
    <section className="g-corner" aria-live="polite">
      {vertex !== null && (
        <div className="g-corner-what">
          <svg viewBox="-78 -46 156 160" aria-hidden="true">
            {tiles.map(({ hex, number }, i) => (
              <Hex key={hex} x={PLACES[i][0]} y={PLACES[i][1]} size={41} terrain={board.tiles[hex] === HIDDEN_TILE ? 'hidden' : board.tiles[hex]} number={number} numberHidden={hidden?.kind === 'pips' && hidden.hexes.includes(hex)} seed={hex} />
            ))}
          </svg>
          <p><b>{pips}</b> pips{port && <span>and a {port === 'generic' ? '3:1' : `${port} 2:1`} port</span>}</p>
        </div>
      )}
      <ul className="g-corner-sum" aria-label="Pips by resource">
        {RESOURCES.map(r => (
          <li key={r} className={now[r] + (vertex === null ? 0 : gain[r]) ? undefined : 'g-corner-none'}>
            <CardFace card={r} />
            <b>{now[r] + (vertex === null ? 0 : gain[r])}</b>
            {vertex !== null && before && gain[r] > 0 && <small>+{gain[r]}</small>}
          </li>
        ))}
      </ul>
    </section>
  )
}
