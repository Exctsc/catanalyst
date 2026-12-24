import { useState } from 'react'
import { Die, Settlement } from './BoardArt'
import { MiniCard } from './Cards'

// A pair of dice; no value draws a question mark instead of pips.
export function DicePair({ dice, size = 26 }) {
  return (
    <svg viewBox="-24 -12 48 24" width={size * 2} height={size} aria-hidden="true">
      <Die value={dice?.die1} x={-11} r={10} />
      <Die value={dice?.die2} x={11} r={10} />
      {!dice && [-11, 11].map(x => (
        <text key={x} x={x} y={1} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={800} fill="#2b2118">?</text>
      ))}
    </svg>
  )
}

// Replay panel: start a line from the position on screen.
export function WhatIfButtons({ dice, onSame, onFresh }) {
  return (
    <>
      <strong>Try another move here</strong>
      <div className="g-whatif-picks">
        <button className="g-pick" onClick={onSame}>
          <DicePair dice={dice ?? { die1: 3, die2: 5 }} />
          <b>Same dice</b>
          <span>Every roll stays</span>
        </button>
        <button className="g-pick" onClick={onFresh}>
          <DicePair />
          <b>New dice</b>
          <span>New luck</span>
        </button>
      </div>
    </>
  )
}

export function Change({ real, line }) {
  const d = line - real
  if (d === 0) return <i className="g-change">=</i>
  return <i className={`g-change ${d > 0 ? 'g-up' : 'g-down'}`}>{d > 0 ? `+${d}` : `−${-d}`}</i>
}

function Split({ split }) {
  if (!split) return null
  return (
    <div className="g-split">
      <span><b>{split.turn ? `Real game, turn ${split.turn}` : 'Real game'}</b>{split.realTurn}</span>
      <span><b>What if</b>{split.lineTurn}</span>
    </div>
  )
}

// Over the sea beside the island: this is not the real game, and the way to see the two next to each other.
export function WhatIfSign({ sameDice, onCompare }) {
  return (
    <div className="g-other">
      <b>What if</b>
      <span><DicePair dice={sameDice ? { die1: 3, die2: 5 } : null} size={20} /> {sameDice ? 'Same dice' : 'New dice'}</span>
      <button className="g-btn g-btn-primary" onClick={onCompare}>See both boards</button>
    </div>
  )
}

// Sidebar panel on a line: whose cards differ from the real game (the points do so above it), and the dice left.
export function WhatIfPanel({ cmp, gone, onRetry, onParent }) {
  const [peek, setPeek] = useState(false)
  if (!cmp) {
    return (
      <div className="g-side-section">
        <strong>What if</strong>
        <span className="g-dim">{gone
          ? 'The game this came from was deleted, so there is nothing to compare with.'
          : 'The real game was changed before this point, so the two no longer line up.'}</span>
        {!gone && <button className="g-btn" onClick={onParent}>Open the real game</button>}
      </div>
    )
  }
  const left = cmp.dice.slice(cmp.rolled), apart = cmp.rows.flatMap(({ changes }, i) => (changes.length ? [{ player: cmp.lineState.players[i], changes }] : []))
  return (
    <div className="g-side-section g-whatif">
      <strong>Cards, against the real game</strong>
      {apart.length ? (
        <ul className="g-gaps">
          {apart.map(({ player, changes }) => (
            <li key={player.id}>
              <svg className="g-phouse" viewBox="-15 -13 32 27" role="img" aria-label={player.name}><Settlement x={0} y={0} colour={player.colour} /></svg>
              <span className="g-minis">{changes.map(({ card, d }) => <MiniCard key={card} card={card} count={<Change real={0} line={d} />} />)}</span>
            </li>
          ))}
        </ul>
      ) : <span className="g-dim">Everyone holds the same as there, so far.</span>}
      {cmp.since && cmp.since.all > cmp.since.same && (
        <span>{cmp.since.all === 1 ? 'The turn since then did not go' : `${cmp.since.same || 'None'} of the ${cmp.since.all} turns since then went`} as in the real game, so this gap is not from that one move alone.</span>
      )}
      <Split split={cmp.split} />
      {cmp.sameDice && (
        <>
          <span className="g-dim">
            {left.length ? `${left.length} real roll${left.length === 1 ? '' : 's'} still to come` : 'The real game has no more rolls. New dice from here.'}
            {left.length > 0 && <> · <button className="g-link" onClick={() => setPeek(p => !p)}>{peek ? 'hide' : 'show'}</button></>}
          </span>
          {peek && left.length > 0 && <div className="g-coming">{left.map((d, i) => <span key={i} className={d.total === 7 ? 'g-seven' : undefined}>{d.total}</span>)}</div>}
        </>
      )}
      <div className="g-row">
        <button className="g-btn" onClick={onRetry}>Try another move</button>
        <button className="g-btn" onClick={onParent}>Open the real game</button>
      </div>
    </div>
  )
}
