import { HIDDEN_TILE } from '../game/twist'
import { Hex } from './HexBoard'

const CHOICES = [
  [null, 'Normal', 'See everything'],
  ['pips', 'Flip the pips', 'Settle first, then the numbers land'],
  ['hexes', 'Flip the hexes', 'Settle first, then the land appears'],
]
// Three hexes of a board, the way each choice shows them before you settle.
const SAMPLE = [[-27, -16, 'forest', 8], [27, -16, 'fields', 5], [0, 31, 'hills', 9]]

// How a new game starts, picked by picture. `value` is null, 'pips' or 'hexes'.
export default function TwistPicker({ value, onChange }) {
  return (
    <div className="g-whatif-picks g-twists" role="group" aria-label="How to start">
      {CHOICES.map(([twist, title, text]) => (
        <button key={title} type="button" className={`g-pick${value === twist ? ' g-pick-on' : ''}`} aria-pressed={value === twist} onClick={() => onChange(twist)}>
          <svg viewBox="-58 -52 116 120" aria-hidden="true">
            {SAMPLE.map(([x, y, terrain, number]) => (
              <Hex key={terrain} x={x} y={y} size={31} terrain={twist === 'hexes' ? HIDDEN_TILE : terrain} number={number} numberHidden={twist === 'pips'} />
            ))}
          </svg>
          <b>{title}</b>
          <span>{text}</span>
        </button>
      ))}
    </div>
  )
}
