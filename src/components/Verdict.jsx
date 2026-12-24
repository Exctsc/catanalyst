// "What cost the game?": one page for each player. The one thing to say first, large, beside the place on the board
// where it happened, then everything else that was found, each as a picture with a few words.
import { useEffect, useEffectEvent, useState } from 'react'
import { City, Settlement, RoadIcon, DevCardIcon, Robber } from './BoardArt'
import { MiniCard } from './Cards'
import Icon from './Icons'
import HexBoard from './HexBoard'
import { viewOf, flight } from '../game/viewOf'
import { headline } from '../game/headline'
import { BOARD_WIDTH, BOARD_HEIGHT } from '../game/gameRules'
import { boardPieces } from '../game/gameState'
import { countedFrom } from '../game/reasons'
import { lineSteps, lineText, lineMarks } from '../game/lineWords'

const byTrading = trades => (trades ? ` by trading ${trades.map(t => `${t.n} ${t.give} for 1 ${t.get}`).join(' and ')}` : '')
const WORDS = {
  city: ({ trades }) => `could still build a city${byTrading(trades)}`,
  settlement: ({ trades }) => `could still build a settlement${byTrading(trades)}`,
  discard: ({ n, held, had, times }) => `ended with ${held} card${held === 1 ? '' : 's'}, ${times > 1 ? `then ${times} sevens took ${n}` : had === held ? `then a 7 took ${n}` : `had ${had} when a 7 came, and lost ${n}`}`,
  road: () => 'lost Longest Road after this turn',
  army: () => 'lost Largest Army after this turn',
}

function Picture({ kind, n, colour }) {
  if (kind === 'discard') return <span className="g-moment-lost"><Icon name="cards" /><b>−{n}</b></span>
  if (kind === 'road' || kind === 'army') return <span className="g-moment-lost"><Icon name={kind === 'road' ? 'road' : 'army'} /><b>−2</b></span>
  return (
    <svg viewBox="-20 -20 40 40" width={64} height={64} aria-hidden="true">
      {kind === 'city' ? <g transform="scale(1.4)"><City x={0} y={0} colour={colour} /></g> : <g transform="scale(1.9)"><Settlement x={0} y={0} colour={colour} /></g>}
    </svg>
  )
}

const cards = n => `${n} card${n === 1 ? '' : 's'}`
const against = d => { const n = Math.round(d); return n === 0 ? 'just the average' : `${Math.abs(n)} ${n < 0 ? 'under' : 'over'} the average` }

