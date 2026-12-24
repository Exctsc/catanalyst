import { Fragment, useEffect, useState, useRef } from 'react'
import { City, Settlement, RoadIcon, DevCardIcon, Robber } from './BoardArt'
import { MiniCard } from './Cards'
import Icon from './Icons'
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
const against = d => { const n = Math.round(d); return n === 0 ? 'as many as their numbers bring on average' : `${Math.abs(n)} ${n < 0 ? 'fewer' : 'more'} than their numbers bring on average` }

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

// A win they let go, or nearly had: the turn, the moves in pictures and in words.
function Win({ kind, r, state, player, onOpen }) {
  const text = lineText(state, r.line)
  const rings = { marks: lineMarks(r.line), text: kind === 'missed' ? `${text}: ${player.name} wins` : text, play: kind === 'missed' ? r.line : null }
  return (
    <button className={`g-moment g-win${kind === 'missed' ? ' g-win-sure' : ''}`} style={{ borderColor: player.colour }} onClick={() => onOpen(r.index, rings)}>
      <span>
        <b>{kind === 'missed' ? `Could have won on turn ${r.turn}` : `Not sure: ${oddsText(r.odds)} to win on turn ${r.turn}`}</b>
        <Line state={state} line={r.line} colour={player.colour} end={kind === 'missed' ? 'trophy' : 'dice'} />
        {text}.
        {kind === 'missed' && r.counted && ` Only for someone who had counted the ${r.counted.resource}.`}
        {kind === 'missed' && r.again.length > 0 && ` And again on turn ${r.again.join(', ')}.`}
        {kind === 'chance' && ` ${chanceWords(r, state)}`}
      </span>
      <span className="g-moment-go" aria-hidden="true">›</span>
    </button>
  )
}

// What a chance hung on, and whether it would have come.
function chanceWords({ gamble, was }, state) {
  const what = gamble.kind === 'steal' ? `stealing ${gamble.cards.length > 1 ? 'one of ' : ''}${either(gamble.cards)} from ${state.players[gamble.victim].name}`
    : gamble.need > 1 ? `${gamble.need} victory points among the cards bought` : gamble.n > 1 ? 'a victory point among the cards bought' : 'the card bought being a victory point'
  return `It hung on ${what}. ${was ? 'In this game it would have been' : 'In this game it would not have been'}.`
}

// The turn before: only with hindsight, so it says so.
function Earlier({ early, state, player, onOpen }) {
  const { line, next, turn, index, moves } = early, first = line.length ? lineText(state, line) : 'Keep the cards'
  return (
    <button className="g-moment g-win" style={{ borderColor: player.colour }} onClick={() => onOpen(index, { marks: lineMarks(line), text: `With hindsight: ${first.toLowerCase()} here, and turn ${next.turn} wins`, play: moves })}>
      <span>
        <b>With hindsight: turn {turn} played another way wins on turn {next.turn}</b>
        <Line state={state} line={line} colour={player.colour} end="" />
        {first}, end the turn. Then the same dice and everyone else’s real moves leave a sure win. Nobody could have known those dice.
      </span>
      <span className="g-moment-go" aria-hidden="true">›</span>
    </button>
  )
}

// What was looked through when no sure win was found, so that silence is not mistaken for a verdict.
function Searched({ turns, unsure, early, cut, player }) {
  return (
    <div className="g-moment" style={{ borderColor: player.colour }}>
      <span className="g-moment-pictures"><span className="g-moment-lost"><Icon name="search" /></span></span>
      <span>
        <b>{unsure.length ? `Not sure about turn ${unsure.join(', ')}` : 'Never had a sure win in one turn'}</b>
        {unsure.length ? `Too many ways to play ${unsure.length > 1 ? 'them' : 'it'} to try them all. In the other ${turns - unsure.length} turns there was no sure win` : `All ${turns} turns tried, with every build, bank trade and card they held`}. Trades with other players are not counted.
        {early === undefined ? <i className="g-thinking"> Now one turn further back…</i> : early === null && (cut ? ' One turn further back there were too many lines to try them all, so not sure about that.' : ' One turn further back, on the same dice, none was found either.')}
      </span>
    </div>
  )
}

