// The two dice, as cubes that tumble over the sea and come to rest on what was rolled.
import { useEffect, useRef } from 'react'

const PIPS = {
  1: [[50, 50]], 2: [[27, 27], [73, 73]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}
// Where each face sits on the cube, and how to turn the cube so that it looks at you.
const FACES = { 1: '', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(90deg)', 5: 'rotateX(-90deg)' }
const SHOW = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] }
// The three faces in sight on each die once it lies still, by what it shows: the others are only drawn for a throw.
const SEEN = [{ 1: '142', 6: '632', 3: '132', 4: '642', 2: '642', 5: '145' }, { 1: '132', 6: '642', 3: '632', 4: '142', 2: '632', 5: '135' }]
export const TUMBLE = 900 // how long a throw lasts

function Cube({ value, fell, from, near }) {
  const box = useRef(null), cube = useRef(null), splash = useRef(null)
  const [x, y] = SHOW[value] ?? SHOW[1], rest = `rotateX(${x}deg) rotateY(${y}deg)`
  useEffect(() => {
    if (fell === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Out of your hand: from the foot of the screen, on a phone from its top. `near`: only dropped where they lie.
    const ease = 'cubic-bezier(0.16, 0.8, 0.35, 1)', far = near ? from * 14 : from * 60, up = near || window.innerWidth <= 720
    const [sx, sy, size] = near ? [10, -90, 1.35] : up ? [190, -230, 3.2] : [-90, 330, 3.2], hop = near ? 0.45 : 1
    cube.current.animate([{ transform: `rotateX(${x + 760 - far}deg) rotateY(${y - 540 - far}deg)` }, { transform: rest }], { duration: TUMBLE, easing: ease })
    box.current.animate([
      // From over your shoulder, large, down on to the water, and on in ever smaller hops.
      { transform: `translate3d(${sx + far}px, ${sy + (up ? -far : far)}px, 0) scale(${size})`, opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
      { transform: `translate3d(${sx * 0.85 + far}px, ${sy * 0.75}px, 0) scale(${size * 0.94})`, opacity: 1, offset: 0.03, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
      { transform: `translate3d(${(up ? 78 : -34) * hop + far}px, ${up ? -20 * hop : -34}px, 0) scale(${1 + 0.5 * hop})`, offset: 0.38, easing: 'cubic-bezier(0.1, 0.6, 0.5, 1)' },
      { transform: `translate3d(${(up ? 42 : -12) * hop + far / 2}px, ${-66 * hop}px, 0) scale(${1 + 0.55 * hop})`, offset: 0.56, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: `translate3d(${up ? 14 * hop : -4}px, 0, 0) scale(${1 + 0.1 * hop})`, offset: 0.76, easing: 'cubic-bezier(0.1, 0.6, 0.5, 1)' },
      { transform: `translate3d(${up ? 4 : -1}px, ${-10 * hop}px, 0) scale(${1 + 0.05 * hop})`, offset: 0.88, easing: 'ease-in' },
      { transform: 'none' },
    ], { duration: TUMBLE })
    splash.current.animate([{ transform: 'scale(0.2)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0 }], { duration: 620, delay: TUMBLE * 0.76, easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' })
  }, [fell]) // eslint-disable-line react-hooks/exhaustive-deps -- only a new roll throws them
  return (
    <span className="g-die-place"><i className="g-splash" ref={splash} /><span className="g-die" ref={box}>
      <span className="g-tilt"><span className="g-cube" ref={cube} style={{ transform: rest }}>
        {Object.entries(FACES).filter(([n]) => fell !== null || SEEN[from][value]?.includes(n)).map(([n, turn]) => (
          <span key={n} className="g-face" style={{ transform: `${turn} translateZ(var(--half))` }}>
            <svg viewBox="0 0 100 100">{PIPS[n].map(([cx, cy]) => <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={n === '1' ? 13 : 9.6} fill={n === '1' ? '#c22a17' : '#22303a'} />)}</svg>
          </span>
        ))}
      </span></span>
    </span></span>
  )
}

// `fell`: a new value for every roll that just fell, null when they only lie there. `near`: a small drop on the spot.
export default function Dice({ dice, fell, near = false }) {
  return (
    <div className={`g-dice${dice.isRobber ? ' g-dice-seven' : ''}`} role="img" aria-label={`Rolled ${dice.total}${dice.isRobber ? ', the robber' : ''}`} title={`Rolled ${dice.total}`}>
      <Cube value={dice.die1} fell={fell} from={0} near={near} />
      <Cube value={dice.die2} fell={fell} from={1} near={near} />
      <b key={fell ?? 'lies'} className={`g-dice-total${fell === null ? '' : ' g-dice-land'}`}>{dice.total}</b>
    </div>
  )
}
