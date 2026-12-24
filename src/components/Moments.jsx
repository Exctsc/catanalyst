import { useMemo, useState, useRef } from 'react'
import { City, Settlement } from './BoardArt'
import { MiniCard } from './Cards'
import { reasons, countedFrom } from '../game/reasons'
import { finish } from '../game/finish'

const byTrading = trades => (trades ? ` by trading ${trades.map(t => `${t.n} ${t.give} for 1 ${t.get}`).join(' and ')}` : '')
const WORDS = {
  city: ({ trades }) => `could still build a city${byTrading(trades)}`,
  settlement: ({ trades }) => `could still build a settlement${byTrading(trades)}`,
  discard: ({ n, held, had, times }) => `ended with ${held} card${held === 1 ? '' : 's'}, ${times > 1 ? `then ${times} sevens took ${n}` : had === held ? `then a 7 took ${n}` : `had ${had} when a 7 came, and lost ${n}`}`,
  road: () => 'lost Longest Road after this turn',
  army: () => 'lost Largest Army after this turn',
}

function Picture({ kind, n, colour }) {
  if (kind === 'discard') return <span className="g-moment-lost">🃏<b>−{n}</b></span>
  if (kind === 'road' || kind === 'army') return <span className="g-moment-lost">{kind === 'road' ? '🛣️' : '⚔️'}<b>−2</b></span>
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
      {of.road > 0 && <span title="Longest Road, 2 points">🛣️</span>}
      {of.army > 0 && <span title="Largest Army, 2 points">⚔️</span>}
      {of.cards > 0 && <span title="Hidden victory point cards, 1 point each">🏆×{of.cards}</span>}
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
  return { marks: list.map(hex => ({ hex })), text: `Ringed: the robber here would have ${robber.hexes.length ? 'stopped' : 'left only a dev card to'} ${players[winner].name}, on the same dice` }
}

// What another place for the robber would have done, on the loser's last turn.
function robberWords({ knight, hexes, draw, lucky, none }, how, me, name) {
  const on = list => `${knight ? `${me} still had a knight: on` : 'On'} the same dice, the robber on ${list.length === 1 ? 'one other hex' : `any of ${list.length} other hexes`} would have stopped `
  if (hexes.length) return `${on(hexes)}it that turn`
  if (draw.length) return `${on(draw)}${how === 'city' || how === 'settlement' ? `the ${how}` : 'that'}. ${name} could still win, by buying a dev card`
  if (lucky.length) return `${on(lucky)}it, but only by stealing the right card`
  return none && !knight ? 'On the same dice, no other spot for the robber would have stopped it' : null
}

const WON = { city: 'with a city', settlement: 'with a settlement', road: 'with Longest Road', army: 'with Largest Army', card: 'with a victory point card' }
function finishWords({ winner, how, came, robber }, players, who) {
  const name = players[winner].name, cardsFor = came && Object.entries(came.cards).map(([r, n]) => `${n} ${r}`).join(' and ')
  return [
    came ? <span key="p" className="g-minis">{Object.entries(came.cards).map(([r, n]) => <MiniCard key={r} card={r} count={`+${n}`} />)}</span> : <span key="p" className="g-moment-lost">🏁</span>,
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
  if (r.kind === 'missed') return [
    <span key="p" className="g-moment-lost">🏆</span>,
    `Could have won on turn ${r.turn}`,
    `${r.trades.length ? `After trading ${r.trades.map(t => `${t.n} ${t.give} for 1 ${t.get}`).join(' and ')} with the bank` : 'With the cards they held'}, ${r.build === 'army' ? 'a knight would have won Largest Army and the game' : r.build === 'road' ? 'a road would have won Longest Road and the game' : `a ${r.build} was the tenth point`}`,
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
    <span key="p" className="g-moment-lost">🎲</span>,
    `${cards(r.got)} from the dice`,
    `That is ${against(r.got - r.expected)}${r.winner ? `. ${players[r.winner.player].name} got ${against(r.winner.got - r.winner.expected).replace('their numbers', 'theirs')}` : ''}`,
  ]
  return [
    <span key="p" className="g-moment-lost">🥷<b>−{r.stolen + r.blocked}</b></span>,
    [r.stolen && `${cards(r.stolen)} stolen`, r.blocked && `${r.stolen ? r.blocked : cards(r.blocked)} blocked by the robber`].filter(Boolean).join(', '),
    r.most ? 'Nobody lost more, both together' : 'Another player lost more to it',
  ]
}

// What held one player back, then their turns worth another look. A press opens the replay there.
export default function Moments({ game, states, moments, players, onOpen }) {
  const { actions } = game
  const [who, setWho] = useState(null)
  const section = useRef(null)
  const list = moments.filter(m => m.player === who)
  const why = useMemo(() => {
    if (who === null) return []
    // Their own missed win first, then the winner's.
    const all = reasons(states, game.actions, who), won = finish(game, states, who), first = all.filter(r => r.kind === 'end' || r.kind === 'missed')
    return [...first, ...(won ? [{ kind: 'finish', ...won }] : []), ...all.filter(r => !first.includes(r))]
  }, [states, game, who])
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
      {why.map((r, i) => {
        const [picture, fact, more] = reasonWords(r, who, players, from)
        const body = <>{picture && <span className="g-moment-pictures">{picture}</span>}<span><b>{fact}</b>{more}</span></>
        return Number.isInteger(r.index)
          ? <button key={i} className="g-moment" style={{ borderColor: players[who].colour }} onClick={() => onOpen(r.index, cornersOf(r) ?? hexesOf(r, players))}>{body}<span className="g-moment-go" aria-hidden="true">›</span></button>
          : <div key={i} className="g-moment" style={{ borderColor: players[who].colour }}>{body}</div>
      })}
      {who !== null && <strong>{list.length ? 'Turns worth another look' : 'No single turn stands out'}</strong>}
      {list.map(m => {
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
