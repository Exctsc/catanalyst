// The whole game as a strip: a lane for each player, filled as high as their points, with everything they built
// on it, and a handle to pull through it.
import { memo, useEffect, useEffectEvent, useMemo, useState } from 'react'
import { race, stretches, rest, milestones, together } from '../game/timeline'
import { SAYS } from '../game/moments'
import { Settlement, City } from './BoardArt'
import { paint } from './pictures'
import Icon from './Icons'

const LANE = 100, FOOT = 94, HIGH = 88
const NARROW = '(max-width: 720px)'

// The turns to look at again, by what happened there.
const SIGN = { discard: 'cards', road: 'road', army: 'army' }

const why = (m, players) => `${players[m.player].name}: ${SAYS[m.kinds[0].kind]}`

// Drawn once: only the handle and the shade behind it know where the replay stands.
const Signs = memo(function Signs({ signs, colours }) {
  return (
    <div className="g-strip-signs">
      {signs.map(({ stop, player, kind, x: left, y: top }) => (
        <svg key={`${stop} ${player} ${kind}`} className={`g-strip-sign g-strip-${kind}`} viewBox="-17 -17 34 34" style={{ left: `${left}%`, top: `${top}%` }} aria-hidden="true">
          {kind === 'house' ? <Settlement x={0} y={0} colour={colours[player]} /> : kind === 'city' ? <City x={0} y={0} colour={colours[player]} />
            : kind === 'won' ? <g transform="translate(-15,-15)" color="#d99a2b"><Icon name="trophy" size={30} /></g>
            : <><circle r={14.5} fill="#fff" stroke={paint(colours[player])} strokeWidth={4} /><g transform="translate(-10,-10)" color="#333d52" style={{ '--g-panel': '#fff' }}><Icon name={kind} size={20} /></g></>}
        </svg>
      ))}
    </div>
  )
})
// The moments to look at again, under the lanes: a press goes there. Those too close to tell apart share a pin
// that says how many, and further presses go through them.
const Moments = memo(function Moments({ moments, stops, players, onHint }) {
  const total = stops.length - 1, near = total * (window.matchMedia(NARROW).matches ? 0.075 : 0.026)
  return together(moments.map(m => ({ ...m, stop: stops.findLastIndex(s => s <= m.index) })), near).map(pins => {
    const says = pins.map(m => why(m, players)).join('. ')
    return (
      <button key={pins[0].index} onPointerEnter={() => onHint({ stop: pins[0].stop, text: why(pins[0], players) })} onPointerLeave={() => onHint(null)} className="g-strip-moment" data-stops={pins.map(m => m.stop).join(' ')} style={{ left: `${(pins[0].stop / total) * 100}%`, '--back': `${Math.min(100, Math.max(0, 50 + (pins[0].stop / total > 0.88 ? (pins[0].stop / total - 0.88) * 417 : pins[0].stop / total < 0.06 ? (pins[0].stop / total - 0.06) * 833 : 0)))}%`, '--who': paint(players[pins[0].player].colour) }} title={says} aria-label={says}>
        {[...new Set(pins.map(m => SIGN[m.kinds[0].kind] ?? 'hammer'))].slice(0, pins.length > 1 ? 1 : 2).map(name => <Icon key={name} name={name} size={17} />)}{pins.length > 1 && <b>×{pins.length}</b>}
      </button>
    )
  })
})