// Where someone's points came from, as pictures.
function Points({ of, player }) {
  const house = Shape => <svg viewBox="-20 -20 40 40" width={24} height={24} aria-hidden="true"><g transform={`scale(${Shape === City ? 1.4 : 1.9})`}><Shape x={0} y={0} colour={player.colour} /></g></svg>
  return (
    <span className="g-points" style={{ borderColor: player.colour }}>
      <b>{of.vp}</b>
      {of.settlements > 0 && <span title="Settlements, 1 point each">{house(Settlement)}×{of.settlements}</span>}
      {of.cities > 0 && <span title="Cities, 2 points each">{house(City)}×{of.cities}</span>}
      {of.road > 0 && <span title="Longest Road, 2 points"><Icon name="road" /></span>}
      {of.army > 0 && <span title="Largest Army, 2 points"><Icon name="army" /></span>}
      {of.cards > 0 && <span title="Hidden victory point cards, 1 point each"><Icon name="trophy" />×{of.cards}</span>}
    </span>
  )
}
const either = list => (list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list.at(-1)}` : list[0])

// One thing that held a player back: what to show, the fact, and a second line.
// What else there was to pick at the second settlement.
function cornerWords({ free, yours, resources }) {
  if (free === null) return 'Go back to the second settlement'
  if (free.length === 0) return `At the second settlement, no free corner had ${either(resources)} any more`
  return `At the second settlement, ${free.length} free corner${free.length === 1 ? '' : 's'} had ${either(resources)}. ${free.length === 1 ? 'It' : 'The best'} had ${free[0].pips} pips, theirs ${yours}`
}

// The corners worth a ring on the board when it opens there: { marks, text }.
const cornersOf = r => (r.free?.length ? { marks: r.free.slice(0, 5).map(({ vertex }) => ({ vertex })), text: `Ringed: ${r.free.length > 5 ? 'the five best free corners' : r.free.length > 1 ? 'the free corners' : 'the only free corner'} with ${either(r.resources)}` } : null)

// Where the robber would have stopped the winner, for the board: { marks, text }.
function hexesOf({ robber, winner }, players) {
  if (!robber) return null
  const list = robber.hexes.length ? robber.hexes : robber.draw
  if (!list.length || list.length > 9) return null
  return { marks: list.map(hex => ({ hex })), text: `Ringed: the robber here would have ${robber.hexes.length ? 'stopped' : 'left only luck to'} ${players[winner].name}, on the same dice` }
}

// One step of a line of moves: what to do, as a picture.
function Step({ step, colour }) {
  const cards = o => Object.entries(o).filter(([, n]) => n).map(([r, n]) => <MiniCard key={r} card={r} count={n} />)
  if (step.kind === 'trade') return <><MiniCard card={step.give} count={step.n} /><i className="g-line-for"><Icon name="swap" /></i><MiniCard card={step.get} count={step.gets} /></>
  if (step.kind === 'yearOfPlenty' || step.kind === 'monopoly') return <><span className="g-line-sign"><Icon name={step.kind === 'monopoly' ? 'crown' : 'wheat'} /></span>{cards(step.cards)}</>
  if (step.kind === 'discard') return <><span className="g-line-sign g-line-out"><Icon name="close" /></span>{cards(step.cards)}</>
  if (step.kind === 'deal') return <span className="g-line-sign"><Icon name="swap" /></span>
  if (step.kind === 'knight') return <span className="g-line-sign"><Icon name="sword" /></span>
  return (
    <span className="g-line-piece">
      <svg viewBox="-20 -20 40 40" width={34} height={34}>
        {step.kind === 'city' && <g transform="scale(1.4)"><City x={0} y={0} colour={colour} /></g>}
        {step.kind === 'settlement' && <g transform="scale(1.9)"><Settlement x={0} y={0} colour={colour} /></g>}
        {(step.kind === 'road' || step.kind === 'roadBuilding') && <RoadIcon colour={colour} />}
        {step.kind === 'card' && <DevCardIcon />}
        {step.kind === 'rob' && <g transform="scale(1.4)"><Robber x={0} y={0} /></g>}
      </svg>
      {(step.n > 1 || step.kind === 'roadBuilding') && <b>×{step.n ?? 2}</b>}
    </span>
  )
}

// A line of moves in pictures, left to right, up to the win it ends in.
function Line({ state, line, colour, end = 'trophy' }) {
  return (
    <span className="g-line" aria-hidden="true">
      {lineSteps(state, line).map((step, i) => <span key={i} className="g-line-step" title={step.words}><Step step={step} colour={colour} /></span>)}
      {end && <span className="g-line-step g-line-end"><Icon name={end} /></span>}
    </span>
  )
}

const instead = (state, moves) => { const text = lineText(state, moves); return text ? `What they did: ${text[0].toLowerCase()}${text.slice(1)}` : 'They ended the turn' }

// What a chance hung on, and whether it would have come.
function chanceWords({ gamble, was }, state) {
  const { good, of } = gamble
  const what = gamble.kind === 'steal' ? `${good} of the ${of} cards ${state.players[gamble.victim].name} held would do (${either(gamble.cards)})`
    : `${good} of the ${of} dev cards they had not seen are victory points${gamble.need > 1 ? `, and it takes ${gamble.need}` : gamble.n > 1 ? `, and they could buy ${gamble.n}` : ''}`
  return `${what}. ${was ? 'This time it would have come' : 'This time it would not have come'}.`
}

// What another place for the robber would have done, on the loser's last turn.
function robberWords({ knight, hexes, draw, lucky, none }, how, me, name) {
  const on = list => `${knight ? `${me} still had a knight: on` : 'On'} the same dice, the robber on ${list.length === 1 ? 'one other hex' : `any of ${list.length} other hexes`} would have stopped `
  if (hexes.length) return `${on(hexes)}it that turn`
  if (draw.length) return `${on(draw)}${how === 'city' || how === 'settlement' ? `the ${how}` : 'that'}. ${name} could still win, with a lucky card`
  if (lucky.length) return 'The robber elsewhere could only have stopped it by stealing the right card'
  return none && !knight ? 'On the same dice, no other spot for the robber would have stopped it' : null
}

// What the tenth point was, as a picture.
function WonWith({ how, colour }) {
  if (how === 'city' || how === 'settlement') return <Picture kind={how} colour={colour} />
  return <span className="g-moment-lost" style={{ color: '#ffd873' }}><Icon name={{ road: 'road', army: 'army' }[how] ?? 'trophy'} /></span>
}
const WON = { city: 'with a city', settlement: 'with a settlement', road: 'with Longest Road', army: 'with Largest Army', card: 'with a victory point card' }
function finishWords({ winner, how, came, robber }, players, who) {
  const name = players[winner].name, cardsFor = came && Object.entries(came.cards).map(([r, n]) => `${n} ${r}`).join(' and ')
  return [
    came ? <span key="p" className="g-minis">{Object.entries(came.cards).map(([r, n]) => <MiniCard key={r} card={r} count={`+${n}`} />)}</span> : <WonWith key="p" how={how} colour={players[winner].colour} />,
    how ? `${name} won ${WON[how]}` : `${name} had the points when their turn came`,
    [
      came && `${cardsFor} for it came when ${came.roller === winner ? 'they' : players[came.roller].name} rolled ${came.total}.`,
      robber && robberWords(robber, how, players[who].name, name),
    ].filter(Boolean).join(' '),
  ]
}

function reasonWords(r, who, players, from) {
  if (r.kind === 'finish') return finishWords(r, players, who)
  if (r.kind === 'end') return [
    <span key="p" className="g-points-both"><Points of={r.theirs} player={players[r.winner]} /><Points of={r.mine} player={players[who]} /></span>,
    `${players[r.winner].name} won, ${r.theirs.vp} to ${r.mine.vp}`,
    r.index === null ? 'They were ahead from the start' : `They went ahead for good on turn ${r.turn}`,
  ]
  if (r.kind === 'short') return [
    <span key="p" className="g-minis">{Object.entries(r.missing).map(([res, n]) => <MiniCard key={res} card={res} count={`−${n}`} />)}</span>,
    `${Object.entries(r.missing).map(([res, n]) => `${n} ${res}`).join(' and ')} short of winning`,
    `When their last turn ended, a ${r.build} was the tenth point`,
  ]
  if (r.kind === 'missing') return [
    <span key="p" className="g-minis">{r.resources.map(res => <MiniCard key={res} card={res} count={0} />)}</span>,
    `No settlement on ${either(r.resources)} ${r.until === null ? (from === null ? 'all game' : 'since then') : `until turn ${r.until}`}`,
    r.index === null ? 'The dice never brought them any' : cornerWords(r),
  ]
  if (r.kind === 'slow') return [
    <Picture key="p" kind="settlement" colour={players[r.best.player].colour} />,
    r.turn === null ? 'Never built a new settlement or city' : `First new settlement or city on turn ${r.turn}`,
    `${players[r.best.player].name} had one on turn ${r.best.turn}`,
  ]
  if (r.kind === 'dice') return [
    <span key="p" className="g-moment-lost"><Icon name="dice" />{Math.round(r.got - r.expected) !== 0 && <b style={r.got > r.expected ? { color: '#a8dc6e' } : undefined}>{r.got > r.expected ? '+' : '−'}{Math.abs(Math.round(r.got - r.expected))}</b>}</span>,
    `${cards(r.got)} from the dice`,
    `${against(r.got - r.expected).replace(/^./, c => c.toUpperCase())} for their numbers${r.winner ? `. ${players[r.winner.player].name}: ${against(r.winner.got - r.winner.expected)}` : ''}`,
  ]
  return [
    <span key="p" className="g-moment-lost"><Icon name="thief" /><b>−{r.stolen + r.blocked}</b></span>,
    [r.stolen && `${cards(r.stolen)} stolen`, r.blocked && `${r.stolen ? r.blocked : cards(r.blocked)} blocked by the robber`].filter(Boolean).join(', '),
    r.most ? 'The most at the table' : 'Someone else lost more',
  ]
}

// What a worker finds out about one player's game: { list, early }. `list` is null until it is
// there; `early` undefined while it is still looked for, null if there is none.
const NOTHING = { list: null, early: undefined }
function useVerdict(game, who) {
  const [found, setFound] = useState(null)
  useEffect(() => {
    if (who === null) return
    const worker = new Worker(new URL('../game/verdict.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => setFound(was => ({ ...(was?.game === game && was.who === who ? was : { ...NOTHING, game, who }), ...data }))
    worker.postMessage({ game: { options: game.options, actions: game.actions }, who })
    return () => worker.terminate()
  }, [game, who])
  return found?.game === game && found.who === who ? found : NOTHING
}

// The place itself: the camera starts on the whole island and goes there.
const SHAPE = 1.42
function Scene({ state, marks, children }) {
  const to = flight(marks, { shape: SHAPE, least: 400 })
  return (
    <div className="g-scene" style={{ '--shape': SHAPE, '--isle': BOARD_WIDTH / BOARD_HEIGHT }}>
      <div className={to ? 'g-scene-isle g-scene-goes' : 'g-scene-isle'} style={to ? { transform: `translate(${to.x}%, ${to.y}%) scale(${to.scale})` } : undefined} aria-hidden="true">
        <HexBoard board={state.board} hidden={state.hidden} robberHex={state.robberHex} {...boardPieces(state)} marks={marks} halos={marks.filter(m => m.piece)} />
      </div>
      {children}
    </div>
  )
}

// What was looked through, and what was not: one line, and the rest for who asks.
function Checked({ searched, missed, early, cut, from }) {
  const unsure = searched?.unsure ?? []
  if (!searched && !missed) return from === null ? null : <p className="g-why-small">Counted from turn {from}, where the position was set up by hand.</p>
  return (
    <details className={`g-checked${unsure.length ? ' g-checked-unsure' : ''}`}>
      <summary><Icon name="search" size={18} /> {unsure.length ? `Not sure about turn ${unsure.join(', ')}` : missed ? 'How this was checked' : `No sure win in any of ${searched.turns} turns`}</summary>
      <p>Every turn was played out with every build, bank trade and card they held{searched ? ` (${searched.turns} turns)` : ''}. Trades with other players are not counted: nobody can know who would have said yes.</p>
      {unsure.length > 0 && <p>{unsure.length > 1 ? 'Those turns have' : 'That turn has'} too many ways to play to try them all. In the other {searched.turns - unsure.length} there was no sure win.</p>}
      {searched && early === null && <p>{cut ? 'Starting one turn earlier there were too many ways to try them all, so that is not sure either.' : 'Starting one turn earlier, on the same dice, gives no sure win either.'}</p>}
      {from !== null && <p>Counted from turn {from}, where the position was set up by hand.</p>}
    </details>
  )
}

// One more thing that was found: a picture, a few large words, and a line under them. With `go` a press opens the replay there.
function Card({ picture, spot, title, children, go }) {
  const body = <><span className="g-card-picture">{spot || picture}</span><b>{title}</b>{children && <span className="g-card-more">{children}</span>}</>
  return go ? <button className="g-card" onClick={go}>{body}<span className="g-card-go" aria-hidden="true">›</span></button> : <div className="g-card">{body}</div>
}

export default function Verdict({ game, states, moments, start, onOpen, onClose }) {
  const { actions } = game, last = states.at(-1), { players } = last
  const [who, setWho] = useState(start)
  const { list: why, early, cut } = useVerdict(game, who)
  const from = countedFrom(states, actions), player = players[who], won = last.winner === who
  const onKey = useEffectEvent(e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } })
  useEffect(() => {
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const first = why && headline(why, who, last), about = first?.about, kind = about?.kind
  const missed = why?.find(r => r.kind === 'missed'), searched = why?.find(r => r.kind === 'searched')
  const wonOn = missed ? [missed.turn, ...missed.again.map(w => w.turn)] : []
  // A build that would have won is said above, not among the small things.
  const again = moments.filter(m => m.player === who).flatMap(m => {
    const kinds = wonOn.includes(m.turn) ? m.kinds.filter(k => k.kind !== 'city' && k.kind !== 'settlement') : m.kinds
    return kinds.length ? [{ ...m, kinds }] : []
  }).slice(0, 6)
  const openWin = w => { const words = lineText(states[w.index], w.line); onOpen(w.index, { marks: lineMarks(w.line, player.colour), text: missed ? `${words}: ${player.name} wins` : words, play: missed ? w.line : null }, who) }

  // The scene beside the headline: where it happened, and what to ring there.
  const line = about?.line, rings = kind === 'finish' ? hexesOf(about, players) : null
  const at = states[about?.index ?? states.length - 1], marks = line ? lineMarks(line, player.colour) : rings?.marks ?? []
  const spot = (state, marks) => marks.length > 0 && <span className="g-spot-view" aria-hidden="true"><HexBoard board={state.board} hidden={state.hidden} robberHex={state.robberHex} {...boardPieces(state)} marks={marks} view={viewOf(marks, { shape: 1.8, least: 300 })} /></span>

  const others = (why ?? []).filter(r => r !== about && !['missed', 'searched'].includes(r.kind))
  const card = r => {
    if (r.kind === 'chance') return null
    const [picture, words, more] = reasonWords(r, who, players, from), ring = cornersOf(r) ?? hexesOf(r, players)
    return <Card key={r.kind + (r.until ?? '') + (r.index ?? '')} picture={picture} spot={ring && Number.isInteger(r.index) ? spot(states[r.index], ring.marks) : null} title={words} go={Number.isInteger(r.index) ? () => onOpen(r.index, ring, who) : null}>{more}</Card>
  }
  return (
    <div className="g-why" role="dialog" aria-label="What cost the game?" style={{ '--who': player.colour }}>
      <header className="g-why-head">
        <h1>What cost the game?</h1>
        <div className="g-why-who" role="group" aria-label="Whose game">
          {players.map((p, i) => (
            <button key={p.id} style={{ '--who': p.colour }} aria-pressed={i === who} onClick={() => setWho(i)}>
              <svg viewBox="-15 -13 32 27" width={36} height={31} aria-hidden="true"><Settlement x={0} y={0} colour={p.colour} /></svg>
              <span>{p.name}</span>{last.winner === i && <Icon name="trophy" size={18} label="Won" />}
            </button>
          ))}
        </div>
        <button className="g-round g-why-close" onClick={onClose} aria-label="Back to the board" autoFocus><Icon name="close" size={20} /></button>
      </header>
      <div className="g-why-page" key={who}>
        {!why && <p className="g-why-wait" role="status">Going through every turn<i /><i /><i /></p>}
        {why && (
          <section className={`g-why-first${kind === 'missed' ? ' g-why-sure' : ''}`}>
            <Scene state={at} marks={marks}>{about && Number.isInteger(about.index) && <span className="g-scene-turn">Turn {at.turn}</span>}</Scene>
            <div className="g-why-words">
              <h2>{first.big}</h2>
              {line && <Line state={at} line={line} colour={player.colour} end={kind === 'missed' ? 'trophy' : 'dice'} />}
              {line && <p>{lineText(at, line)}.</p>}
              {line && <p className="g-win-instead"><Icon name="close" size={16} /> {instead(at, about.instead)}.</p>}
              {kind === 'missed' && about.counted && <p>{about.counted.cards ? `Only for someone who had counted the dev cards: the last ${about.counted.cards} were all victory points.` : `Only for someone who had counted the ${about.counted.resource}.`}</p>}
              {kind === 'chance' && <p>{chanceWords(about, at)}</p>}
              {kind === 'finish' && <p>{reasonWords(about, who, players, from)[2]}</p>}
              {kind === 'short' && <><span className="g-minis">{Object.entries(about.missing).map(([res, n]) => <MiniCard key={res} card={res} count={`−${n}`} />)}</span><p>{reasonWords(about, who, players, from)[2]}.</p></>}
              {kind === 'end' && <><Points of={about.mine} player={player} /><Points of={about.theirs} player={players[about.winner]} /><p>{about.turn === null ? `${players[about.winner].name} was never caught.` : `${players[about.winner].name} went ahead for good there.`}</p></>}
              {won && <p>Pick someone else to see what cost them the game.</p>}
              <div className="g-row">
                {line && <button className="g-btn g-btn-primary" onClick={() => openWin(about)}><Icon name="on" size={15} /> {kind === 'missed' ? 'Play it out' : 'See it on the board'}</button>}
                {!line && about && Number.isInteger(about.index) && <button className="g-btn g-btn-primary" onClick={() => onOpen(about.index, rings, who)}><Icon name="on" size={15} /> Go to that turn</button>}
                {missed?.again.map(w => <button key={w.index} className="g-btn" onClick={() => openWin(w)} aria-label={`Turn ${w.turn}: ${lineText(states[w.index], w.line)}`}>Turn {w.turn} too</button>)}
              </div>
              <Checked searched={searched} missed={missed} early={early} cut={cut} from={from} />
            </div>
          </section>
        )}
        {why && (
          <section className="g-cards">
            {early && (() => {
              const first = early.line.length ? lineText(states[early.index], early.line) : 'Keep the cards', marks = lineMarks(early.line, player.colour)
              return (
                <Card spot={spot(states[early.index], marks)} picture={<Icon name="cards" size={64} />} title={`With hindsight, turn ${early.turn}`} go={() => onOpen(early.index, { marks, text: `With hindsight: ${first.toLowerCase()} here, and turn ${early.next.turn} wins`, play: early.moves }, who)}>
                  {first}, then end the turn. On the same dice, turn {early.next.turn} is a sure win. Nobody could have known those dice.
                </Card>
              )
            })()}
            {others.map(card)}
            {again.map(m => {
              const words = m.kinds.map(k => WORDS[k.kind](k)).join(', ')
              return <Card key={m.index} picture={m.kinds.map((k, i) => <Picture key={i} kind={k.kind} n={k.n} colour={player.colour} />)} title={`Turn ${m.turn}`} go={() => onOpen(m.index, null, who)}>{words[0].toUpperCase() + words.slice(1)}</Card>
            })}
          </section>
        )}
      </div>
    </div>
  )
}
