// In the place of the hand when someone has won: who, and the points they won with, lit one by one
// in step with the count on the board itself.
import { useEffect, useState } from 'react'
import { Settlement, City, RoadPiece } from './BoardArt'
import { paint } from './pictures'
import Icon from './Icons'
import { countPoints, COUNT } from '../game/events'

const PICTURE = {
  house: colour => <Settlement x={0} y={0} colour={colour} />,
  city: colour => <g transform="scale(0.86)"><City x={0} y={0} colour={colour} /></g>,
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

// The steps of a kind together: three houses are one thing to read, and lit one after the other.
const WORD = { house: ['settlement', 'settlements'], city: ['city', 'cities'], road: ['Longest Road'], army: ['Largest Army'], cards: ['victory card', 'victory cards'] }
const grouped = steps => [...new Set(steps.map(s => s.kind))].map(kind => {
  const own = steps.flatMap((s, i) => (s.kind === kind ? [{ ...s, i }] : [])), points = own.reduce((sum, s) => sum + s.points, 0), n = kind === 'cards' ? points : own.length
  return { kind, own, points, word: WORD[kind].length > 1 ? `${n} ${WORD[kind][n === 1 ? 0 : 1]}` : WORD[kind][0] }
})

export default function Won({ state, onWhy, onBoth, onBoard }) {
  const { name, colour } = state.players[state.winner], [steps] = useState(() => countPoints(state, state.winner))
  return (
    <section className="g-won" style={{ '--who': paint(colour) }} role="status" aria-label={`${name} wins`}>
      <Total steps={steps} />
      <div className="g-won-how">
        <h2>{name} wins</h2>
        <ol>
          {grouped(steps).map(({ kind, own, points, word }) => (
            <li key={kind} style={{ animationDelay: `${COUNT.start + own[0].i * COUNT.step}ms` }}>
              <span>{own.map(({ i }) => <i key={i} style={{ animationDelay: `${COUNT.start + i * COUNT.step}ms` }}>{PICTURE[kind] ? <svg viewBox="-19 -18 38 34" aria-hidden="true">{PICTURE[kind](colour)}</svg> : <Icon name={kind === 'army' ? 'army' : 'trophy'} size={34} />}</i>)}<b>+{points}</b></span>
              <small>{word}</small>
            </li>
          ))}
        </ol>
      </div>
      <span className="g-won-go">
        {/* On a what-if the thing to see is the real game beside it. */}
        {onBoth ? <button className="g-btn g-btn-primary" onClick={onBoth}>See both boards</button> : onWhy && <button className="g-btn g-btn-primary" onClick={onWhy}>What cost the game?</button>}
        <button className="g-btn" onClick={onBoard}>Look at the board</button>
      </span>
    </section>
  )
}