// What another place for the robber would have done, on the loser's last turn.
function robberWords({ knight, hexes, draw, lucky, none }, how, me, name) {
  const on = list => `${knight ? `${me} still had a knight: on` : 'On'} the same dice, the robber on ${list.length === 1 ? 'one other hex' : `any of ${list.length} other hexes`} would have stopped `
  if (hexes.length) return `${on(hexes)}it that turn`
  if (draw.length) return `${on(draw)}${how === 'city' || how === 'settlement' ? `the ${how}` : 'that'}. ${name} could still win, with a lucky card`
  if (lucky.length) return `${on(lucky)}it, but only by stealing the right card`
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
    `That is ${against(r.got - r.expected)}${r.winner ? `. ${players[r.winner.player].name} got ${against(r.winner.got - r.winner.expected).replace('their numbers', 'theirs')}` : ''}`,
  ]
  return [
    <span key="p" className="g-moment-lost"><Icon name="thief" /><b>−{r.stolen + r.blocked}</b></span>,
    [r.stolen && `${cards(r.stolen)} stolen`, r.blocked && `${r.stolen ? r.blocked : cards(r.blocked)} blocked by the robber`].filter(Boolean).join(', '),
    r.most ? 'Nobody lost more, both together' : 'Another player lost more to it',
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
  const list = moments.filter(m => m.player === who)
  const { list: why, early, cut } = useVerdict(game, who)
  const from = who === null ? null : countedFrom(states, actions)
  return (
    <div className="g-side-section" ref={section}>
      <strong>What cost the game?</strong>
      <span className="g-dim">Pick a player to see what held them back, and the turns worth another look.</span>
      <div className="g-row">
        {players.map((p, i) => (
          <button key={p.id} className={`g-btn${i === who ? ' g-btn-primary' : ''}`} style={{ borderColor: p.colour }} aria-pressed={i === who} onClick={() => { setWho(i === who ? null : i); section.current.scrollIntoView({ block: 'start', behavior: 'smooth' }) }}>
            {p.name}
          </button>
        ))}
      </div>
      {from !== null && <span className="g-dim">Counted from turn {from}, where the position was set up by hand.</span>}
      {who !== null && !why && <span className="g-dim g-thinking" role="status">Going through every turn…</span>}
      {why?.map((r, i) => {
        if (r.kind === 'missed' || r.kind === 'chance') return <Win key={i} kind={r.kind} r={r} state={states[r.index]} player={players[who]} onOpen={onOpen} />
        if (r.kind === 'searched') return (
          <Fragment key={i}>
            <Searched {...r} early={early} cut={cut} player={players[who]} />
            {early && <Earlier early={early} state={states[early.index]} player={players[who]} onOpen={onOpen} />}
          </Fragment>
        )
        const [picture, fact, more] = reasonWords(r, who, players, from)
        const body = <>{picture && <span className="g-moment-pictures">{picture}</span>}<span><b>{fact}</b>{more}</span></>
        return Number.isInteger(r.index)
          ? <button key={i} className="g-moment" style={{ borderColor: players[who].colour }} onClick={() => onOpen(r.index, cornersOf(r) ?? hexesOf(r, players))}>{body}<span className="g-moment-go" aria-hidden="true">›</span></button>
          : <div key={i} className="g-moment" style={{ borderColor: players[who].colour }}>{body}</div>
      })}
      {why && <strong>{list.length ? 'Turns worth another look' : 'No single turn stands out'}</strong>}
      {why && list.map(m => {
        const words = m.kinds.map(k => WORDS[k.kind](k)).join(', ')
        return (
          <button key={m.index} className="g-moment" style={{ borderColor: players[who].colour }} onClick={() => onOpen(m.index)}>
            <span className="g-moment-pictures">{m.kinds.map((k, i) => <Picture key={i} kind={k.kind} n={k.n} colour={players[who].colour} />)}</span>
            <span><b>Turn {m.turn}</b>{words[0].toUpperCase() + words.slice(1)}</span>
            <span className="g-moment-go" aria-hidden="true">›</span>
          </button>
        )
      })}
    </div>
  )
}
