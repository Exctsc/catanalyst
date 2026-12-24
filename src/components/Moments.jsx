import { useState, useRef } from 'react'
import { City, Settlement } from './BoardArt'

const WORDS = {
  city: () => 'could still build a city',
  settlement: () => 'could still build a settlement',
  discard: ({ n, held, times }) => `ended with ${held} card${held === 1 ? '' : 's'}, then ${times === 1 ? 'a 7' : `${times} sevens`} took ${n}`,
  road: () => 'lost Longest Road after this turn',
  army: () => 'lost Largest Army after this turn',
}

function Picture({ kind, n, colour }) {
  if (kind === 'discard') return <span className="g-moment-lost">🃏<b>−{n}</b></span>
  if (kind === 'road' || kind === 'army') return <span className="g-moment-lost">{kind === 'road' ? '🛣️' : '⚔️'}<b>−2</b></span>
  return (
    <svg viewBox="-20 -20 40 40" width={34} height={34} aria-hidden="true">
      {kind === 'city' ? <g transform="scale(1.4)"><City x={0} y={0} colour={colour} /></g> : <g transform="scale(1.9)"><Settlement x={0} y={0} colour={colour} /></g>}
    </svg>
  )
}

// The turns of one player worth another look. A press opens the replay there.
export default function Moments({ moments, players, onOpen }) {
  const [who, setWho] = useState(null)
  const section = useRef(null)
  const list = moments.filter(m => m.player === who)
  return (
    <div className="g-side-section" ref={section}>
      <strong>Which turn cost the game?</strong>
      <span className="g-dim">Pick a player to see the turns where they could still build, or lost something.</span>
      <div className="g-row">
        {players.map((p, i) => (
          <button key={p.id} className={`g-btn${i === who ? ' g-btn-primary' : ''}`} style={{ borderColor: p.colour }} aria-pressed={i === who} onClick={() => { setWho(i === who ? null : i); section.current.scrollIntoView({ block: 'start', behavior: 'smooth' }) }}>
            {p.name} ({moments.filter(m => m.player === i).length})
          </button>
        ))}
      </div>
      {who !== null && list.length === 0 && <span className="g-dim">Nothing stands out for {players[who].name}.</span>}
      {list.map(m => {
        const words = m.kinds.map(k => WORDS[k.kind](k)).join(', ')
        return (
          <button key={m.index} className="g-moment" style={{ borderColor: players[who].colour }} onClick={() => onOpen(m.index)}>
            <span className="g-moment-pictures">{m.kinds.map((k, i) => <Picture key={i} kind={k.kind} n={k.n} colour={players[who].colour} />)}</span>
            <span><b>Turn {m.turn}</b>{words[0].toUpperCase() + words.slice(1)}</span>
          </button>
        )
      })}
    </div>
  )
}
