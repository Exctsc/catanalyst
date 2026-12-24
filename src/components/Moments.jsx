import { useEffect, useState, useRef } from 'react'
import { City, Settlement, RoadIcon, DevCardIcon, Robber } from './BoardArt'
import { MiniCard } from './Cards'
import Icon from './Icons'
import HexBoard from './HexBoard'
import { viewOf } from '../game/viewOf'
import { boardPieces } from '../game/gameState'
import { countedFrom } from '../game/reasons'
import { lineSteps, lineText, lineMarks, oddsText } from '../game/lineWords'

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
    <svg viewBox="-20 -20 40 40" width={34} height={34} aria-hidden="true">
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

// The corner of the board a line is about, ringed.
function Spot({ state, marks }) {
  if (!marks.length) return null
  return <span className="g-spot-view" aria-hidden="true"><HexBoard board={state.board} hidden={state.hidden} robberHex={state.robberHex} {...boardPieces(state)} marks={marks} view={viewOf(marks)} /></span>
}

const instead = (state, moves) => { const text = lineText(state, moves); return text ? `What they did: ${text[0].toLowerCase()}${text.slice(1)}` : 'They ended the turn' }

// A win they let go, or nearly had: where, the moves in pictures and in words, and what they did.
function Win({ r, states, player, onOpen }) {
  const missed = r.kind === 'missed', state = states[r.index], text = lineText(state, r.line), marks = lineMarks(r.line, player.colour)
  const open = w => { const words = lineText(states[w.index], w.line); onOpen(w.index, { marks: lineMarks(w.line, player.colour), text: missed ? `${words}: ${player.name} wins` : words, play: missed ? w.line : null }) }
  return (
    <div className={`g-win${missed ? ' g-win-sure' : ''}`} style={{ '--who': player.colour }}>
      <button className="g-win-open" onClick={() => open(r)}>
        <Spot state={state} marks={marks} />
        <b className="g-win-title">{missed ? `Turn ${r.turn} was a win` : `Turn ${r.turn}: ${oddsText(r.odds)} to win`}<span aria-hidden="true">›</span></b>
        <Line state={state} line={r.line} colour={player.colour} end={missed ? 'trophy' : 'dice'} />
        <span>{text}.</span>
        <span className="g-win-instead"><Icon name="close" size={14} /> {instead(state, r.instead)}.</span>
        {missed && r.counted && <span>{r.counted.cards ? `Only for someone who had counted the dev cards: the last ${r.counted.cards} were all victory points.` : `Only for someone who had counted the ${r.counted.resource}.`}</span>}
        {!missed && <span>{chanceWords(r, state)}</span>}
      </button>
      {missed && r.again.length > 0 && (
        <span className="g-win-again">
          Also a win:
          {r.again.map(w => <button key={w.index} onClick={() => open(w)} aria-label={`Turn ${w.turn}: ${lineText(states[w.index], w.line)}`}>Turn {w.turn}</button>)}
        </span>
      )}
    </div>
  )
}

// What a chance hung on, and whether it would have come.
function chanceWords({ gamble, was }, state) {
  const { good, of } = gamble
  const what = gamble.kind === 'steal' ? `${good} of the ${of} cards ${state.players[gamble.victim].name} held would do (${either(gamble.cards)})`
    : `${good} of the ${of} dev cards they had not seen are victory points${gamble.need > 1 ? `, and it takes ${gamble.need}` : gamble.n > 1 ? `, and they could buy ${gamble.n}` : ''}`
  return `${what}. ${was ? 'This time it would have come' : 'This time it would not have come'}.`
}

// The turn before: only with hindsight, so it says so.
function Earlier({ early, state, player, onOpen }) {
  const { line, next, turn, index, moves } = early, first = line.length ? lineText(state, line) : 'Keep the cards', marks = lineMarks(line, player.colour)
  return (
    <div className="g-win" style={{ '--who': player.colour }}>
      <button className="g-win-open" onClick={() => onOpen(index, { marks, text: `With hindsight: ${first.toLowerCase()} here, and turn ${next.turn} wins`, play: moves })}>
        <Spot state={state} marks={marks} />
        <b className="g-win-title">With hindsight, turn {turn}<span aria-hidden="true">›</span></b>
        <Line state={state} line={line} colour={player.colour} end="" />
        <span>{first}, then end the turn. On the same dice, turn {next.turn} is a sure win. Nobody could have known those dice.</span>
      </button>
    </div>
  )
}

// What was looked through when no sure win was found, so that silence is not mistaken for a verdict.
function Searched({ turns, unsure, early, cut }) {
  return (
    <div className="g-moment">
      <span className="g-moment-pictures"><span className="g-moment-lost"><Icon name="search" /></span></span>
      <span>
        <b>{unsure.length ? `Not sure about turn ${unsure.join(', ')}` : 'Never had a sure win in one turn'}</b>
        {unsure.length ? `Too many ways to play ${unsure.length > 1 ? 'them' : 'it'} to try them all. In the other ${turns - unsure.length} turns there was no sure win` : `All ${turns} turns tried, with every build, bank trade and card they held`}. Trades with other players are not counted.
        {early === undefined ? <i className="g-thinking"> Now starting one turn earlier…</i> : early === null && (cut ? ' Starting one turn earlier there were too many ways to try them all, so not sure about that.' : ' Starting one turn earlier, on the same dice, gives none either.')}
      </span>
    </div>
  )
}

