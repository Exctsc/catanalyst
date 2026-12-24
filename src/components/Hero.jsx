// The top of the home screen: a real position, and what one other move makes of it. The island
// sets itself up, parts in two, and the same dice fall on both.
import { useEffect, useState } from 'react'
import HexBoard from './HexBoard'
import Dice from './Dice'
import { DEFAULT_BOARD, BOARD_WIDTH, BOARD_HEIGHT } from '../game/gameRules'
import { countPoints } from '../game/events'

// Turn 75 of a game played by the test bots. Green has eight points. What they did: end the turn. A road wins.
const [RED, BLUE, GREEN, ORANGE] = ['#E74C3C', '#3498DB', '#2ECC71', '#F39C12']
const STANDS = [
  [ORANGE, [6, 8], [], [6, 8, 9, 10]],
  [BLUE, [2, 12], [], [1, 13, 14, 15]],
  [RED, [16, 18], [0, 14], [0, 16, 5, 4, 7, 17, 18, 19, 20, 22, 21, 23, 25, 24, 28]],
  [GREEN, [20, 22, 29, 31], [4, 10], [3, 11, 2, 12, 26, 29, 30, 27, 44, 42, 43, 39, 40]],
]
const THE_ROAD = 38
const PIECES = STANDS.flatMap(([colour, houses, cities, roads]) => [...houses.map(at => ['placements', { intersectionIndex: at, colour }]), ...cities.map(at => ['cities', { intersectionIndex: at, colour }]), ...roads.map(at => ['roads', { edgeIndex: at, colour }])])
const of = (kind, n, more = []) => [...PIECES.slice(0, n).filter(([k]) => k === kind).map(([, piece]) => piece), ...more]
const pieces = (n, road) => ({ placements: of('placements', n), cities: of('cities', n), roads: of('roads', n, road ? [{ edgeIndex: THE_ROAD, colour: GREEN }] : []) })
const REAL = pieces(PIECES.length, false), LINE = pieces(PIECES.length, true)
const ids = (list, id) => list.map(at => ({ [id]: at }))
const WON = { colour: GREEN, steps: countPoints({
  longestRoad: 3, largestArmy: null,
  players: STANDS.map(([colour, houses, cities, roads]) => ({ devCards: [], settlements: ids(houses, 'intersectionIndex'), cities: ids(cities, 'intersectionIndex'), roads: ids(colour === GREEN ? [...roads, THE_ROAD] : roads, 'edgeIndex') })),
}, 3) }
const ROAD = [{ edge: THE_ROAD }], THERE = 24
const throwDice = (a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6)) => ({ die1: a, die2: b, total: a + b, isRobber: a + b === 7 })
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The scenes in order, and how long each lasts: the pieces come, the island parts, the road is laid, the points are counted.
const [SETUP, PARTED, LAID, COUNTED] = [0, 1, 2, 3], LASTS = [0, 1500, 1100]

export default function Hero({ children }) {
  const [shown, setShown] = useState(() => (calm() ? PIECES.length : THERE))
  const [scene, setScene] = useState(() => (calm() ? COUNTED : SETUP))
  const [side, setSide] = useState('real') // on a phone only one island has room
  const [roll, setRoll] = useState({ key: null, dice: throwDice(1, 4) })
  useEffect(() => {
    if (shown >= PIECES.length) return
    const timer = setTimeout(() => setShown(shown + 1), shown === THERE ? 400 : 45)
    return () => clearTimeout(timer)
  }, [shown])
  useEffect(() => {
    if (scene === COUNTED || shown < PIECES.length) return
    const timer = setTimeout(() => { setScene(scene + 1); if (scene === PARTED) setSide('line') }, scene === SETUP ? 450 : LASTS[scene])
    return () => clearTimeout(timer)
  }, [scene, shown])
  const counted = scene === COUNTED && roll.key === null
  const falls = roll.key && !roll.dice.isRobber ? { key: roll.key, total: roll.dice.total } : null
  const island = { board: DEFAULT_BOARD, robberHex: 0, live: true, roll: falls }
  return (
    <header className={`g-hero${scene === SETUP ? ' g-hero-one' : ''}`} style={{ '--who': GREEN, '--board-shape': BOARD_WIDTH / BOARD_HEIGHT }}>
      <div className="g-hero-words">{children}</div>
      <div className={`g-hero-games g-hero-${side}`}>
        <figure className="g-hero-game g-hero-was">
          <figcaption><button type="button" onClick={() => setSide('real')} aria-pressed={side === 'real'}>What happened <b>8</b></button></figcaption>
          <div aria-hidden="true"><HexBoard {...island} {...(shown < PIECES.length ? pieces(shown, false) : REAL)} hour={3} ghosts={scene >= LAID ? ROAD : undefined} /></div>
        </figure>
        <figure className="g-hero-game g-hero-if">
          <figcaption><button type="button" onClick={() => setSide('line')} aria-pressed={side === 'line'}>One more road <b>10</b></button></figcaption>
          <div aria-hidden="true"><HexBoard {...island} {...(shown < PIECES.length ? pieces(shown, false) : scene >= LAID ? LINE : REAL)} hour={counted ? 5 : scene === COUNTED ? 4 : 3} halos={scene === LAID || (scene === COUNTED && !counted) ? ROAD : undefined} count={counted ? WON : null} /></div>
        </figure>
        <button className="g-hero-dice" onClick={() => setRoll(r => ({ key: (r.key ?? 0) + 1, dice: throwDice() }))} aria-label="Roll the dice, the same for both"><Dice dice={roll.dice} fell={roll.key} /></button>
      </div>
    </header>
  )
}
