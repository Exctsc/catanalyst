// Both games side by side: the same dice, one move changed, and where they part.
import { useEffect, useEffectEvent, useState } from 'react'
import { boardPieces } from '../game/gameState'
import { piecesOnlyIn } from '../game/whatif'
import HexBoard from './HexBoard'
import { MiniHand } from './Cards'
import { Change, DicePair } from './WhatIf'
import Icon from './Icons'

// One board with its score and hands. What the other game does not have stands in gold, and
// what only the other one has is an empty place.
function Side({ kind, title, text, state, rows, against, other, otherRows, live, roll }) {
  const halos = piecesOnlyIn(state, other), ghosts = piecesOnlyIn(other, state)
  return (
    <section className={`g-both-side g-both-${kind}`} aria-label={title}>
      <header>
        <h2>{title}{state.winner !== null && <span style={{ color: state.players[state.winner].colour }}> <Icon name="trophy" /> {state.players[state.winner].name}</span>}</h2>
        {text && <p>{text}</p>}
      </header>
      <div className="g-both-board"><HexBoard board={state.board} hidden={state.hidden} robberHex={state.robberHex} halos={halos} ghosts={ghosts} labels={halos.length + ghosts.length <= 3} live={live} roll={live ? roll : null} {...boardPieces(state)} /></div>
      <div className="g-both-score">
        {rows.map((r, i) => (
          <div key={i} style={{ '--who': state.players[i].colour }} title={state.players[i].name}>
            <span className="g-both-vp">{r.vp}{against && r.vp !== against[i].vp && <Change real={against[i].vp} line={r.vp} />}</span>
            <span className="g-both-has">{state.longestRoad === i && <Icon name="road" label="Longest Road" />}{state.largestArmy === i && <Icon name="army" label="Largest Army" />}<Icon name="cards" label="Cards" /> {r.cards}</span>
            <MiniHand row={r} other={otherRows[i]} />
          </div>
        ))}
      </div>
    </section>
  )
}

const TOP = 12, FOOT = 90

