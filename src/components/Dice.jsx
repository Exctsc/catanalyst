// The two dice, as cubes that tumble over the sea and come to rest on what was rolled.
import { useEffect, useRef } from 'react'
import { TURNS, LIE, inSight } from './die.js'

const PIPS = {
  1: [[50, 50]], 2: [[27, 27], [73, 73]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}
// What was rolled lies on top, and you look down on it from well above. The two dice lie turned a little differently.
const HIGH = 60, ROUND = [20, -16]
const FACES = [1, 2, 3, 4, 5, 6], turned = ([x, y]) => `rotateX(${x}deg) rotateY(${y}deg)`
export const TUMBLE = 900 // how long a throw lasts

function Cube({ value, fell, from, near }) {
  const box = useRef(null), cube = useRef(null), splash = useRef(null)
  const up = LIE[value] ? value : 1, [x, y] = LIE[up], rest = turned(LIE[up])
  useEffect(() => {
    if (fell === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Out of your hand: in from the right along the water, on a phone up from the board. In sight from the first
    // frame. `near`: only dropped where they lie.
    const ease = 'cubic-bezier(0.16, 0.8, 0.35, 1)', far = near ? from * 14 : from * 60, phone = window.innerWidth <= 720
    const [sx, sy, size] = near ? [10, -90, 1.35] : phone ? [70, 330, 2.7] : [560, 40, 2.1], hop = near ? 0.45 : 1
    const [bx, by] = near ? [35, -9] : phone ? [44, 120] : [230, -20], [hx, hy] = near ? [19, -30] : phone ? [22, 52] : [110, -74]
    cube.current.animate([{ transform: `rotateX(${x + 760 - far}deg) rotateY(${y - 540 - far}deg)` }, { transform: rest }], { duration: TUMBLE, easing: ease })
    box.current.animate([
      // From over your shoulder, large, down on to the water, and on in ever smaller hops.
      { transform: `translate3d(${sx + far}px, ${sy - far}px, 0) scale(${size})`, easing: 'cubic-bezier(0.3, 0.1, 0.8, 0.75)' },
      { transform: `translate3d(${bx + far}px, ${by}px, 0) scale(${1 + 0.5 * hop})`, offset: 0.36, easing: 'cubic-bezier(0.1, 0.6, 0.5, 1)' },
      { transform: `translate3d(${hx + far / 2}px, ${hy}px, 0) scale(${1 + 0.55 * hop})`, offset: 0.55, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: `translate3d(${14 * hop}px, 0, 0) scale(${1 + 0.1 * hop})`, offset: 0.76, easing: 'cubic-bezier(0.1, 0.6, 0.5, 1)' },
      { transform: `translate3d(4px, ${-10 * hop}px, 0) scale(${1 + 0.05 * hop})`, offset: 0.88, easing: 'ease-in' },
      { transform: 'none' },
    ], { duration: TUMBLE })
    splash.current.animate([{ transform: 'scale(0.2)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0 }], { duration: 620, delay: TUMBLE * 0.76, easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' })
  }, [fell]) // eslint-disable-line react-hooks/exhaustive-deps -- only a new roll throws them
  return (
    <span className="g-die-place"><i className="g-splash" ref={splash} /><span className="g-die" ref={box}>
      <span className="g-tilt" style={{ '--high': `${-HIGH}deg`, '--round': `${ROUND[from]}deg` }}><span className="g-cube" ref={cube} style={{ transform: rest }}>
        {/* The faces out of sight are only there for a throw. */}
        {(fell !== null ? FACES : inSight(up, HIGH, ROUND[from])).map(n => (
          <span key={n} className={`g-face${n === up ? ' g-face-up' : ''}`} style={{ transform: `${turned(TURNS[n])} translateZ(var(--half))` }}>
            <svg viewBox="0 0 100 100">{PIPS[n].map(([cx, cy]) => <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={n === 1 ? 13 : 9.6} fill={n === 1 ? '#c22a17' : '#22303a'} />)}</svg>
          </span>
        ))}
      </span></span>
    </span></span>
  )
}

// Two dice that only lie there, as a picture.
export const RestingDice = ({ die1, die2 }) => <span className="g-dice g-dice-still" aria-hidden="true"><Cube value={die1} fell={null} from={0} /><Cube value={die2} fell={null} from={1} /></span>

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
