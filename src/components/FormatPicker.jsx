import Pills from './Pills'
import { Settlement } from './BoardArt'
import { COLOURS } from '../game/gameState'

const Houses = ({ n }) => (
  <svg viewBox="-62 -26 124 48" aria-hidden="true">
    {COLOURS.slice(0, n).map((colour, i) => <Settlement key={colour} x={(i - (n - 1) / 2) * 31} y={0} colour={colour} />)}
  </svg>
)
const CHOICES = [
  ['four', '4 players', null, <Houses key="4" n={4} />],
  ['duel', '1v1 ranked', null, <Houses key="2" n={2} />],
]
const RULES = {
  four: <>First to <b>10 points</b>. More than 7 cards lose half on a 7.</>,
  duel: <>First to <b>15 points</b>. More than 9 cards lose half on a 7. No trades between players. The robber stays away from anyone with only 2 points.</>,
}

// Whose rules a new game goes by, and so what the advice after it goes by.
export default function FormatPicker({ value, onChange }) {
  return (
    <div className="g-format">
      <Pills label="Players" choices={CHOICES} value={value} onChange={onChange} />
      <span className="g-dim">{RULES[value]}</span>
    </div>
  )
}
