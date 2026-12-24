// Both games as twin islands: one until the changed move, then two, and every roll of the dice between them pays both.
import { useEffect, useEffectEvent, useState } from 'react'
import { boardPieces } from '../game/gameState'
import { piecesOnlyIn } from '../game/whatif'
import { hour } from '../game/events'
import Twin from './Twin'
import Dice from './Dice'
import { ResourceIcon } from './BoardArt'
import { LAND } from './land'
import { MiniHand } from './Cards'
import { Change } from './WhatIf'
import Icon from './Icons'

const GROUND = { brick: LAND.hills.base, wood: LAND.forest.base, ore: LAND.mountains.base, wheat: LAND.fields.base, sheep: LAND.pasture.base }

// Everyone's points and hands under an island. Gold: not the same as in the other game.
function Hands({ state, rows, against, others }) {
  return (
    <div className="g-both-score">
      {rows.map((r, i) => (
        <div key={i} style={{ '--who': state.players[i].colour }} title={state.players[i].name}>
          <span className="g-both-vp">{r.vp}{against && r.vp !== against[i].vp && <Change real={against[i].vp} line={r.vp} />}</span>
          <span className="g-both-has">{state.longestRoad === i && <Icon name="road" label="Longest Road" />}{state.largestArmy === i && <Icon name="army" label="Largest Army" />}<Icon name="cards" label="Cards" /> {r.cards}</span>
          <MiniHand row={r} other={others[i]} />
        </div>
      ))}
    </div>
  )
}

// The cards the same dice have brought one game and not the other, piled up on the side that has them.
function Pile({ gap, name }) {
  const more = Object.entries(gap.cards).flatMap(([r, n]) => Array.from({ length: Math.max(0, n * Math.sign(gap.n || 1)) }, () => r))
  if (gap.n === 0) return null
  return (
    <div key={gap.n} className={`g-pile ${gap.n > 0 ? 'g-pile-line' : 'g-pile-real'}`} role="img" aria-label={`The same dice brought ${name} ${Math.abs(gap.n)} more cards in the ${gap.n > 0 ? 'what if' : 'real game'}`}>
      <span className="g-pile-cards">{more.slice(0, 7).map((r, i) => <i key={i} style={{ background: GROUND[r] }}><ResourceIcon resource={r} size={27} /></i>)}</span>
      <b>+{Math.abs(gap.n)}</b>
    </div>
  )
}

const TOP = 12, FOOT = 90

