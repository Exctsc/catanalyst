// What happened, in pictures: one row a move, in its player's colour. Pressing a row goes there.
import { memo, useEffect, useMemo, useRef } from 'react'
import { TerrainArt, DevCardIcon, Settlement, City, RoadPiece, Robber } from './BoardArt'
import { DicePair } from './WhatIf'
import Icon from './Icons'
import { logRow, logGroups } from '../game/logWords'
import { LAND } from './land'

const LANDS = { brick: 'hills', wood: 'forest', ore: 'mountains', wheat: 'fields', sheep: 'pasture' }
// Drawn once and used by every row: a long game has hundreds.
const Pictures = () => (
  <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
    {['hills', 'forest', 'mountains', 'fields', 'pasture', 'desert'].map(t => (
      <symbol key={t} id={`log-${t}`} viewBox="-23 -20 46 38"><rect x={-23} y={-20} width={46} height={38} rx={8} fill={LAND[t].base} /><TerrainArt terrain={t} x={0} y={0} /></symbol>
    ))}
  </svg>
)
const Land = ({ terrain }) => <svg className="g-log-card" aria-hidden="true"><use href={`#log-${terrain}`} /></svg>
const Cards = ({ cards, sign = '' }) => Object.entries(cards).map(([r, n]) => <span key={r} className="g-log-cards">{(sign || n > 1) && <b>{sign}{n}</b>}<Land terrain={LANDS[r]} /></span>)
const House = ({ colour, city = false }) => <svg className="g-log-piece" viewBox={city ? '-20 -19 42 34' : '-17 -14 36 28'} aria-hidden="true">{city ? <City x={0} y={0} colour={colour} /> : <Settlement x={0} y={0} colour={colour} />}</svg>
const Road = ({ colour }) => <svg className="g-log-piece" viewBox="-18 -14 36 28" aria-hidden="true"><RoadPiece x1={-11} y1={6} x2={11} y2={-6} colour={colour} /></svg>

function Row({ row, colour, players }) {
  const seat = name => players.find(p => p.name === name)?.colour ?? '#8aa0ad'
  switch (row.kind) {
    case 'turn': return <><House colour={seat(row.name)} /><b>{row.name}</b>{row.turn !== null && <span className="g-log-turn">{row.turn === 0 ? 'Setup' : `Turn ${row.turn}`}</span>}</>
    case 'roll': return <>{row.dice && <DicePair dice={row.dice} size={25} />}<b className={row.total === 7 ? 'g-log-seven' : undefined}>{row.total}</b></>
    case 'gain': return <><House colour={colour} /><Cards cards={row.cards} sign="+" /></>
    case 'lose': return <><House colour={colour} /><span className="g-log-out"><Cards cards={row.cards} sign="−" /></span></>
    case 'trade': return <><Cards cards={row.give} /><Icon name="on" size={13} /><Cards cards={row.get} />{row.with && <House colour={seat(row.with)} />}</>
    case 'house': return <><House colour={colour} />Settlement</>
    case 'city': return <><House colour={colour} city />City</>
    case 'road': return <><Road colour={colour} />{row.free ? 'Free road' : 'Road'}</>
    case 'robber': return <><svg className="g-log-piece" viewBox="-17 -20 34 38" aria-hidden="true"><Robber x={0} y={0} /></svg><Icon name="on" size={13} /><Land terrain={row.land} />{row.number !== null && <b>{row.number}</b>}</>
    case 'steal': return <><House colour={seat(row.from)} /><Icon name="on" size={13} /><Icon name="cards" size={22} /><Icon name="on" size={13} /><House colour={colour} /></>
    case 'dev': return <><svg className="g-log-piece" viewBox="-22 -18 44 36" aria-hidden="true"><DevCardIcon /></svg>Dev card</>
    case 'knight': return <><Icon name="sword" size={21} />Knight</>
    case 'roads': return <><Road colour={colour} /><Road colour={colour} />Road Building</>
    case 'monopoly': return <>Monopoly <Cards cards={{ [row.resource]: row.n }} /></>
    case 'plenty': return <>Year of Plenty <Cards cards={row.cards} /></>
    case 'award': return <><Icon name={row.award} size={22} /><b>{row.award === 'road' ? 'Longest Road' : 'Largest Army'}</b></>
    case 'win': return <><Icon name="trophy" size={24} /><b>Wins</b></>
    case 'moving': return null
    default: return row.text
  }
}

// One line: a move, or a roll with everything it paid (`paid`, one a player).
const Entry = memo(function Entry({ entries, later, players, onPick }) {
  const [entry, ...paid] = entries, row = logRow(entry.text), says = entries.map(e => e.text).join('. ')
  const colour = entry.playerIndex === null ? null : players[entry.playerIndex].colour
  const gains = paid.map(e => ({ ...logRow(e.text), who: e.playerIndex })).filter(e => e.kind === 'gain')
  return (
    <button
      className={`g-log-entry g-log-${row.kind}${later ? ' g-log-later' : ''}`} style={colour ? { '--who': colour } : undefined}
      disabled={!onPick} onClick={() => onPick(entry.id)} aria-label={says} title={says}
    >
      <Row row={row} colour={colour} players={players} />
      {gains.length > 0 && <span className="g-log-paid">{gains.map(({ who, cards }, i) => <span key={i}><Row row={{ kind: 'gain', cards }} colour={players[who].colour} /></span>)}</span>}
    </button>
  )
}, (a, b) => a.entries.length === b.entries.length && a.entries[0] === b.entries[0] && a.later === b.later && Boolean(a.onPick) === Boolean(b.onPick) && a.players.every((p, i) => p.colour === b.players[i].colour && p.name === b.players[i].name))

const PART = 24

// `shown`: how many entries have happened; the rest are still to come. `onPick`: go to a move, null when that is not possible.
// `open`: whether the menu it is in on a phone has been opened; closed, it costs nothing and catches up later.
export default function GameLog({ log, shown, players, onPick, open }) {
  const box = useRef(null), pick = useRef(onPick), lines = useMemo(() => logGroups(log), [log])
  useEffect(() => { pick.current = onPick })
  useEffect(() => {
    if (!open && window.matchMedia('(max-width: 720px)').matches) return
    const list = box.current, now = list?.querySelectorAll('.g-log-entry')[lines.findLastIndex(([first]) => first.id < shown)]
    if (!now) return
    // Once more when the parts it passes have been measured.
    const go = () => { list.scrollTop = shown === log.length ? list.scrollHeight : list.scrollTop + now.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2 }
    go(); const again = requestAnimationFrame(go)
    // The tray below grows and shrinks with the cards in it: what just happened stays in sight.
    const sized = new ResizeObserver(go); sized.observe(list)
    return () => { cancelAnimationFrame(again); sized.disconnect() }
  }, [log.length, shown, open, lines])
  return (
    <div className="g-log" ref={box}>
      <Pictures />
      {/* In parts, so that the ones out of sight cost nothing. */}
      {Array.from({ length: Math.ceil(lines.length / PART) }, (_, part) => (
        <div key={part} className="g-log-part">
          {lines.slice(part * PART, (part + 1) * PART).map(entries => <Entry key={entries[0].id} entries={entries} later={entries[0].id >= shown} players={players} onPick={onPick && (id => pick.current(id))} />)}
        </div>
      ))}
    </div>
  )
}
