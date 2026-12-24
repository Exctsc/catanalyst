// The whole game as a strip: who was ahead, whose turn it was, and a handle to pull through it.
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { race, stretches, rest } from '../game/timeline'
import Icon from './Icons'

const TOP = 9, FOOT = 84, BAND = 91 // the race between the first two, the turns below the last

// The turns to look at again, by what happened there.
const SIGN = { discard: 'cards', road: 'road', army: 'army' }
const SAYS = { city: 'A city was possible', settlement: 'A settlement was possible', discard: 'Half a hand lost to a 7', road: 'Longest Road lost', army: 'Largest Army lost' }

export default function Timeline({ at, total, starts, states, stops, actions, moments, players, onSeek, onDrag, held }) {
  const [playing, setPlaying] = useState(false)
  const [mark, setMark] = useState(null) // the turn under the mouse
  const x = stop => (total ? (stop / total) * 1000 : 0)
  const turns = useMemo(() => stretches(starts, total), [starts, total])
  const rounds = useMemo(() => turns.flatMap((t, i) => (i === 0 || t.turn !== turns[i - 1].turn ? [{ from: t.from, to: turns.findLast(u => u.turn === t.turn).to, shade: t.turn % 2 ? '#5d7887' : '#3d5868' }] : [])), [turns])
  const lines = useMemo(() => {
    const most = Math.max(10, ...states.at(-1).players.map(p => p.victoryPoints)), y = vp => FOOT - (vp / most) * (FOOT - TOP)
    return race(stops.map(i => states[i])).map((line, i) => line.map(([stop, vp], k) => `${k ? 'H' : 'M'}${x(stop)}${k ? `V${y(vp) + (i - 1.5) * 1.1}` : `,${y(vp) + (i - 1.5) * 1.1}`}`).join(''))
  }, [states, stops, total]) // eslint-disable-line react-hooks/exhaustive-deps -- x only depends on total

  const now = turns.findLast(t => t.from <= at) ?? turns[0]
  const name = t => (t.player === null ? 'Setup' : `Turn ${t.turn} · ${players[t.player].name}`)
  const go = stop => { setPlaying(false); onSeek(stop) }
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
  const shown = held || !mark ? null : mark
  return (
    <div className={`g-time${held ? ' g-time-held' : ''}`}>
      <div className="g-time-buttons">
        <button className="g-round" onClick={back} disabled={at === 0} aria-label="Turn back" title="Turn back (Shift ←)"><Icon name="first" /></button>
        <button className="g-round" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Step back" title="Step back (←)"><Icon name="back" /></button>
        <button className="g-round g-round-main" onClick={() => { if (at === total) onSeek(0); setPlaying(on => !on) }} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause (Space)' : 'Play (Space)'}><Icon name={playing ? 'pause' : 'on'} size={26} /></button>
        <button className="g-round" onClick={() => go(at + 1)} disabled={at === total} aria-label="Step forward" title="Step forward (→)"><Icon name="on" /></button>
        <button className="g-round" onClick={forward} disabled={at === total} aria-label="Turn forward" title="Turn forward (Shift →)"><Icon name="last" /></button>
      </div>
      <div className="g-strip g-strip-game" style={{ '--at': total ? at / total : 0 }} onPointerMove={point} onPointerLeave={() => setMark(null)}>
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          {/* Too many turns to tell their colours apart: rounds in two shades, and the turn now in its colour. */}
          {(turns.length > 150 ? rounds : turns).map(t => <rect key={t.from} x={x(t.from)} width={Math.max(1, x(t.to) - x(t.from) - 1)} y={BAND} height={100 - BAND} fill={t.shade ?? (t.player === null ? '#8ba3b0' : players[t.player].colour)} />)}
          {turns.length > 150 && <rect x={x(now.from)} width={Math.max(5, x(now.to) - x(now.from))} y={BAND} height={100 - BAND} fill={now.player === null ? '#8ba3b0' : players[now.player].colour} />}
          {shown && <rect x={x(shown.from)} width={x(shown.to) - x(shown.from)} y={0} height={100} fill="#fff" opacity={0.1} />}
          <path d={`M0,${TOP}H1000`} stroke="#ffd873" strokeWidth={1.6} strokeDasharray="2 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={0.7} />
          {lines.map((d, i) => <path key={`under ${i}`} d={d} fill="none" stroke="#11232f" strokeWidth={6.4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
          {lines.map((d, i) => <path key={i} d={d} fill="none" stroke={players[i].colour} strokeWidth={3.8} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
        </svg>
        <span className="g-strip-later" />
        {moments.map(m => {
          const stop = stops.findLastIndex(s => s <= m.index)
          return <span key={m.index} className="g-strip-moment" style={{ left: `${(stop / total) * 100}%`, '--who': players[m.player].colour }} title={SAYS[m.kinds[0].kind]}><Icon name={SIGN[m.kinds[0].kind] ?? 'hammer'} size={15} /></span>
        })}
        <span className="g-strip-head"><i /></span>
        <span className="g-strip-label" style={{ background: now.player === null ? '#8ba3b0' : players[now.player].colour }}>{name(now)}</span>
        {shown && shown !== now && <span className="g-strip-hover" style={{ '--at': (shown.from + shown.to) / 2 / total }}>{name(shown)}</span>}
        <input
          type="range" min={0} max={total} value={at} aria-label="Replay position" aria-valuetext={`${name(now)}, move ${at} of ${total}`}
          onChange={e => go(+e.target.value)}
          onPointerDown={() => onDrag(true)} onPointerUp={() => onDrag(false)} onPointerCancel={() => onDrag(false)}
        />
      </div>
    </div>
  )
}
