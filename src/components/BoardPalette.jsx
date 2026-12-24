import { TERRAINS, NUMBER_TOKENS, PORT_TYPES } from '../game/boardGen'
import { STANDARD_TILE_COUNTS, STANDARD_NUMBERS, STANDARD_PORT_COUNTS } from '../game/gameRules'
import { PortArt } from './BoardArt'
import { Hex, Token } from './HexBoard'

const RESOURCE_OF = { hills: 'Brick', forest: 'Wood', mountains: 'Ore', fields: 'Wheat', pasture: 'Sheep', desert: 'Desert' }
const count = (list, value) => list.filter(x => x === value).length

// The board's pieces as pictures. Pick one, then click the board to put it down.
// Each shows how many are on the board out of how many a standard board has.
// `brush` is null or { kind: 'tile' | 'number' | 'port', value }.
export default function BoardPalette({ board, brush, onPick }) {
  const button = (kind, value, label, have, want, picture) => {
    const on = brush?.kind === kind && brush.value === value
    return (
      <button key={value ?? 'none'} type="button" className={`g-paint${on ? ' g-pick-on' : ''}`} aria-pressed={on} aria-label={`${label}, ${have} of ${want}`} title={label} onClick={() => onPick(on ? null : { kind, value })}>
        <svg viewBox="-24 -24 48 48" aria-hidden="true">{picture}</svg>
        <span className={have === want ? undefined : have > want ? 'g-paint-over' : 'g-paint-short'}>{have}/{want}</span>
      </button>
    )
  }
  return (
    <div className="g-side-section">
      <strong>Paint the board</strong>
      <span className="g-dim">Pick a picture, then click the board.</span>
      <div className="g-paints">
        {TERRAINS.map(t => button('tile', t, RESOURCE_OF[t], count(board.tiles, t), STANDARD_TILE_COUNTS[t], <Hex x={0} y={0} size={22} terrain={t} />))}
      </div>
      <div className="g-paints g-paints-numbers">
        {NUMBER_TOKENS.map(n => button('number', n, `Number ${n}`, count(board.numbers, n), count(STANDARD_NUMBERS, n), <Token cx={0} cy={0} number={n} />))}
      </div>
      <div className="g-paints">
        {PORT_TYPES.map(t => button('port', t, t === 'generic' ? 'Any 3:1 port' : `${t} 2:1 port`, count(board.ports.map(p => p.type), t), STANDARD_PORT_COUNTS[t], <PortArt x={0} y={0} type={t} />))}
      </div>
    </div>
  )
}
