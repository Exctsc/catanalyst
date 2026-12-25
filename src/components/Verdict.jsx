// "What cost the game?": one page for each player who lost. The board is the page: it plays the moves that would have
// won, and shows the place of whatever is pressed. Beside it the one thing to say, large, and the facts under it.
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { City, Settlement, RoadIcon, DevCardIcon, Robber } from './BoardArt'
import { MiniCard, CardFace } from './Cards'
import { SAYS, couldBuild } from '../game/moments'
import Icon from './Icons'
import HexBoard from './HexBoard'
import { headline, either } from '../game/headline'
import { BOARD_WIDTH, BOARD_HEIGHT } from '../game/gameRules'
import { boardPieces } from '../game/gameState'
import { hour } from '../game/events'
import { vpCardCount } from '../game/gameActions'
import { RESOURCES } from '../game/analysis'
import { piecesOnlyIn } from '../game/whatif'
import { countedFrom, setBack, cardCost } from '../game/reasons'
import { lineSteps, lineText, lineMarks, lineSaid, playOut, gained, cardMoves, oddsText, justDrawn } from '../game/lineWords'

const cards = n => `${n} card${n === 1 ? '' : 's'}`
const lostTo = (what, { to, on }, players) => (to === null ? `lost ${what} on turn ${on}, and nobody had it then` : `lost ${what} to ${players[to].name} on turn ${on}`)
const byTrading = trades => (trades ? ` by trading ${trades.map(t => `${t.n} ${t.give} for 1 ${t.get}`).join(' and ')}` : '')
const WORDS = {
  city: ({ trades }) => `could still build a city${byTrading(trades)}`,
  settlement: ({ trades }) => `could still build a settlement${byTrading(trades)}`,
  discard: ({ n, held, had, times }) => `ended the turn with ${cards(held)}${times > 1 ? `. Then ${times} sevens took ${n}` : had > held ? `. By the next 7 it was ${had}, and ${n} went` : had < held ? `. A 7 took ${n} of the ${had} they had left` : `. Then a 7 took ${n}`}`,
  road: (k, players) => lostTo('Longest Road', k, players),
  army: (k, players) => lostTo('Largest Army', k, players),
}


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

// What else there was to pick at the second settlement.
function cornerWords({ free, yours, resources }) {
  if (free === null) return null
  if (free.length === 0) return `At the second settlement, no free corner had ${either(resources)} any more`
  if (free[0].pips < yours) return `At the second settlement they took more pips: ${yours}, against ${free[0].pips} on the best free corner with ${either(resources)}`
  return `At the second settlement, ${free.length} free corner${free.length === 1 ? '' : 's'} had ${either(resources)}. ${free.length === 1 ? 'It' : 'The best'} had ${free[0].pips} pips. The corner they took had ${yours}`
}
// What the bank was paid for a resource they had no settlement on.
const bankWords = ({ bank, until, resources }) => (bank.paid ? `${until === null ? 'They' : 'Until then they'} paid the bank ${bank.paid} cards for ${bank.got} ${resources.length > 2 ? 'of them' : resources.join(' or ')}` : null)

// The corners worth a ring on the board when it opens there: { marks, text }.
const cornersOf = r => (r.free?.length ? { marks: r.free.slice(0, 5).map(({ vertex }) => ({ vertex })), text: `Ringed: ${r.free.length > 5 ? 'the five best free corners' : r.free.length > 1 ? 'the free corners' : 'the only free corner'} with ${either(r.resources)}` } : null)

// Where he kept their cards back, for the board.
const blockedOn = r => ({ marks: r.hexes.map(({ hex }) => ({ hex })), text: r.hexes.length ? 'Outlined: where the robber kept cards back' : null })
const BUILT = { house: 'settlement', city: 'city', road: 'road' }
const offBy = d => { const n = Math.round(d.got - d.expected); return n === 0 ? 'right at the average' : `${cards(Math.abs(n))} ${n < 0 ? 'under' : 'over'} average` }

