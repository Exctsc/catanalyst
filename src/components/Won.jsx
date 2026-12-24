// Over the board when someone has won: who, and the points they won with, lit one by one in step
// with the count on the board itself.
import { Settlement, City, RoadPiece } from './BoardArt'
import Icon from './Icons'
import { countPoints, COUNT } from '../game/events'

const PICTURE = {
  house: colour => <Settlement x={0} y={0} colour={colour} lit />,
  city: colour => <g transform="scale(0.86)"><City x={0} y={0} colour={colour} lit /></g>,
  road: colour => <RoadPiece x1={-12} y1={6} x2={12} y2={-6} colour={colour} />,
}

export default function Won({ state, onWhy, onBoard }) {
  const { name, colour } = state.players[state.winner], steps = countPoints(state, state.winner)
  return (
    <section className="g-won" style={{ '--who': colour }} role="status" aria-label={`${name} wins`}>
      <h2>{name} wins</h2>
      <ol>
        {steps.map((s, i) => (
          <li key={i} style={{ animationDelay: `${COUNT.start + i * COUNT.step}ms` }}>
            {PICTURE[s.kind] ? <svg viewBox="-19 -18 38 34" aria-hidden="true">{PICTURE[s.kind](colour)}</svg> : <Icon name={s.kind === 'army' ? 'army' : 'trophy'} size={34} />}
            <b>{s.points}</b>
          </li>
        ))}
        <li className="g-won-total" style={{ animationDelay: `${COUNT.start + steps.length * COUNT.step}ms` }}><b>{steps.reduce((sum, s) => sum + s.points, 0)}</b></li>
      </ol>
      <span className="g-won-go">
        {onWhy && <button className="g-btn g-btn-primary" onClick={onWhy}>What cost the game?</button>}
        <button className="g-btn" onClick={onBoard}>Look at the board</button>
      </span>
    </section>
  )
}