// One player's points: a single line up to the changed move, then one for each game.
function Fork({ cmp, who, at, onAt }) {
  const { past, steps, rolled } = cmp, name = cmp.lineState.players[who].name, colour = cmp.lineState.players[who].colour
  const cut = rolled ? Math.round(1000 * Math.min(0.5, Math.max(0.2, past.length / (past.length + rolled * 1.6)))) : 720
  const most = Math.max(10, ...steps.flatMap(s => [s.rows[who].real.vp, s.rows[who].line.vp])), y = vp => FOOT - (vp / most) * (FOOT - TOP)
  const px = i => (past.length > 1 ? (i / (past.length - 1)) * cut : 0), sx = k => cut + (rolled ? (k / rolled) * (1000 - cut) : 0)
  const before = past.map((p, i) => `${i ? 'H' : 'M'}${px(i)}${i ? `V${y(p[who])}` : `,${y(p[who])}`}`).join('')
  // Each step is the end of a roll's turn, so what was built shows from there on.
  const lane = side => { const vps = steps.map(s => s.rows[who][side].vp); return `M${cut},${y(past.at(-1)[who])}V${y(vps[0])}${vps.slice(1).map((vp, k) => `H${sx(k + 1)}V${y(vp)}`).join('')}H1000` }
  const real = lane('real'), line = lane('line'), now = steps[at].rows[who]
  const back = steps.map((s, k) => [sx(k), y(s.rows[who].real.vp)]).reverse()
  const between = `${line}V${back[0][1]}${back.slice(1).map(([bx, by]) => `H${bx}V${by}`).join('')}Z`
  const gap = now.line.vp - now.real.vp
  // The two names at the end stand apart even where the points are close.
  const last = steps.at(-1).rows[who], middle = (y(last.line.vp) + y(last.real.vp)) / 2, apart = Math.max(13, Math.abs(y(last.line.vp) - y(last.real.vp)) / 2) * (last.line.vp < last.real.vp ? -1 : 1)
  const ends = { line: middle - apart, real: middle + apart }
  return (
    <div className="g-fork" style={{ '--who': colour, '--cut': cut / 1000, '--at': (rolled ? sx(at) : 1000) / 1000 }}>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <rect x={0} width={cut} height={100} fill="#fff" opacity={0.04} />
        <path d={between} fill={gap < 0 ? '#ff8a6b' : '#ffd873'} opacity={0.28} />
        <path d={before} fill="none" stroke={colour} strokeWidth={5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path d={real} fill="none" stroke="#dfe9ee" strokeWidth={3.4} strokeDasharray="3 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={line} fill="none" stroke="#ffd873" strokeWidth={5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="g-fork-cut"><b><Icon name="fork" /> {cmp.split?.turn ? `Turn ${cmp.split.turn}` : 'Here'}</b></span>
      <span className="g-fork-past">The same game</span>
      {rolled > 0 && <span className="g-strip-head"><i /></span>}
      <span className="g-fork-end g-fork-line" style={{ top: `${ends.line}%` }}>What if {last.line.vp}</span>
      <span className="g-fork-end g-fork-real" style={{ top: `${ends.real}%` }}>Real {last.real.vp}</span>
      {rolled > 0 && <input type="range" min={0} max={rolled} value={at} onChange={e => onAt(+e.target.value)} aria-label="Roll" aria-valuetext={`Roll ${at} of ${rolled}: ${name} has ${now.line.vp} points, ${now.real.vp} in the real game`} />}
    </div>
  )
}

// Stepped roll by roll. `shared`: just opened from a link.
export default function CompareBoards({ cmp, shared = false, note = null, onClose }) {
  const [{ at, live }, setAt] = useState({ at: cmp.rolled, live: false })
  const [who, setWho] = useState(cmp.mover)
  const step = cmp.steps[at], go = next => setAt({ at: next, live: Math.abs(next - at) === 1 })
  const real = step.rows.map(r => r.real), line = step.rows.map(r => r.line)
  const [side, setSide] = useState('line') // on a phone there is room for one board: press to flip between them
  const alike = piecesOnlyIn(step.real, step.line).length + piecesOnlyIn(step.line, step.real).length === 0
  const roll = step.dice?.total && step.dice.total !== 7 ? { total: step.dice.total, key: at } : null
  const onKey = useEffectEvent(e => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose() }
    if (e.target.matches?.('input')) return // the handle moves itself
    if (e.key === 'ArrowLeft' && at > 0) go(at - 1)
    if (e.key === 'ArrowRight' && at < cmp.rolled) go(at + 1)
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="g-both g-compare" role="dialog" aria-label="Compare both games">
      {note && <p className="g-note"><Icon name="note" /> {note}</p>}
      <div className="g-both-flip" role="group" aria-label="Which game">
        <button aria-pressed={side === 'real'} onClick={() => setSide('real')}>Real game</button>
        <button aria-pressed={side === 'line'} onClick={() => setSide('line')}>What if</button>
      </div>
      <div className={`g-both-boards g-both-show-${side}`}>
        {alike && <p className="g-both-alike"><Icon name="check" /> {at === 0 || cmp.rolled === 0 ? 'No piece differs yet' : 'Every piece is the same here'}</p>}
        <Side kind="real" title="Real game" text={cmp.split?.realTurn} state={step.real} rows={real} other={step.line} otherRows={line} live={live} roll={roll} />
        <Side kind="line" title="What if" text={cmp.split?.lineTurn} state={step.line} rows={line} against={real} other={step.real} otherRows={real} live={live} roll={roll} />
      </div>
      <footer className="g-both-foot">
        <div className="g-fork-who" role="group" aria-label="Whose points">
          {cmp.lineState.players.map((p, i) => <button key={p.id} className="g-round" style={{ '--who': p.colour }} aria-pressed={i === who} onClick={() => setWho(i)} title={p.name} aria-label={`${p.name}'s points`}>{i + 1}</button>)}
        </div>
        <Fork cmp={cmp} who={who} at={at} onAt={go} />
        <div className="g-both-steps">
          <span className="g-both-roll">{step.dice?.die1 ? <><DicePair dice={step.dice} size={30} /> Roll {at} of {cmp.rolled}</> : cmp.rolled ? 'Where they part' : null}</span>
          <span className="g-row">
            {cmp.rolled > 0 && <button className="g-round" disabled={at === 0} onClick={() => go(at - 1)} aria-label="One roll back"><Icon name="back" /></button>}
            {cmp.rolled > 0 && <button className="g-round" disabled={at === cmp.rolled} onClick={() => go(at + 1)} aria-label="One roll forward"><Icon name="on" /></button>}
            <button className="g-btn g-btn-primary" onClick={onClose}>{shared ? 'Play on from here' : 'Back to the game'}</button>
          </span>
        </div>
      </footer>
    </div>
  )
}
