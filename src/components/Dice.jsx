// The two dice, as cubes that tumble over the sea and come to rest on what was rolled.
import { useEffect, useRef } from 'react'

const PIPS = {
  1: [[50, 50]], 2: [[27, 27], [73, 73]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}
// Where each face sits on the cube, and how to turn the cube so that it looks at you.
const FACES = { 1: '', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(90deg)', 5: 'rotateX(-90deg)' }
const SHOW = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] }
const TUMBLE = 950

function Cube({ value, fell, from }) {
  const box = useRef(null), cube = useRef(null)
  const [x, y] = SHOW[value] ?? SHOW[1], rest = `rotateX(${x}deg) rotateY(${y}deg)`
  useEffect(() => {
    if (fell === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ease = 'cubic-bezier(0.16, 0.8, 0.35, 1)', far = from * 60
    cube.current.animate([{ transform: `rotateX(${x + 760 - far}deg) rotateY(${y - 540 - far}deg)` }, { transform: rest }], { duration: TUMBLE, easing: ease })
    box.current.animate([
      { transform: `translate3d(${-170 - far}px, -150px, 0) scale(0.8)`, opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: `translate3d(${-88 - far / 2}px, 0, 0)`, opacity: 1, offset: 0.34, easing: 'cubic-bezier(0.1, 0.6, 0.5, 1)' },
      { transform: 'translate3d(-42px, -34px, 0)', offset: 0.56, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: 'translate3d(-12px, 0, 0)', offset: 0.78, easing: 'cubic-bezier(0.1, 0.6, 0.5, 1)' },
      { transform: 'translate3d(-3px, -6px, 0)', offset: 0.9 },
      { transform: 'none' },
    ], { duration: TUMBLE })
  }, [fell]) // eslint-disable-line react-hooks/exhaustive-deps -- only a new roll throws them
  return (
    <span className="g-die" ref={box}>
      <span className="g-tilt"><span className="g-cube" ref={cube} style={{ transform: rest }}>
        {Object.entries(FACES).map(([n, turn]) => (
          <span key={n} className="g-face" style={{ transform: `${turn} translateZ(var(--half))` }}>
            <svg viewBox="0 0 100 100">{PIPS[n].map(([cx, cy]) => <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={n === '1' ? 13 : 9.6} fill={n === '1' ? '#c22a17' : '#22303a'} />)}</svg>
          </span>
        ))}
      </span></span>
    </span>
  )
}

// `fell`: a new value for every roll that just fell, null when they only lie there.
export default function Dice({ dice, fell }) {
  return (
    <div className={`g-dice${dice.isRobber ? ' g-dice-seven' : ''}`} role="img" aria-label={`Rolled ${dice.total}${dice.isRobber ? ', the robber' : ''}`} title={`Rolled ${dice.total}`}>
      <Cube value={dice.die1} fell={fell} from={0} />
      <Cube value={dice.die2} fell={fell} from={1} />
      <b key={fell ?? 'lies'} className={`g-dice-total${fell === null ? '' : ' g-dice-land'}`}>{dice.total}</b>
    </div>
  )
}
