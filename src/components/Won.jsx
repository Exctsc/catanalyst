// In the place of the hand when someone has won: who, and the points they won with, lit one by one
// in step with the count on the board itself.
import { useEffect, useState } from 'react'
import { Settlement, City, RoadPiece } from './BoardArt'
import Icon from './Icons'
import { countPoints, COUNT } from '../game/events'

const PICTURE = {
  house: colour => <Settlement x={0} y={0} colour={colour} lit />,
  city: colour => <g transform="scale(0.86)"><City x={0} y={0} colour={colour} lit /></g>,
  road: colour => <RoadPiece x1={-12} y1={6} x2={12} y2={-6} colour={colour} />,
}

// Goes up with every piece that is lit on the board; stands at the end at once with Reduce Motion.
function Total({ steps }) {
  const [lit, setLit] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? steps.length : 0))
  useEffect(() => {
    if (lit >= steps.length) return
    const timer = setTimeout(() => setLit(lit + 1), lit === 0 ? COUNT.start : COUNT.step)
    return () => clearTimeout(timer)
  }, [lit, steps.length])
  return <b className="g-won-total" key={lit} aria-label={`${steps.reduce((sum, s) => sum + s.points, 0)} points`}>{steps.slice(0, lit).reduce((sum, s) => sum + s.points, 0)}</b>
}

export default function Won({ state, onWhy, onBoard }) {
  const { name, colour } = state.players[state.winner], [steps] = useState(() => countPoints(state, state.winner))
  return (
    <section className="g-won" style={{ '--who': colour }} role="status" aria-label={`${name} wins`}>
      <Total steps={steps} />
      <div className="g-won-how">
        <h2>{name} wins</h2>
        <ol>
          {steps.map((s, i) => (
            <li key={i} style={{ animationDelay: `${COUNT.start + i * COUNT.step}ms` }}>
              {PICTURE[s.kind] ? <svg viewBox="-19 -18 38 34" aria-hidden="true">{PICTURE[s.kind](colour)}</svg> : <Icon name={s.kind === 'army' ? 'army' : 'trophy'} size={34} />}
              <b>{s.points}</b>
            </li>
          ))}
        </ol>
      </div>
      <span className="g-won-go">
        {onWhy && <button className="g-btn g-btn-primary" onClick={onWhy}>What cost the game?</button>}
        <button className="g-btn" onClick={onBoard}>Look at the board</button>
      </span>
    </section>
  )
}