// `last`: what the move just made was, in words. `score`: a player's points as the panel shows them.
// `children`: what else can be done from here, at the end of the line over the lanes.
export default function Timeline({ at, total, starts, states, stops, actions, moments, players, last, score, children, onSeek, onDrag, held }) {
  const [playing, setPlaying] = useState(false)
  const [mark, setMark] = useState(null) // the turn under the mouse
  const [hint, setHint] = useState(null) // the pin under the mouse: { stop, text }
  const x = stop => (total ? (stop / total) * 1000 : 0)
  const colours = useMemo(() => states[0].players.map(p => p.colour), [states]), named = states[0].players
  const turns = useMemo(() => stretches(starts, total), [starts, total])
  const [areas, signs] = useMemo(() => {
    const last = states.at(-1), at = stops.map(i => states[i]), lines = race(at)
    const most = Math.max(10, ...lines.map(l => l.at(-1)[1])), high = vp => (vp / most) * HIGH, middle = i => ((i + 0.5) / lines.length) * 100
    const areas = lines.map((line, i) => { const foot = i * LANE + FOOT; return `M0,${foot}${line.map(([stop, vp]) => `H${x(stop)}V${foot - high(vp)}`).join('')}H1000V${foot}Z` })
    const signs = milestones(at).map(m => ({ ...m, x: x(m.stop) / 10, y: middle(m.player) }))
    return [areas, last.winner === null ? signs : [...signs.filter(m => m.player !== last.winner || m.stop < total * 0.99), { stop: total, player: last.winner, kind: 'won', x: 100, y: middle(last.winner) }]]
  }, [states, stops, total]) // eslint-disable-line react-hooks/exhaustive-deps -- x only depends on total

  const scale = (turns.at(-1)?.turn ?? 0) > 45 ? 10 : 5 // a number under every fifth turn, or tenth
  const now = turns.findLast(t => t.from <= at) ?? turns[0]
  const name = t => (t.player === null ? 'Setup' : `Turn ${t.turn} · ${players[t.player].name}`)
  const go = stop => { setPlaying(false); onSeek(stop) }
  const toMoment = e => { const pin = e.target.closest('[data-stops]')?.dataset.stops.split(' ').map(Number); if (pin) go(pin.find(stop => stop > at) ?? pin[0]) }
  const back = () => go((now.from < at ? now : turns.findLast(t => t.from < now.from) ?? now).from)
  const forward = () => go(turns.find(t => t.from > at)?.from ?? total)

  // Playing: rest on each move as long as it takes to see it.
  const step = useEffectEvent(() => { if (at < total) onSeek(at + 1); else setPlaying(false) })
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(step, rest(actions[stops[at] - 1]))
    return () => clearTimeout(timer)
  }, [playing, at, actions, stops])
  const onKey = useEffectEvent(e => {
    if (e.target.closest?.('button, select, a, textarea, input:not([type=range])') || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === ' ') { e.preventDefault(); setPlaying(on => !on && at < total) }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') setPlaying(false)
    if (e.shiftKey && e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); back() }
    if (e.shiftKey && e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); forward() }
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  function point(e) {
    if (e.pointerType !== 'mouse') return
    const box = e.currentTarget.getBoundingClientRect(), stop = ((e.clientX - box.left) / box.width) * total
    setMark(turns.findLast(t => t.from <= stop) ?? null)
  }
  const shown = held || !mark ? null : mark, here = { '--at': total ? at / total : 0 }
  // The sign on the sea is always about the board as it stands: why this moment is worth a look, else the last move.
  // What the mouse is over on the strip says so right there.
  const reason = moments.find(m => stops.findLastIndex(s => s <= m.index) === at), says = reason ? why(reason, named) : last ?? 'The empty island'
  const did = stops[at] - 1, said = reason ? reason.player : now.player === null ? null : actions[did]?.player ?? states[did]?.currentPlayerIndex ?? now.player // whose doing it was
  const over = held ? null : hint ? turns.findLast(t => t.from <= hint.stop) ?? now : shown, peek = over && { x: (hint ? hint.stop : (over.from + over.to) / 2) / total, turn: over.player === null ? 'Setup' : `Turn ${over.turn}`, text: hint?.text ?? players[over.player]?.name }
  return (
    <div className={`g-time${held ? ' g-time-held' : ''}`}>
      <div className="g-time-head">
        <div className="g-time-buttons">
          <button className="g-round" onClick={back} disabled={at === 0} aria-label="Turn back" title="Turn back (Shift ←)"><Icon name="first" /></button>
          <button className="g-round" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Step back" title="Step back (←)"><Icon name="back" /></button>
          <button className="g-round g-round-main" onClick={() => { if (at === total) onSeek(0); setPlaying(on => !on) }} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause (Space)' : 'Play (Space)'}><Icon name={playing ? 'pause' : 'on'} size={26} /></button>
          <button className="g-round" onClick={() => go(at + 1)} disabled={at === total} aria-label="Step forward" title="Step forward (→)"><Icon name="on" /></button>
          <button className="g-round" onClick={forward} disabled={at === total} aria-label="Turn forward" title="Turn forward (Shift →)"><Icon name="last" /></button>
        </div>
        <p className="g-time-says" style={{ '--who': said === null ? '#b9b2a6' : paint(players[said].colour) }}><b>{now.player === null ? 'Setup' : `Turn ${now.turn}`}</b> <span>{says}</span></p>
        {children}
      </div>
      <div className="g-lanes" style={{ '--lanes': players.length }}>
        <div className="g-lane-heads">
          {players.map((p, i) => <span key={i} title={p.name}><svg viewBox="-19 -20 38 32" aria-hidden="true"><Settlement x={0} y={0} colour={colours[i]} /></svg><b>{score(p)}</b></span>)}
        </div>
        <div className="g-strip g-strip-game" onPointerMove={point} onPointerLeave={() => setMark(null)}>
        <svg viewBox={`0 0 1000 ${players.length * LANE}`} preserveAspectRatio="none" aria-hidden="true">
          {areas.map((d, i) => <g key={i}><rect x={0} y={i * LANE + LANE - FOOT} width={1000} height={2 * FOOT - LANE} fill={paint(colours[i])} opacity={0.17} /><path d={d} fill={paint(colours[i])} opacity={0.82} stroke={paint(colours[i])} strokeWidth={2.5} vectorEffect="non-scaling-stroke" /></g>)}
          <rect x={x(now.from)} width={Math.max(4, x(now.to) - x(now.from))} y={0} height={players.length * LANE} fill="#fff" opacity={0.2} />
          {shown && <rect x={x(shown.from)} width={x(shown.to) - x(shown.from)} y={0} height={players.length * LANE} fill="#fff" opacity={0.12} />}
        </svg>
        <Signs signs={signs} colours={colours} />
        {peek && <span className="g-strip-peek" style={{ '--x': peek.x, '--who': over.player === null ? '#b9b2a6' : paint(players[over.player].colour) }} aria-hidden="true"><b>{peek.turn}</b> {peek.text}</span>}
        <span className="g-strip-later" style={here} />
        <span className="g-strip-head" style={here} />
        <input
          type="range" min={0} max={total} value={at} aria-label="Replay position" aria-valuetext={`${name(now)}, move ${at} of ${total}`}
          onChange={e => go(+e.target.value)}
          onPointerDown={() => onDrag(true)} onPointerUp={() => onDrag(false)} onPointerCancel={() => onDrag(false)}
        />
        {turns.filter(t => t.turn > 0 && t.turn % scale === 0 && t.turn !== turns[turns.indexOf(t) - 1]?.turn).map(t => <span key={t.from} className="g-strip-tick" style={{ left: `${(t.from / total) * 100}%` }} aria-hidden="true">{t.turn}</span>)}
        <div className="g-strip-moments" onClick={toMoment}><Moments moments={moments} stops={stops} players={named} onHint={setHint} /></div>
        </div>
      </div>
    </div>
  )
}
