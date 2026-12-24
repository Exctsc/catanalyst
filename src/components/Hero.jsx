// The top of the home screen: a real position, and what one other move makes of it. The island
// tears in two, and the same dice fall on both.
import { useEffect, useState } from 'react'
import Twin from './Twin'
import Dice from './Dice'
import { PortArt } from './BoardArt'
import { DEFAULT_BOARD } from '../game/gameRules'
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
const ROAD = [{ edge: THE_ROAD, piece: 'road', colour: GREEN, tag: 'one more road' }], GAP = [{ edge: THE_ROAD, piece: 'road', colour: GREEN, tag: 'no road' }], THERE = PIECES.length - 9
const throwDice = (a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6)) => ({ die1: a, die2: b, total: a + b, isRobber: a + b === 7 })
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The scenes in order, and how long each lasts: the last pieces come, the island tears, the road is laid, the points are counted, and the sun comes back.
const [SETUP, , LAID, COUNTED, DAY] = [0, 1, 2, 3, 4], LASTS = [200, 1150, 2300, 9500]

export default function Hero({ children }) {
  const [shown, setShown] = useState(() => (calm() ? PIECES.length : THERE))
  const [scene, setScene] = useState(() => (calm() ? DAY : SETUP))
  const [roll, setRoll] = useState({ key: null, dice: throwDice(1, 4) })
  useEffect(() => {
    if (shown >= PIECES.length) return
    const timer = setTimeout(() => setShown(shown + 1), shown === THERE ? 250 : 45)
    return () => clearTimeout(timer)
  }, [shown])
  useEffect(() => {
    if (scene === DAY || shown < PIECES.length) return
    const timer = setTimeout(() => setScene(scene + 1), LASTS[scene])
    return () => clearTimeout(timer)
  }, [scene, shown])
  // The tiles come up when the dice are down. Two islands drawn at the press itself would hold the dice back.
  const [landed, setLanded] = useState(null)
  useEffect(() => {
    if (!roll.key) return
    const timer = setTimeout(() => setLanded(roll.dice.isRobber ? null : { key: roll.key, total: roll.dice.total }), 420)
    return () => clearTimeout(timer)
  }, [roll])
  const counted = scene === COUNTED && roll.key === null, laid = scene >= LAID
  const island = { board: DEFAULT_BOARD, robberHex: 0, live: true, roll: landed?.key === roll.key ? landed : null, ...(shown < PIECES.length ? pieces(shown, false) : REAL), hour: 3 }
  return (
    <header className="g-hero" style={{ '--who': GREEN }}>
      <div className="g-hero-words">{children}</div>
      <Twin
        className="g-hero-twin" parted={scene !== SETUP}
        real={{ title: 'What happened', points: 8, quiet: true, board: { ...island, labels: true, ghosts: laid ? GAP : undefined } }}
        line={{ title: 'One more road', points: laid ? 10 : 8, quiet: true, board: { ...island, ...(laid ? LINE : {}), hour: counted ? 5 : 3, labels: true, halos: laid && !counted ? ROAD : undefined, count: counted ? WON : null } }}
      >
        <button className="g-hero-dice" onClick={() => setRoll(r => ({ key: (r.key ?? 0) + 1, dice: throwDice() }))} aria-label="Roll the dice, the same for both"><Dice dice={roll.dice} fell={roll.key} /><span className="g-hero-press">Roll them</span></button>
      </Twin>
    </header>
  )
}

// The end of the page: open sea, and three ships on their way home.
const SHIPS = [['wheat', 14, 1], ['generic', 47, 0.78], ['ore', 80, 0.9]]
export function Shore() {
  return (
    <div className="g-shore" aria-hidden="true">
      <div className="g-water"><i /><i /></div>
      {SHIPS.map(([type, at, size], i) => <svg key={type} viewBox="-32 -32 64 64" style={{ left: `${at}%`, '--size': size, animationDelay: `${i * -2.3}s` }}><PortArt x={0} y={0} type={type} /></svg>)}
    </div>
  )
}