// What another place for the robber would have done, on the loser's last turn.
function robberWords({ knight, hexes, draw, lucky, none }, how, me, name) {
  const on = list => `${knight ? `${me} still had a knight: on` : 'On'} the same dice, the robber on ${list.length === 1 ? 'one other hex' : `any of ${list.length} other hexes`} would have stopped `
  if (hexes.length) return `${on(hexes)}it that turn`
  if (draw.length) return `${on(draw)}${how === 'city' || how === 'settlement' ? `the ${how}` : 'that'}. ${name} could still win, with a lucky card`
  if (lucky.length) return 'The robber elsewhere could only have stopped it by stealing the right card'
  return none && !knight ? 'On the same dice, no other spot for the robber would have stopped it' : null
}

const WON = { city: 'with a city', settlement: 'with a settlement', road: 'with Longest Road', army: 'with Largest Army', card: 'with a victory point card' }
function finishWords({ winner, how, came, robber }, players, who) {
  const name = players[winner].name, cardsFor = came && Object.entries(came.cards).map(([r, n]) => `${n} ${r}`).join(' and ')
  return [
    came ? <span key="p" className="g-minis">{Object.entries(came.cards).map(([r, n]) => <MiniCard key={r} card={r} count={`+${n}`} />)}</span> : <span key="p" className="g-moment-lost"><Icon name="flag" /></span>,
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
    null,
    `${players[r.winner].name} won, ${r.theirs.vp} to ${r.mine.vp}`,
    <span key="m"><Points of={r.mine} player={players[who]} /><Points of={r.theirs} player={players[r.winner]} />{r.index === null ? 'They were ahead from the start' : `They went ahead for good on turn ${r.turn}`}</span>,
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
    <span key="p" className="g-moment-lost"><Icon name="dice" /></span>,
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

// What held one player back, then their turns worth another look. A press opens the replay there.
export default function Moments({ game, states, moments, players, onOpen }) {
  const { actions } = game
  const [who, setWho] = useState(null)
  const section = useRef(null)
  const { list: why, early, cut } = useVerdict(game, who)
  const from = who === null ? null : countedFrom(states, actions)
  const win = why?.find(r => r.kind === 'missed'), won = win ? [win.turn, ...win.again.map(w => w.turn)] : []
  // A build that would have won is said above, not among the small things.
  const list = moments.filter(m => m.player === who).flatMap(m => {
    const kinds = won.includes(m.turn) ? m.kinds.filter(k => k.kind !== 'city' && k.kind !== 'settlement') : m.kinds
    return kinds.length ? [{ ...m, kinds }] : []
  })
  const [all, setAll] = useState(false)
  const shown = all ? list : list.slice(0, 4)
  const fact = r => {
    const [picture, words, more] = reasonWords(r, who, players, from)
    const body = <>{picture && <span className="g-moment-pictures">{picture}</span>}<span><b>{words}</b>{more}</span></>
    return Number.isInteger(r.index)
      ? <button key={r.kind + r.index} className="g-moment" onClick={() => onOpen(r.index, cornersOf(r) ?? hexesOf(r, players))}>{body}<span className="g-moment-go" aria-hidden="true">›</span></button>
      : <div key={r.kind + (r.until ?? '')} className="g-moment">{body}</div>
  }
  const some = (...kinds) => why?.filter(r => kinds.includes(r.kind)) ?? []
  return (
    <div className="g-side-section g-verdict" ref={section} style={who === null ? undefined : { '--who': players[who].colour }}>
      <h2>What cost the game?</h2>
      {who === null && <span className="g-dim">Pick a player</span>}
      <div className="g-verdict-who">
        {players.map((p, i) => (
          <button key={p.id} style={{ '--who': p.colour }} aria-pressed={i === who} onClick={() => { setWho(i === who ? null : i); setAll(false); section.current.scrollIntoView({ block: 'start', behavior: 'smooth' }) }}>
            <svg viewBox="-15 -13 32 27" width={34} height={29} aria-hidden="true"><Settlement x={0} y={0} colour={p.colour} /></svg>
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      {from !== null && <span className="g-dim">Counted from turn {from}, where the position was set up by hand.</span>}
      {who !== null && !why && <span className="g-dim g-thinking" role="status">Going through every turn…</span>}
      {some('missed', 'chance').map(r => <Win key={r.index} r={r} states={states} player={players[who]} onOpen={onOpen} />)}
      {some('searched').map(r => <Searched key="searched" {...r} early={early} cut={cut} />)}
      {early && <Earlier early={early} state={states[early.index]} player={players[who]} onOpen={onOpen} />}
      {some('short').map(fact)}
      {some('finish', 'end').length > 0 && <><h3>How it ended</h3>{some('finish', 'end').map(fact)}</>}
      {list.length > 0 && <h3>Turns to look at again</h3>}
      {why && shown.map(m => {
        const words = m.kinds.map(k => WORDS[k.kind](k)).join(', ')
        return (
          <button key={m.index} className="g-moment" onClick={() => onOpen(m.index)}>
            <span className="g-moment-pictures">{m.kinds.map((k, i) => <Picture key={i} kind={k.kind} n={k.n} colour={players[who].colour} />)}</span>
            <span><b>Turn {m.turn}</b>{words[0].toUpperCase() + words.slice(1)}</span>
            <span className="g-moment-go" aria-hidden="true">›</span>
          </button>
        )
      })}
      {why && shown.length < list.length && <button className="g-btn" onClick={() => setAll(true)}>{list.length - shown.length} more</button>}
      {some('missing', 'slow', 'dice', 'robber').length > 0 && (
        <details className="g-luck" key={who} open={!win}>
          <summary>Luck and the board</summary>
          {some('missing', 'slow', 'dice', 'robber').map(fact)}
        </details>
      )}
    </div>
  )
}
