// Both games as twin islands: one until the changed move, then two, and every roll of the dice between them pays both.
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { boardPieces } from '../game/gameState'
import { piecesOnlyIn } from '../game/whatif'
import { hour } from '../game/events'
import { forkSigns } from '../game/timeline'
import Twin from './Twin'
import Dice from './Dice'
import { ResourceIcon, Settlement, City, RoadPiece } from './BoardArt'
import { LAND } from './land'
import { CardFace } from './Cards'
import Icon from './Icons'

const GROUND = { brick: LAND.hills.base, wood: LAND.forest.base, ore: LAND.mountains.base, wheat: LAND.fields.base, sheep: LAND.pasture.base }

// One player, both games: the points there and here, and only the cards that differ. Press it to follow them.
function Versus({ state, other, rows: { real, line, changes }, who, on, onPick }) {
  const { name, colour } = state.players[who], up = line.vp - real.vp
  const titles = [['road', 'longestRoad', 'Longest Road'], ['army', 'largestArmy', 'Largest Army']].filter(([, key]) => (state[key] === who) !== (other[key] === who)).map(([icon, key, label]) => ({ icon, label, d: state[key] === who ? 1 : -1 }))
  return (
    <button className="g-vs" style={{ '--who': colour }} aria-pressed={on} onClick={onPick} aria-label={`${name}: ${real.vp} points in the real game, ${line.vp} in the what if${changes.length ? `. Cards: ${changes.map(({ card, d }) => `${d > 0 ? '+' : '−'}${Math.abs(d)} ${card}`).join(', ')}` : ''}`}>
      <span className="g-vs-name"><svg viewBox="-15 -13 32 27" aria-hidden="true"><Settlement x={0} y={0} colour={colour} /></svg><i>{name}</i></span>
      <span className="g-vs-points" key={`${real.vp} ${line.vp}`}><b>{real.vp}</b>{up !== 0 && <><Icon name="on" size={13} /><b className="g-vs-line">{line.vp}</b></>}</span>
      <span className="g-vs-cards">
        {titles.map(({ icon, label, d }) => <span key={icon} className={d > 0 ? 'g-vs-more' : 'g-vs-less'} title={label}><i className="g-vs-title"><Icon name={icon} size={17} /></i>{d > 0 ? '+' : '−'}2</span>)}
        {changes.map(({ card, d }) => <span key={card} className={d > 0 ? 'g-vs-more' : 'g-vs-less'}><CardFace card={card} />{d > 0 ? '+' : '−'}{Math.abs(d)}</span>)}
        {titles.length + changes.length > 2 && <i className="g-vs-rest" aria-hidden="true">…</i>}
        {titles.length + changes.length === 0 ? <span className="g-vs-same">{up ? 'Same cards' : on ? 'Same in both' : 'Same'}</span> : on && <em className="g-vs-in">in What if</em>}
      </span>
    </button>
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

// One player's two games as a road that forks, with a sign wherever something was built: the way both share, then
// the real game above and the what if below. The handle runs over all of it: before the fork at -1, -2 and so on.
const MID = 52, LANE = { real: 26, line: 78 }
function Fork({ cmp, who, at, onAt }) {
  const { trail, past, steps, rolled } = cmp, { name, colour } = cmp.lineState.players[who], first = -trail.length
  const cut = rolled ? Math.round(1000 * Math.min(0.5, Math.max(0.24, past.length / (past.length + rolled * 1.6)))) : 720
  const px = i => (trail.length > 1 ? (i / (trail.length - 1)) * cut : 0), sx = k => cut + (rolled ? 40 + (k / rolled) * (930 - cut) : 0)
  const xAt = k => (k < 0 ? px(k - first) : k === 0 ? cut : sx(k)), stops = Array.from({ length: rolled - first + 1 }, (_, i) => first + i)
  const pick = x => stops.reduce((best, k) => (Math.abs(xAt(k) - x) <= Math.abs(xAt(best) - x) ? k : best), first)
  const signs = useMemo(() => forkSigns(cmp, who), [cmp, who])
  const last = steps.at(-1).rows[who], now = steps[Math.max(0, at)].rows[who], here = xAt(at)
  const way = side => { const y = MID + (side === 'real' ? -4 : 4); return `M4,${y}H${cut}C${cut + 26},${y} ${cut + 14},${LANE[side]} ${cut + 40},${LANE[side]}H1000` }
  // Signs that fall on one another stand side by side.
  const spread = list => list.reduce((out, m) => [...out, { ...m, x: Math.max(m.x, (out.at(-1)?.x ?? -99) + 40) }], [])
  const placed = [...spread(signs.trunk.map(m => ({ ...m, x: px(m.stop), y: MID }))), ...['real', 'line'].flatMap(side => spread(signs[side].map(m => ({ ...m, side, x: sx(Math.max(0, m.stop)) + (m.stop ? 0 : 12), y: LANE[side] }))))]
  return (
    <div className="g-fork" style={{ '--who': colour, '--cut': cut / 1000, '--at': here / 1000 }}>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        {[['#0a1a26', 13], [null, 7]].map(([under, width]) => (
          <g key={width} fill="none" strokeWidth={width} strokeLinecap="round">
            <path d={way('real')} stroke={under ?? '#dfe9ee'} vectorEffect="non-scaling-stroke" />
            <path d={way('line')} stroke={under ?? '#ffd873'} vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>
      {placed.map(({ stop, side, kind, x, y }, i) => (
        <svg key={`${side} ${stop} ${kind} ${i}`} className={`g-fork-sign g-strip-${kind}`} viewBox="-17 -17 34 34" style={{ left: `${x / 10}%`, top: `${y}%` }} aria-hidden="true">
          {kind === 'house' ? <Settlement x={0} y={0} colour={colour} /> : kind === 'city' ? <City x={0} y={0} colour={colour} />
            : kind === 'laid' ? <RoadPiece x1={-11} y1={9} x2={11} y2={-5} colour={colour} />
            : <><circle r={14.5} fill="#fff7e2" stroke={colour} strokeWidth={4} /><g transform="translate(-10,-10)" color="#1c1606"><Icon name={kind} size={20} /></g></>}
        </svg>
      ))}
      <span className="g-fork-cut"><Icon name="fork" size={15} /> {cmp.split?.turn ? `Turn ${cmp.split.turn}` : 'Here'}</span>
      <span className="g-strip-head"><i /></span>
      <span className="g-fork-end g-fork-real" style={{ top: `${LANE.real}%` }}><b>{last.real.vp}</b> Real</span>
      <span className="g-fork-end g-fork-line" style={{ top: `${LANE.line}%` }}><b>{last.line.vp}</b> What if</span>
      <input
        type="range" min={0} max={1000} value={Math.round(here)} onChange={e => onAt(pick(+e.target.value))} aria-label="Moment"
        onKeyDown={e => { const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: first, End: rolled }[e.key]; if (to === undefined) return; e.preventDefault(); e.stopPropagation(); if (to >= first && to <= rolled) onAt(to) }}
        aria-valuetext={at < 0 ? `Before they part: ${name} has ${past[at - first][who]} points` : `Roll ${at} of ${rolled}: ${name} has ${now.line.vp} points, ${now.real.vp} in the real game`}
      />
    </div>
  )
}

// A whole turn in a caption: what goes without saying is left out.
const said = words => words?.replaceAll(' with the bank', '').replace('moved the robber to', 'robber to').replace(/stole a card from (.+?)(?=,|$)/, 'took a card').replaceAll('a development card', 'a dev card')
const Said = ({ words, children }) => <span className={words?.length > 58 ? 'g-said-long' : undefined}>{words}{children}</span>
const BEAT = 1900 // ms on every roll while it plays

// Stepped roll by roll. `shared`: just opened from a link.
export default function CompareBoards({ cmp, shared = false, note = null, onClose }) {
  const first = -cmp.trail.length
  const [{ at, live }, setAt] = useState({ at: -1, live: false }) // it opens as one island,
  const [who, setWho] = useState(cmp.mover)
  const [playing, setPlaying] = useState(false)
  const [large, setLarge] = useState(null) // on a phone: the one board shown large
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
  const rows = parted ? step.rows : one.players.map((p, i) => { const same = { vp: cmp.past[at - first][i] }; return { real: same, line: same, changes: [] } })
  const halos = piecesOnlyIn(lineState, realState), ghosts = piecesOnlyIn(realState, lineState)
  const thrown = parted ? step.dice : one.dice, dice = thrown?.die1 ? { ...thrown, isRobber: thrown.total === 7 } : null
  const falls = live && step?.dice?.total && step.dice.total !== 7 ? { total: step.dice.total, key: at } : null
  const light = Math.min(3, hour({ ...realState, winner: null })) // day, and the same over both: only the games differ
  const view = (state, only, missing, side) => ({
    board: state.board, hidden: state.hidden, robberHex: state.robberHex, ...boardPieces(state), hour: light,
    halos: only, ghosts: missing, quiet: true, live, roll: falls, pays: live && step?.pays ? { key: at, list: step.pays[side] } : null,
  })
  const legend = (only, missing, other) => only.length + missing.length > 0 && (
    <ul className="g-twin-legend">
      {only.length > 0 && <li><i className="g-only" />Only here</li>}
      {missing.length > 0 && <li><i className="g-gone" />Only in {other}</li>}
    </ul>
  )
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
          one={parted ? large : null} onPick={side => setLarge(now => (window.innerWidth > 720 ? null : now === null ? side : side === 'real' ? 'line' : 'real'))}
          parted={parted} className={parted && rows[who].real.vp === rows[who].line.vp ? 'g-twin-level' : ''}
          real={{ title: 'Real game', points: parted ? rows[who].real.vp : undefined, whose: cmp.lineState.players[who], text: <Said words={said(cmp.split?.realTurn)}>{won(realState)}</Said>, legend: legend(ghosts, halos, 'What if'), board: view(realState, ghosts, halos, 'real') }}
          line={{ title: 'What if', points: parted ? rows[who].line.vp : undefined, whose: cmp.lineState.players[who], text: <Said words={said(cmp.split?.lineTurn)}>{won(lineState)}</Said>, legend: legend(halos, ghosts, 'the real game'), board: view(lineState, halos, ghosts, 'line') }}
        >
          {parted && <Pile gap={step.gap[who]} name={cmp.lineState.players[who].name} />}
          {dice && <Dice dice={dice} fell={live && parted ? at : null} near />}
          <span className="g-twin-count">{at > 0 ? <><span className="g-desk-only">Roll </span><b>{at}</b> of {cmp.rolled}</> : parted ? null : 'One game'}</span>
        </Twin>
        {parted && <button className="g-btn g-twin-both" onClick={() => setLarge(now => (now ? null : 'line'))}>{large ? 'Both' : 'Large'}</button>}
        {note && <p className="g-note"><Icon name="note" /> {note}</p>}
      </div>
      <footer className="g-both-foot">
        <div className="g-versus" role="group" aria-label="Whose game to follow">
          {rows.map((r, i) => <Versus key={i} state={lineState} other={realState} rows={r} who={i} on={i === who} onPick={() => setWho(i)} />)}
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
