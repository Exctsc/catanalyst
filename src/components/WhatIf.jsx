import { Fragment, useState } from 'react'
import { boardPieces } from '../game/gameState'
import { piecesOnlyIn } from '../game/whatif'
import HexBoard from './HexBoard'
import { Die } from './BoardArt'
import { MiniCard, MiniHand } from './Cards'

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
      <strong>What if they did something else? Press one</strong>
      <div className="g-whatif-picks">
        <button className="g-pick" onClick={onSame}>
          <DicePair dice={dice ?? { die1: 3, die2: 5 }} />
          <b>Same dice</b>
          <span>Change the move, keep every roll</span>
        </button>
        <button className="g-pick" onClick={onFresh}>
          <DicePair />
          <b>New dice</b>
          <span>Same spot, new luck</span>
        </button>
      </div>
    </>
  )
}

function Change({ real, line }) {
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

// Sidebar panel on a line: the score against the real game, and the dice left.
export function WhatIfPanel({ cmp, gone, onCompare, onRetry, onParent }) {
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
  const left = cmp.dice.slice(cmp.rolled)
  return (
    <div className="g-side-section g-whatif">
      <strong>What if · {cmp.sameDice ? 'same dice' : 'new dice'}</strong>
      <Split split={cmp.split} />
      <table className="g-table g-whatif-table">
        <thead><tr><th /><th>Real VP</th><th>VP now</th><th /></tr></thead>
        <tbody>
          {cmp.rows.map(({ real, line, changes }, i) => {
            const p = cmp.lineState.players[i]
            return (
              <Fragment key={p.id}>
                <tr>
                  <th style={{ borderLeft: `4px solid ${p.colour}` }}>{p.name}</th>
                  <td>{real.vp}</td><td><b>{line.vp}</b></td><td><Change real={real.vp} line={line.vp} /></td>
                </tr>
                {changes.length > 0 && (
                  <tr><td colSpan={4} style={{ borderLeft: `4px solid ${p.colour}` }}>
                    <div className="g-minis">{changes.map(({ card, d }) => <MiniCard key={card} card={card} count={<Change real={0} line={d} />} />)}</div>
                  </td></tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
      {cmp.since && cmp.since.all > cmp.since.same && (
        <span>{cmp.since.all === 1 ? 'The turn since then did not go' : `${cmp.since.same || 'None'} of the ${cmp.since.all} turns since then went`} as in the real game, so this gap is not from that one move alone.</span>
      )}
      <button className="g-btn g-btn-primary" onClick={onCompare}>See both boards</button>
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

// One board with its score and hands. Every piece or card count that the other
// game doesn't have is ringed.
function Side({ title, state, rows, against, other, otherRows }) {
  return (
    <section className="g-both-side" aria-label={title}>
      <h2>{title}{state.winner !== null && <span> · 🏆 {state.players[state.winner].name}</span>}</h2>
      <div className="g-both-board"><HexBoard board={state.board} hidden={state.hidden} robberHex={state.robberHex} marks={piecesOnlyIn(state, other)} {...boardPieces(state)} /></div>
      <div className="g-both-score">
        {rows.map((r, i) => (
          <div key={i} style={{ borderColor: state.players[i].colour }}>
            <span className="g-both-vp">{r.vp}<small> VP</small>{against && r.vp !== against[i].vp && <Change real={against[i].vp} line={r.vp} />}</span>
            <span>{state.longestRoad === i && <b title="Longest Road">🛣️ </b>}{state.largestArmy === i && <b title="Largest Army">⚔️ </b>}🃏 {r.cards}</span>
            <MiniHand row={r} other={otherRows[i]} />
          </div>
        ))}
      </div>
    </section>
  )
}

// Both games side by side, stepped roll by roll. `shared`: just opened from a link.
export function CompareBoards({ cmp, shared = false, note = null, onClose }) {
  const [at, setAt] = useState(cmp.rolled)
  const step = cmp.steps[at]
  return (
    <div className="g-both" role="dialog" aria-label="Compare both games">
      <header className="g-both-head">
        <Split split={cmp.split} />
        <button className="g-btn g-btn-primary" onClick={onClose}>{shared ? 'Play on from here' : 'Back to the game'}</button>
      </header>
      {note && <p className="g-note">💬 {note}</p>}
      <div className="g-both-boards">
        <Side title="Real game" state={step.real} rows={step.rows.map(r => r.real)} other={step.line} otherRows={step.rows.map(r => r.line)} />
        <Side title="What if" state={step.line} rows={step.rows.map(r => r.line)} against={step.rows.map(r => r.real)} other={step.real} otherRows={step.rows.map(r => r.real)} />
      </div>
      <footer className="g-both-foot">
        <button className="g-btn" disabled={at === 0} onClick={() => setAt(at - 1)} aria-label="One roll back">◀</button>
        <input type="range" min={0} max={cmp.rolled} value={at} onChange={e => setAt(+e.target.value)} aria-label="Roll" />
        <button className="g-btn" disabled={at === cmp.rolled} onClick={() => setAt(at + 1)} aria-label="One roll forward">▶</button>
        <span className="g-both-roll">
          {step.dice?.die1 ? <><DicePair dice={step.dice} size={34} /> Roll {at} of {cmp.rolled}</> : 'Before the next roll'}
        </span>
      </footer>
    </div>
  )
}
