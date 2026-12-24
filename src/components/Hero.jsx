// The top of the home screen: a board that sets itself up, and two dice to press.
import { useEffect, useMemo, useState } from 'react'
import HexBoard from './HexBoard'
import Dice from './Dice'
import { DEFAULT_BOARD } from '../game/gameRules'

const [RED, BLUE, GREEN, ORANGE] = ['#E74C3C', '#3498DB', '#2ECC71', '#F39C12']
const at = (colour, kind, places) => places.map(place => ({ kind, place, colour }))
// A mid-game position: what stands there from the start, then what is set down one by one.
const PIECES = [
  ...at(RED, 'house', [34, 37]), ...at(BLUE, 'house', [14, 16]), ...at(GREEN, 'house', [7, 41]), ...at(ORANGE, 'house', [29, 38]), ...at(RED, 'city', [36]), ...at(GREEN, 'city', [11]),
  ...at(RED, 'road', [44, 42, 45]), ...at(BLUE, 'road', [35, 16]), ...at(GREEN, 'road', [12, 6, 53]), ...at(ORANGE, 'road', [52, 36]),
  ...at(BLUE, 'road', [34, 33]), ...at(BLUE, 'house', [27]), ...at(ORANGE, 'road', [24, 28]), ...at(ORANGE, 'city', [21]), ...at(GREEN, 'road', [65]), ...at(BLUE, 'city', [25]), ...at(RED, 'road', [48]), ...at(RED, 'city', [23]),
]
const THERE = 20, DESERT = DEFAULT_BOARD.tiles.indexOf('desert')
const throwDice = (a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6)) => ({ die1: a, die2: b, total: a + b, isRobber: a + b === 7 })
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Hero({ children }) {
  const [shown, setShown] = useState(() => (calm() ? PIECES.length : THERE))
  const [roll, setRoll] = useState({ key: null, dice: throwDice(5, 3) })
  const [robber, setRobber] = useState(DESERT)
  useEffect(() => {
    if (shown >= PIECES.length) return
    const timer = setTimeout(() => setShown(shown + 1), shown === THERE ? 700 : 230)
    return () => clearTimeout(timer)
  }, [shown])
  const toss = dice => {
    setRoll(r => ({ key: (r.key ?? 0) + 1, dice }))
    // A seven sends the robber to another hex.
    if (dice.isRobber) setRobber(hex => { const to = Math.floor(Math.random() * 18); return to >= hex ? to + 1 : to })
  }
  useEffect(() => {
    if (shown < PIECES.length || calm()) return
    const timer = setTimeout(() => toss(throwDice(5, 3)), 500)
    return () => clearTimeout(timer)
  }, [shown])
  const pieces = useMemo(() => {
    const of = (kind, id) => PIECES.slice(0, shown).filter(p => p.kind === kind).map(p => ({ [id]: p.place, colour: p.colour }))
    return { placements: of('house', 'intersectionIndex'), cities: of('city', 'intersectionIndex'), roads: of('road', 'edgeIndex') }
  }, [shown])
  return (
    <header className="g-hero">
      <div className="g-hero-words">{children}</div>
      <div className="g-hero-board">
        <div aria-hidden="true"><HexBoard board={DEFAULT_BOARD} robberHex={robber} {...pieces} live roll={roll.key && !roll.dice.isRobber ? { key: roll.key, total: roll.dice.total } : null} /></div>
        <button className="g-hero-dice" onClick={() => toss(throwDice())} aria-label="Roll the dice"><Dice dice={roll.dice} fell={roll.key} /></button>
      </div>
    </header>
  )
}