// One player's points: a single line up to the changed move, then one for each game. The handle runs over all of it:
// before the fork at -1, -2 and so on it is the one game they share.
function Fork({ cmp, who, at, onAt }) {
  const { past, steps, rolled } = cmp, name = cmp.lineState.players[who].name, colour = cmp.lineState.players[who].colour
  const cut = rolled ? Math.round(1000 * Math.min(0.5, Math.max(0.2, past.length / (past.length + rolled * 1.6)))) : 720
  const most = Math.max(10, ...steps.flatMap(s => [s.rows[who].real.vp, s.rows[who].line.vp])), y = vp => FOOT - (vp / most) * (FOOT - TOP)
  const px = i => (past.length > 1 ? (i / (past.length - 1)) * cut : 0), sx = k => cut + (rolled ? (k / rolled) * (1000 - cut) : 0)
  const before = past.map((p, i) => `${i ? 'H' : 'M'}${px(i)}${i ? `V${y(p[who])}` : `,${y(p[who])}`}`).join('')
  // Each step is the end of a roll's turn, so what was built shows from there on.
  const lane = side => { const vps = steps.map(s => s.rows[who][side].vp); return `M${cut},${y(past.at(-1)[who])}V${y(vps[0])}${vps.slice(1).map((vp, k) => `H${sx(k + 1)}V${y(vp)}`).join('')}H1000` }
  const real = lane('real'), line = lane('line'), now = steps[Math.max(0, at)].rows[who], first = -past.length
  const xAt = k => (k < 0 ? px(k - first) : sx(k)), stops = Array.from({ length: rolled - first + 1 }, (_, i) => first + i)
  const pick = x => stops.reduce((best, k) => (Math.abs(xAt(k) - x) <= Math.abs(xAt(best) - x) ? k : best), first)
  const back = steps.map((s, k) => [sx(k), y(s.rows[who].real.vp)]).reverse()
  const between = `${line}V${back[0][1]}${back.slice(1).map(([bx, by]) => `H${bx}V${by}`).join('')}Z`
  const gap = now.line.vp - now.real.vp
  // The two names at the end stand apart even where the points are close.
  const last = steps.at(-1).rows[who], middle = (y(last.line.vp) + y(last.real.vp)) / 2, apart = Math.max(13, Math.abs(y(last.line.vp) - y(last.real.vp)) / 2) * (last.line.vp < last.real.vp ? -1 : 1)
  const ends = { line: middle - apart, real: middle + apart }
  return (
    <div className="g-fork" style={{ '--who': colour, '--cut': cut / 1000, '--at': (rolled || at < 0 ? xAt(at) : cut) / 1000 }}>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <rect x={0} width={cut} height={100} fill="#fff" opacity={0.04} />
        <path d={between} fill={gap < 0 ? '#ff8a6b' : '#ffd873'} opacity={0.28} />
        <path d={before} fill="none" stroke={colour} strokeWidth={5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path d={real} fill="none" stroke="#dfe9ee" strokeWidth={3.4} strokeDasharray="3 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={line} fill="none" stroke="#ffd873" strokeWidth={5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="g-fork-cut"><b><Icon name="fork" /> {cmp.split?.turn ? `Turn ${cmp.split.turn}` : 'Here'}</b></span>
      <span className="g-fork-past">The same game</span>
      <span className="g-strip-head"><i /></span>
      <span className="g-fork-end g-fork-line" style={{ top: `${ends.line}%` }}>What if {last.line.vp}</span>
      <span className="g-fork-end g-fork-real" style={{ top: `${ends.real}%` }}>Real {last.real.vp}</span>
      <input
        type="range" min={0} max={1000} value={Math.round(rolled || at < 0 ? xAt(at) : cut)} onChange={e => onAt(pick(+e.target.value))} aria-label="Moment"
        onKeyDown={e => { const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: first, End: rolled }[e.key]; if (to === undefined) return; e.preventDefault(); e.stopPropagation(); if (to >= first && to <= rolled) onAt(to) }}
        aria-valuetext={at < 0 ? `Before they part: ${name} has ${past[at - first][who]} points` : `Roll ${at} of ${rolled}: ${name} has ${now.line.vp} points, ${now.real.vp} in the real game`}
      />
    </div>
  )
}

const BEAT = 1900 // ms on every roll while it plays