// Where the robber would have stopped the winner, for the board: { marks, text }.
function hexesOf({ robber, winner }, players) {
  if (!robber) return null
  const list = robber.hexes.length ? robber.hexes : robber.draw
  if (!list.length || list.length > 9) return null
  return { marks: list.map(hex => ({ hex })), text: `Outlined: the robber here would have ${robber.hexes.length ? 'stopped' : 'left only luck to'} ${players[winner].name}, on the same dice` }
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

// What a chance hung on, and whether it would have come.
function chanceWords({ gamble, was, line, taken }, state) {
  const { good, of } = gamble, card = gamble.kind === 'steal' ? 'card they would have taken' : 'next card'
  const what = gamble.kind === 'steal' ? `cards ${state.players[gamble.victim].name} held` : 'dev cards nobody had seen'
  const drawn = gamble.kind === 'steal' ? 1 : line.filter(a => a.type === 'buyDevCard').length, need = gamble.need > 1 ? `, and it took ${gamble.need} of them` : ''
  if (taken) return `${good} of the ${of} ${what} would have won it${need}`
  return `${good} of the ${of} ${what} would have won it${need}. ${drawn > 1 ? `The next ${drawn} cards would ${was ? '' : 'not '}have been enough` : `The ${card} was ${was ? 'one' : 'not one'} of them`}`
}

// The same odds to look at: the cards nobody had seen, face down, with the winning ones turned to the light.
const Odds = ({ good, of, label, bank = false }) => (
  <p className={`g-odds${of > 18 ? ' g-odds-many' : ''}${bank ? ' g-odds-bank' : ''}`} role="img" aria-label={label ?? `${good} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < good ? 'g-odds-good' : undefined} style={{ '--i': i }} />)}</p>
)

// What another place for the robber would have done, on the loser's last turn.
function robberWords({ knight, hexes, draw, lucky, none }, how, me, name) {
  const on = list => `${knight ? `${me} still had a knight: on` : 'On'} the same dice, the robber on ${list.length === 1 ? 'one other hex' : `any of ${list.length} other hexes`} would have stopped `
  if (hexes.length) return `${on(hexes)}it that turn`
  if (draw.length) return `${on(draw)}${how === 'city' || how === 'settlement' ? `the ${how}` : 'that'}. ${name} could still win, with a lucky card`
  if (lucky.length) return 'The robber elsewhere could only have stopped it by stealing the right card'
  return none && !knight ? 'On the same dice, no other spot for the robber would have stopped it' : null
}

const LAST = { city: 'a city', settlement: 'a settlement', road: 'Longest Road', army: 'Largest Army', card: 'a victory point card' }
function finishWords({ winner, how, came, robber }, players, who) {
  const name = players[winner].name, cardsFor = came && Object.entries(came.cards).map(([r, n]) => `${n} ${r}`).join(' and ')
  return [
    how ? `The last point was ${LAST[how]}` : `${name} had the points when their turn came`,
    came && `${cardsFor} for it came when ${came.roller === winner ? 'they' : players[came.roller].name} rolled ${came.total}`,
    robber && robberWords(robber, how, players[who].name, name),
  ].filter(Boolean)
}

// One number for every player, as a bar each over the whole width: whose page it is stands out. Below zero they run to the left.
function Bars({ values, who, players, sign = false }) {
  const most = Math.max(1, ...values.map(v => Math.abs(v ?? 0))), below = values.some(v => v < 0)
  return (
    <span className={`g-bars${below ? ' g-bars-below' : ''}`}>
      {values.map((v, i) => (
        <span key={i} className={i === who ? 'g-bar g-bar-who' : 'g-bar'} style={{ '--who': players[i].colour, '--long': Math.abs(v ?? 0) / most }} aria-label={`${players[i].name}: ${v ?? 'never'}`}>
          <svg viewBox="-15 -13 32 27" aria-hidden="true"><Settlement x={0} y={0} colour={players[i].colour} /></svg>
          <span aria-hidden="true"><i className={v < 0 ? 'g-bar-low' : undefined} /></span>
          <b aria-hidden="true">{v === null ? 'never' : v < 0 ? `−${-v}` : sign && v > 0 ? `+${v}` : v}</b>
        </span>
      ))}
    </span>
  )
}
const Sign = ({ icon, children }) => <span className="g-fact-sign">{icon ? <Icon name={icon} /> : <svg viewBox="-20 -20 40 40" aria-hidden="true">{children}</svg>}</span>

const sentences = list => list.filter(Boolean).map(t => `${t[0].toUpperCase()}${t.slice(1)}.`).join(' ')

// What the page says about one fact: { title, more, picture }.
function factOf(r, who, players, from, finish) {
  if (r.kind === 'end') return {
    title: `${players[r.winner].name} won, ${r.theirs.vp} to ${r.mine.vp}`,
    more: sentences([...(finish ? finishWords(finish, players, who) : []), r.index === null ? 'They were ahead from the start' : `They went ahead for good on turn ${r.turn}`]),
    picture: <span className="g-points-both"><Points of={r.theirs} player={players[r.winner]} /><Points of={r.mine} player={players[who]} /></span>,
  }
  if (r.kind === 'short') return {
    title: `${Object.entries(r.missing).map(([res, n]) => `${n} ${res}`).join(' and ')} short of winning`, more: `With ${Object.entries(r.missing).map(([res, n]) => `${n} more ${res}`).join(' and ')} on turn ${r.turn}, a ${r.build} would have won.`,
    picture: <span className="g-minis">{Object.entries(r.missing).map(([res, n]) => <MiniCard key={res} card={res} count={`−${n}`} />)}</span>,
  }
  if (r.kind === 'missing') return {
    title: `No settlement on ${either(r.resources)} ${r.until === null ? (from === null ? 'all game' : 'since then') : `until turn ${r.until}`}`, more: sentences([bankWords(r), r.index === null ? null : cornerWords(r)]),
    picture: <span className="g-minis g-minis-bare">{r.resources.map(res => <MiniCard key={res} card={res} count={null} />)}</span>,
  }
  if (r.kind === 'slow') return {
    title: r.turn === null ? 'Never built a new settlement or city' : `First new settlement or city on turn ${r.turn}`, more: `${players[r.best.player].name} had one on turn ${r.best.turn}.`,
    picture: <Sign><g transform="scale(1.7)"><Settlement x={0} y={0} colour={players[who].colour} /></g></Sign>, chart: <Bars values={r.all} who={who} players={players} />, what: 'First build, on turn',
  }
  if (r.kind === 'dice') {
    const off = r.all.map(d => Math.round(d.got - d.expected)), mine = off[who]
    return {
      title: mine === 0 ? 'Average dice' : `${cards(Math.abs(mine))} ${mine < 0 ? 'fewer' : 'more'} than average dice`, more: `The dice paid them ${r.got}. Their numbers bring ${Math.round(r.expected)} on average.`,
      picture: <Sign icon="dice" />, chart: <Bars values={off} who={who} players={players} sign />, what: 'Cards more or fewer than average',
    }
  }
  return {
    title: `${cards(r.stolen + r.blocked)} lost to the robber`, more: `${r.stolen} stolen, ${r.blocked} blocked.${r.most ? ' The most at the table.' : ''}`,
    picture: <Sign><g transform="translate(0,5) scale(1.25)"><Robber x={0} y={0} /></g></Sign>, chart: <Bars values={r.all} who={who} players={players} />, what: 'Cards lost to the robber',
  }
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

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const FIRST = 1200, EACH = 1500 // long enough to see which cards went

// The hand a line is played from: at every move the cards that go and the cards that come.
function StageHand({ frames, at, who }) {
  const { resources, devCards } = frames[at].state.players[who], moved = at ? cardMoves(frames[at - 1].state, frames[at].state, who) : {}
  const cards = [...RESOURCES.map(r => [r, resources[r]]), ...(devCards.length || frames.at(-1).state.players[who].devCards.length ? [['dev', devCards.length]] : [])]
  return (
    <div className="g-stage-hand">
      {cards.map(([card, n]) => (
        <span key={card} className={`g-stage-card${n || moved[card] ? '' : ' g-stage-none'}${moved[card] ? ' g-stage-hot' : ''}`} title={card === 'dev' ? 'Dev cards' : card}>
          {card === 'dev' ? <svg className="g-mini-art" viewBox="-19 -16 38 32" aria-hidden="true"><DevCardIcon /></svg> : <CardFace card={card} />}<b>{n}</b>
          {moved[card] && <i key={at} className={`g-stage-moved${moved[card] < 0 ? ' g-stage-less' : ''}`} style={{ fontStyle: 'normal' }}>{moved[card] < 0 ? `−${-moved[card]}` : `+${moved[card]}`}</i>}
        </span>
      ))}
    </div>
  )
}

const pointsOf = (state, who) => state.players[who].victoryPoints + vpCardCount(state.players[who])

// The island. With a line it plays its moves one after another: what is new on it stays marked, the hand under it
// shows the cards that go and come, and if the line wins, the points climb to ten.
function Stage({ state, line, sure, odds, marks = [], fresh = [], who, turn, text, back, onBack }) {
  const frames = useMemo(() => playOut(state, line ?? []), [state, line]), last = frames.length - 1, colour = state.players[who].colour
  const [run, setRun] = useState(0), [at, setAt] = useState(() => (calm() ? last : 0))
  useEffect(() => {
    if (at >= last) return
    const timer = setTimeout(() => setAt(at + 1), at === 0 ? FIRST : EACH)
    return () => clearTimeout(timer)
  }, [at, run, last])
  const { state: now, step } = frames[Math.min(at, last)], done = at >= last, had = pointsOf(state, who), has = pointsOf(now, who)
  const parts = line ? lineSteps(state, line) : [], tags = line ? lineMarks(line, colour) : []
  return (
    <div className={`g-stage${back ? ' g-stage-fact' : ''}`}>
      <div className="g-stage-sea" aria-hidden="true">
        <div className="g-stage-isle" style={{ '--isle': BOARD_WIDTH / BOARD_HEIGHT }}>
          <HexBoard
            key={run} board={now.board} hidden={now.hidden} robberHex={now.robberHex} {...boardPieces(now)} live water labels
            hour={Math.min(3, hour(state))} marks={line ? [] : marks} halos={line ? tags.slice(0, lineMarks(line.slice(0, at)).length) : fresh}
          />
        </div>
      </div>
      <div className="g-stage-top">
        {back && <button className="g-btn" onClick={onBack}><Icon name="back" size={15} /> {back}</button>}
        {turn !== null && <b className="g-stage-turn">Turn {turn}</b>}
        {text && <span className="g-stage-text">{text}</span>}
      </div>
      {parts.length > 0 && (
        <div className="g-stage-foot">
          <StageHand frames={frames} at={Math.min(at, last)} who={who} />
          <div className="g-stage-line">
            {parts.map((part, i) => <span key={i} className={`g-line-step${i <= step ? ' g-step-on' : ''}${i === step && !done ? ' g-step-now' : ''}`} title={part.words}><Step step={part} colour={colour} /></span>)}
            <span className={`g-line-step g-line-end${done ? ' g-step-on' : ''}`}>{sure ? <><Icon name="trophy" />{has > had && <i>{had} ›</i>}<b key={has}>{has}</b></> : <><Icon name="dice" /><b>{odds}</b></>}</span>
            <button className="g-round" onClick={() => { setRun(run + 1); setAt(calm() ? last : 0) }} aria-label="Play it again"><Icon name="undo" size={18} /></button>
          </div>
        </div>
      )}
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
      <p>This is about their own moves. It does not look for ways to hold the winner back earlier, such as the robber or cutting a road.</p>
      {unsure.length > 0 && <p>{unsure.length > 1 ? 'Those turns have' : 'That turn has'} too many ways to play to try them all. In the other {searched.turns - unsure.length} there was no sure win.</p>}
      {searched && early === null && <p>{cut ? 'Starting one turn earlier there were too many ways to try them all, so that is not sure either.' : 'Starting one turn earlier, on the same dice, gives no sure win either.'}</p>}
      {from !== null && <p>Counted from turn {from}, where the position was set up by hand.</p>}
    </details>
  )
}

// One fact: a picture and one line. Pressed, it says the rest, shows its place on the island and offers the way there.
function Fact({ fact, on, onPick }) {
  return (
    <li className={`g-fact${on ? ' g-fact-on' : ''}`}>
      <button aria-expanded={on} onClick={onPick}><span className="g-fact-picture">{fact.picture}</span><b>{fact.title}</b><Icon name="on" size={18} /></button>
      {on && (
        <div className="g-fact-more">
          {fact.chart && <><small>{fact.what}</small>{fact.chart}</>}
          {fact.more && <p>{fact.more}</p>}
          {fact.open && <button className="g-btn" onClick={fact.open}><Icon name="on" size={14} /> Open it in the replay</button>}
        </div>
      )}
    </li>
  )
}

export default function Verdict({ game, states, moments, start, onOpen, onClose }) {
  const { actions } = game, last = states.at(-1), { players } = last
  const [who, setWho] = useState(start), [picked, setPicked] = useState(null)
  const { list: why, early, cut } = useVerdict(game, who)
  const from = countedFrom(states, actions), player = players[who]
  const onKey = useEffectEvent(e => { if (e.key === 'Escape') { e.stopPropagation(); if (picked) setPicked(null); else onClose() } })
  useEffect(() => {
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const first = why && headline(why, who, last), about = first?.about, kind = about?.kind, line = about?.line, sure = kind === 'missed'
  const find = k => why?.find(r => r.kind === k), missed = find('missed'), searched = find('searched'), finish = find('finish')
  const openWin = w => { const words = lineText(states[w.index], w.line); onOpen(w.index, { marks: lineMarks(w.line, player.colour), text: missed ? `${words}: ${player.name} wins` : words, play: missed ? w.line : null }, who) }

  // What the board shows for the headline, and what is said under it.
  const spot = about?.index ?? about?.robber?.index ?? null // where in the game it happened
  const at = states[spot ?? states.length - 1], rings = kind === 'finish' ? hexesOf(about, players) : kind === 'missing' ? cornersOf(about) : kind === 'robber' ? blockedOn(about) : kind === 'short' ? { marks: couldBuild(at, who, about.build), text: null } : null
  const said = line && lineSaid(at, line), then = line && lineSaid(at, about.instead).then, end = line && sure ? playOut(at, line).at(-1).state : null, title = end && gained(at, end, who)
  // Points nobody at the table could see, and any that came out of the pile that same turn: without those it was no win.
  const unseen = end ? vpCardCount(end.players[who]) : 0, drawn = end ? justDrawn(states, actions, spot, who) : 0, onlyThen = drawn > 0 && pointsOf(end, who) - drawn < 10
  // Behind for good: the move that did it, in gold.
  const ahead = kind === 'end' && spot !== null ? states[spot + 1] : null, fresh = ahead ? piecesOnlyIn(ahead, at).filter(p => p.colour === players[about.winner].colour).map(p => ({ ...p, tag: `new ${BUILT[p.piece]}` })) : []
  const main = {
    fresh, state: ahead ?? at, line, sure, odds: kind === 'chance' ? oddsText(about.odds).replace('about ', '') : null, marks: rings?.marks, turn: spot === null ? null : at.turn, text: rings?.text,
  }
  // What it cost, against the one who won, and nothing else to blame if that is little.
  const winnerName = last.winner === null ? null : players[last.winner].name, paid = why?.filter(r => r.kind === 'missing').reduce((n, r) => n + cardCost(r, who, last.winner), 0)
  const against = kind === 'robber' ? `${winnerName}, who won, lost ${about.all[last.winner]}` : kind === 'dice' ? `The dice left them ${offBy(about.all[who])}, and ${winnerName}, who won, ${offBy(about.all[last.winner])}` : null
  const words = !about ? [] : line
    ? [sure ? `${said.now}. ${title ? `${title} makes it` : 'That makes'} ${pointsOf(end, who)} points${unseen ? `, ${unseen} of them hidden dev cards` : ''}.` : `${said.now}. ${chanceWords(about, at)}.`]
    : kind === 'finish' ? [sentences(finishWords(about, players, who).slice(1))]
      : kind === 'short' ? [factOf(about, who, players, from).more]
        : kind === 'missing' ? [sentences([bankWords(about)]), about.index === null ? null : sentences([cornerWords(about)])]
          : kind === 'robber' ? [sentences([`${about.stolen} stolen, ${about.blocked} blocked`, against])]
            : kind === 'dice' ? [sentences([against])] : kind === 'slow' ? [sentences([about.turn === null || about.best.player !== last.winner ? `${winnerName}, who won, had one on turn ${about.all[last.winner]}` : `${winnerName}, who won, had the first on turn ${about.best.turn}`])]
              : [sentences([about.turn === null ? `${winnerName} was never caught` : `${fresh.length ? `This ${BUILT[fresh[0].piece]} put ${winnerName} ahead for good` : `${winnerName} went ahead for good there`}`, paid < 5 && 'Nothing big stands out: the dice, the robber and the bank each cost them less than a city'])]

  // Everything else that was found, each with its place on the board if it has one.
  const facts = !why ? [] : why.filter(r => r !== about && !['missed', 'searched', 'chance'].includes(r.kind) && !(r.kind === 'finish' && find('end'))).map(r => {
    const ring = r.kind === 'end' && finish && finish !== about ? hexesOf(finish, players) : cornersOf(r) ?? (r.kind === 'short' ? { marks: couldBuild(states[r.index], who, r.build), text: null } : null)
    const index = r.kind === 'end' && ring ? finish.robber.index : r.kind === 'finish' ? r.robber?.index : r.index
    return {
      key: `${r.kind} ${r.until ?? ''}`, ...factOf(r, who, players, from, finish === about ? null : finish),
      cost: setBack(r, who, last.winner),
      ...(r.kind === 'robber' ? { scene: { state: last, turn: null, ...blockedOn(r) } } : r.kind === 'dice' ? { scene: { state: last, turn: null, text: null } } : {}),
      ...(Number.isInteger(index) ? { scene: { state: states[index], marks: ring?.marks, turn: states[index].phase === 'setup' ? null : states[index].turn, text: ring?.text }, open: () => onOpen(index, ring, who) } : {}),
    }
  })
  // Turns worth another look. A build that would have won is said above, not among the small things.
  const wonOn = missed ? [missed.turn, ...missed.again.map(w => w.turn)] : []
  for (const m of why ? moments.filter(m => m.player === who) : []) {
    const kinds = wonOn.includes(m.turn) ? m.kinds.filter(k => k.kind !== 'city' && k.kind !== 'settlement') : m.kinds, words = kinds.map(k => WORDS[k.kind](k, players)).join('. ')
    if (!kinds.length || facts.length > 9) continue
    const build = kinds.find(k => k.kind === 'city' || k.kind === 'settlement')
    facts.push({
      key: `moment ${m.index}`, title: `Turn ${kinds[0].on ?? m.turn}: ${SAYS[kinds[0].kind]}`, more: sentences(words.split('. ')),
      picture: <span className="g-fact-sign">{build ? <svg viewBox="-20 -20 40 40" aria-hidden="true">{build.kind === 'city' ? <g transform="scale(1.4)"><City x={0} y={0} colour={player.colour} /></g> : <g transform="scale(1.9)"><Settlement x={0} y={0} colour={player.colour} /></g>}</svg> : <Icon name={{ discard: 'cards', road: 'road', army: 'army' }[kinds[0].kind]} />}</span>,
      scene: { state: states[m.index], marks: build ? couldBuild(states[m.index], who, build.kind) : [], turn: m.turn, text: null }, open: () => onOpen(m.index, null, who),
    })
  }
  if (early) {
    const plan = early.line.length ? lineSaid(states[early.index], early.line).now : 'Keep the cards'
    facts.push({
      key: 'early', title: `With hindsight, turn ${early.turn}`, more: `${plan}, then end the turn: on the dice that came, turn ${early.next.turn} wins. Nobody could have known those dice.`,
      picture: <span className="g-fact-sign"><Icon name="dice" /></span>,
      scene: { state: states[early.index], line: early.line.length ? early.line : undefined, turn: early.turn, text: null, odds: `turn ${early.next.turn}` },
      open: () => onOpen(early.index, { marks: lineMarks(early.line, player.colour), text: `With hindsight: ${plan.toLowerCase()} here, and turn ${early.next.turn} wins`, play: early.moves }, who),
    })
  }
  const shown = facts.find(f => f.key === picked && f.scene) ?? null, scene = shown?.scene ?? main
  const one = f => <Fact key={f.key} fact={f} on={f.key === picked} onPick={() => setPicked(f.key === picked ? null : f.key)} />
  return (
    <div className="g-why" role="dialog" aria-label="What cost the game?" style={{ '--who': player.colour }}>
      <header className="g-why-head">
        <h1>What cost the game?</h1>
        <div className="g-why-who" role="group" aria-label="Whose game">
          {players.map((p, i) => i !== last.winner && (
            <button key={p.id} style={{ '--who': p.colour }} aria-pressed={i === who} onClick={() => { setWho(i); setPicked(null) }}>
              <svg viewBox="-15 -13 32 27" width={36} height={31} aria-hidden="true"><Settlement x={0} y={0} colour={p.colour} /></svg>
              <span>{p.name}</span>
            </button>
          ))}
        </div>
        <button className="g-round g-why-close" onClick={onClose} aria-label="Back to the board" autoFocus><Icon name="close" size={20} /></button>
      </header>
      <div className="g-why-page">
        <Stage key={`${who} ${why ? shown?.key ?? 'main' : 'wait'}`} {...scene} who={who} back={shown ? first.big : null} onBack={() => setPicked(null)} />
        <section className="g-why-side" key={who} aria-live="polite">
          {!why && <p className="g-why-wait" role="status">Going through every turn<i /><i /><i /></p>}
          {why && (
            <>
              <div className={`g-why-words${sure ? ' g-why-sure' : ''}`}>
                <h2>{first.big}</h2>
                {words.filter(Boolean).slice(0, kind === 'missing' ? 1 : 9).map(t => <p key={t}>{t}</p>)}
                {kind === 'chance' && <Odds good={about.gamble.good} of={about.gamble.of} />}
                {kind === 'missing' && about.bank.paid > 0 && <Odds good={about.bank.got} of={about.bank.paid} label={`${about.bank.got} of ${about.bank.paid} cards came back`} bank />}
                {kind === 'missing' && words[1] && <p>{words[1]}</p>}
                {(kind === 'robber' || kind === 'dice' || kind === 'slow') && factOf(about, who, players, from).chart}
                {onlyThen && <p>It was only a win because {drawn === 1 ? 'a dev card they bought that turn was a victory point' : `${drawn} dev cards they bought that turn were victory points`}. Before that nobody could know.</p>}
                {sure && about.counted && <p>{about.counted.cards ? `Only for someone who had counted the dev cards: the last ${about.counted.cards} were all victory points.` : `Only for someone who had counted the ${about.counted.resource}.`}</p>}
                {line && <p className="g-win-instead"><Icon name="close" size={16} /> {about.taken ? 'They played it, and it did not come.' : then ? `They ${then[0].toLowerCase()}${then.slice(1)} instead.` : 'They ended the turn instead.'}</p>}
                <div className="g-row">
                  {line && <button className="g-btn g-btn-primary" onClick={() => openWin(about)}><Icon name="on" size={15} /> Open it in the replay</button>}
                  {!line && spot !== null && <button className="g-btn g-btn-primary" onClick={() => onOpen(spot, rings, who)}><Icon name="on" size={15} /> Open it in the replay</button>}
                  {missed?.again.map(w => <button key={w.index} className="g-btn" onClick={() => openWin(w)} aria-label={`Turn ${w.turn}: ${lineText(states[w.index], w.line)}`}>Turn {w.turn} too</button>)}
                </div>
              </div>
              <ol className="g-facts">{facts.filter(f => f.cost !== false).map(one)}</ol>
              {facts.some(f => f.cost === false) && <><h3 className="g-facts-not">Not the reason</h3><ol className="g-facts">{facts.filter(f => f.cost === false).map(one)}</ol></>}
              <Checked searched={searched} missed={missed} early={early} cut={cut} from={from} />
            </>
          )}
        </section>
      </div>
    </div>
  )
}