// Stepped roll by roll. `shared`: just opened from a link.
export default function CompareBoards({ cmp, shared = false, note = null, onClose }) {
  const first = -cmp.trail.length
  const [{ at, live }, setAt] = useState({ at: -1, live: false }) // it opens as one island,
  const [who, setWho] = useState(cmp.mover)
  const [playing, setPlaying] = useState(false)
  const go = next => setAt({ at: next, live: Math.abs(next - at) === 1 })
  useEffect(() => { // and tears a moment later, at once with Reduce Motion
    const timer = setTimeout(() => setAt(now => (now.at === -1 ? { at: cmp.rolled, live: false } : now)), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450)
    return () => clearTimeout(timer)
  }, [cmp.rolled])
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => { if (at >= cmp.rolled) setPlaying(false); else setAt({ at: at + 1, live: true }) }, at < 0 ? 700 : BEAT)
    return () => clearTimeout(timer)
  }, [playing, at, cmp.rolled])
  const parted = at >= 0, step = parted ? cmp.steps[at] : null, one = parted ? null : cmp.trail[at - first]
  const [realState, lineState] = parted ? [step.real, step.line] : [one, one]
  const real = parted ? step.rows.map(r => r.real) : null, line = parted ? step.rows.map(r => r.line) : null
  const halos = piecesOnlyIn(lineState, realState), ghosts = piecesOnlyIn(realState, lineState), few = halos.length + ghosts.length <= 3
  const thrown = parted ? step.dice : one.dice, dice = thrown?.die1 ? { ...thrown, isRobber: thrown.total === 7 } : null
  const falls = live && step?.dice?.total && step.dice.total !== 7 ? { total: step.dice.total, key: at } : null
  const view = (state, only, missing, side) => ({
    board: state.board, hidden: state.hidden, robberHex: state.robberHex, ...boardPieces(state), hour: hour({ ...state, winner: null }),
    halos: only, ghosts: missing, labels: few, quiet: true, live, roll: falls, pays: live && step?.pays ? { key: at, list: step.pays[side] } : null,
  })
  const won = state => state.winner !== null && <span className="g-twin-won" style={{ '--who': state.players[state.winner].colour }}><Icon name="trophy" /> {state.players[state.winner].name}</span>
  const onKey = useEffectEvent(e => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose() }
    if (e.target.matches?.('input')) return // the handle moves itself
    if (e.key === 'ArrowLeft' && at > first) go(at - 1)
    if (e.key === 'ArrowRight' && at < cmp.rolled) go(at + 1)
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="g-both g-compare" role="dialog" aria-label="Compare both games">
      <div className="g-twin-stage">
        <Twin
          parted={parted} marks={[...halos, ...ghosts]}
          real={{ title: 'Real game', points: real?.[who].vp, text: <>{cmp.split?.realTurn}{won(realState)}</>, board: view(realState, ghosts, halos, 'real'), below: parted && <Hands state={realState} rows={real} others={line} /> }}
          line={{ title: 'What if', points: line?.[who].vp, text: <>{cmp.split?.lineTurn}{won(lineState)}</>, board: view(lineState, halos, ghosts, 'line'), below: parted && <Hands state={lineState} rows={line} against={real} others={real} /> }}
        >
          {parted && <Pile gap={step.gap[who]} name={cmp.lineState.players[who].name} />}
          {dice && <Dice dice={dice} fell={live && parted ? at : null} />}
          <span className="g-twin-count">{at > 0 ? <><span className="g-desk-only">Roll </span><b>{at}</b> of {cmp.rolled}</> : parted ? null : 'One game'}</span>
        </Twin>
        {note && <p className="g-note"><Icon name="note" /> {note}</p>}
      </div>
      <footer className="g-both-foot">
        <div className="g-fork-who" role="group" aria-label="Whose points">
          {cmp.lineState.players.map((p, i) => <button key={p.id} className="g-round" style={{ '--who': p.colour }} aria-pressed={i === who} onClick={() => setWho(i)} title={p.name} aria-label={`${p.name}'s points`}>{i + 1}</button>)}
        </div>
        <Fork cmp={cmp} who={who} at={at} onAt={next => { setPlaying(false); go(next) }} />
        <div className="g-both-steps">
          <span className="g-row">
            <button className="g-round" disabled={at === first} onClick={() => go(at - 1)} aria-label="One roll back"><Icon name="back" /></button>
            <button className="g-round g-round-play" onClick={() => { if (!playing && at >= cmp.rolled) setAt({ at: -1, live: false }); setPlaying(p => !p) }} aria-label={playing ? 'Pause' : 'Play'}><Icon name={playing ? 'pause' : 'play'} size={22} /></button>
            <button className="g-round" disabled={at === cmp.rolled} onClick={() => go(at + 1)} aria-label="One roll forward"><Icon name="on" /></button>
          </span>
          <button className="g-btn g-btn-primary" onClick={onClose}>{shared ? 'Play on from here' : 'Back to the game'}</button>
        </div>
      </footer>
    </div>
  )
}
