import { useState, useRef, useEffect, useLayoutEffect, useEffectEvent, useMemo } from 'react'
import { applyAction, undo, replay, playerTurns, replayStops, leftEditing, dispatch, legalSpots, BUILD_COSTS } from '../game/engine'
import { boardPieces } from '../game/gameState'
import { compareLines, moveText, playReal, playRound, leftOut, tradedFor } from '../game/whatif'
import { editProblem, draftEdits, clickEdit, NAME_MAX, TURN_MAX, positionWarnings } from '../game/sandbox'
import { NOTE_MAX } from '../game/shareLink'
import { DEV_META, DEV_ORDER } from './devMeta'
import ShowBoard from './ShowBoard'
import { PIECE_LIMITS, vpCardCount } from '../game/gameActions'
import { cardMoves, countPoints, paidNothing } from '../game/events'
import { keyMoments, worthALook, couldBuild } from '../game/moments'
import { formatOf, FRIENDLY } from '../game/format'
import { parseDiceScript, formatDiceQueue, DICE_LABELS } from '../game/dice'
import { openIntersectionPips } from '../game/analysis'
import { BOARD_WIDTH, BOARD_HEIGHT, HEX_TO_VERTICES } from '../game/gameRules'
import HexBoard from './HexBoard'
import BoardViewport from './BoardViewport'
import Analysis from './Analysis'
import Flights from './Flights'
import Won from './Won'
import GameLog from './GameLog'
import { WhatIfButtons, WhatIfPanel, WhatIfSign, Change } from './WhatIf'
import CompareBoards from './Compare'
import Corner from './Corner'
import { cornerWire } from './wire'
import Verdict from './Verdict'
import { closestLoser } from '../game/headline'
import Timeline from './Timeline'
import Dice, { TUMBLE } from './Dice'
import Icon from './Icons'
import ThemeSwitch from './ThemeSwitch'
import { ResourceCard, CardPicker, Bundle, CostCards, MiniHand, TradePanel, CardFace } from './Cards'
import { Settlement, TradeIcon, DevCardIcon, RoadIcon, DiceIcon, EndTurnIcon, CityIcon, RobberIcon, SettlementIcon } from './BoardArt'
import { paint } from './pictures'
import {
  playSound, getAudioSettings, subscribeAudioSettings, setAudioMuted, setAudioVolume,
} from '../audio/sounds'
import { soundsForTransition } from '../audio/gameSounds'

const RESOURCES = ['brick', 'wood', 'ore', 'wheat', 'sheep']

// Dev card display metadata. `playable: false` cards (Victory Point) are never
// actively played — they count silently toward the owner's own win total.
// Plays the cues implied by each game-state change. The prev→next diff lives in
// audio/gameSounds.js; this hook only handles timing, spacing a multi-cue
// transition (roll → income, build → turn handoff) so the sounds don't collide.
const CUE_SPACING_MS = 220

function useGameSounds(gameState, quiet) {
  const previousRef = useRef(gameState)
  useEffect(() => {
    const cues = quiet ? [] : soundsForTransition(previousRef.current, gameState)
    previousRef.current = gameState
    const timers = []
    cues.forEach((cue, i) => {
      if (i === 0) playSound(cue)
      else timers.push(setTimeout(() => playSound(cue), i * CUE_SPACING_MS))
    })
    return () => timers.forEach(clearTimeout)
  }, [gameState, quiet])
}

// What the last step brought: null unless the game just went on by one move. { key, cards on
// their way, the roll, whether it won }. Jumping about in a replay brings no news.
function useNews(state, at, still) {
  const [seen, setSeen] = useState({ at, state, news: null })
  if (seen.at !== at) {
    const step = !still && at === seen.at + 1, was = seen.state
    setSeen({ at, state, news: step ? {
      key: at,
      cards: cardMoves(was, state),
      roll: state.dice?.total && state.dice !== was.dice ? { total: state.dice.total, key: at } : null,
      won: state.winner !== null && was.winner === null,
      before: was,
    } : null })
  }
  return seen.news
}

// The state to read hands, scores and the log from: the one before the roll while its dice still tumble.
function useLanded(state, news, live) {
  const roll = live && state.dice?.die1 ? news?.roll?.key ?? null : null
  const [landed, setLanded] = useState(null)
  useEffect(() => {
    if (roll === null) return
    const timer = setTimeout(() => setLanded(roll), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : TUMBLE)
    return () => clearTimeout(timer)
  }, [roll])
  return roll === null || landed === roll ? state : news.before
}

// Mute toggle + volume slider. Settings live in the audio module (and
// localStorage), so this component just mirrors them.
function AudioControls() {
  const [settings, setSettings] = useState(getAudioSettings)
  useEffect(() => subscribeAudioSettings(setSettings), [])

  const silent = settings.muted || settings.volume === 0
  return (
    <div className="g-audio">
      <button
        className="g-audio-btn"
        onClick={() => setAudioMuted(!settings.muted)}
        title={settings.muted ? 'Unmute sound' : 'Mute sound'}
        aria-label={settings.muted ? 'Unmute sound' : 'Mute sound'}
        aria-pressed={settings.muted}
      >
        <Icon name={silent ? 'mute' : 'sound'} size={20} />
      </button>
      <input
        className="g-audio-slider"
        type="range"
        min={0}
        max={100}
        value={Math.round(settings.volume * 100)}
        onChange={e => setAudioVolume(Number(e.target.value) / 100)}
        title={`Volume ${Math.round(settings.volume * 100)}%`}
        aria-label="Volume"
      />
    </div>
  )
}

const ANY_MOVE = 'Build, trade, or end your turn'

function DiscardPanel({ player, required, onConfirm }) {
  const [counts, setCounts] = useState(EMPTY_HAND)
  const total = RESOURCES.reduce((sum, r) => sum + counts[r], 0)
  return (
    <div className="g-float-panel">
      <div className="g-panel-head">
        <span><strong style={{ color: paint(player.colour) }}>{player.name}</strong> Tap {required} card{required > 1 ? 's' : ''} to throw away</span>
      </div>
      <CardPicker counts={counts} max={player.resources} from={player.resources} cap={required} onChange={setCounts} />
      <div className="g-trade-actions">
        <button className="g-btn g-btn-primary" disabled={total !== required} onClick={() => onConfirm(counts)}>
          Discard {total}/{required}
        </button>
      </div>
    </div>
  )
}

const EMPTY_HAND = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 }

// Small number inputs, one per key (resources by default), capped at `max[k]` when given.
function CountInputs({ counts, max, onChange, keys = RESOURCES }) {
  return keys.map(r => (
    <label key={r} title={DEV_META[r]?.label ?? r} className={DEV_META[r] ? undefined : 'g-count-res'}>
      {DEV_META[r] ? <span><Icon name={DEV_META[r].icon} /> {DEV_META[r].label}</span> : <CardFace card={r} />}
      <input
        type="number"
        min={0}
        max={max ? max[r] : undefined}
        value={counts[r] ?? 0}
        aria-label={DEV_META[r]?.label ?? r}
        onChange={e => {
          const n = Math.max(0, Math.floor(+e.target.value || 0))
          onChange({ ...counts, [r]: max ? Math.min(max[r], n) : n })
        }}
      />
    </label>
  ))
}

const SANDBOX_TOOLS = {
  build: { label: 'Build', hint: 'Click a corner: settlement, again for a city, again to clear. Click an edge for a road.' },
  robber: { label: 'Robber', hint: 'Click the hex the robber is on.' },
  remove: { label: 'Remove', hint: 'Click any piece to take it off.' },
}

function ToolPicture({ tool, colour }) {
  return (
    <svg viewBox="-20 -20 40 40" width={44} height={44} aria-hidden="true">
      {tool === 'build' && <><g transform="translate(-8,0)"><SettlementIcon colour={colour} /></g><g transform="translate(9,4) scale(0.72)"><RoadIcon colour={colour} /></g></>}
      {tool === 'robber' && <RobberIcon />}
      {tool === 'picture' && <g strokeLinejoin="round"><rect x={-17} y={-12} width={34} height={25} rx={3} fill="#8fc7e8" stroke="#fff" strokeWidth={2.5} /><path d="M-15,11 L-5,-3 L2,5 L7,0 L15,11 Z" fill="#3c8a4a" /><circle cx={8} cy={-6} r={3} fill="#f4d03f" /></g>}
      {tool === 'remove' && <g strokeLinecap="round" stroke="#e05a4a" strokeWidth={6}><path d="M-10,-10 L10,10 M10,-10 L-10,10" /></g>}
    </svg>
  )
}

// Whose pieces, and which tool: in the edit panel, and under the board on phones.
// `tracing`: whether the picture the position is copied from lies under the board, or
// null without one.
function EditTools({ players, sandbox, setSandbox, tracing, onTrace }) {
  return (
    <>
      <div className="g-seats">
        {players.map((pl, i) => (
          <button
            key={pl.id}
            className={`g-pick${i === sandbox.player ? ' g-pick-on' : ''}`}
            aria-pressed={i === sandbox.player}
            onClick={() => setSandbox({ ...sandbox, player: i, draft: {} })}
          >
            <ToolPicture tool="build" colour={pl.colour} />
            <b>{pl.name}</b>
          </button>
        ))}
      </div>
      <div className="g-whatif-picks g-tools">
        {Object.entries(SANDBOX_TOOLS).map(([tool, { label }]) => (
          <button key={tool} className={`g-pick${tool === sandbox.tool ? ' g-pick-on' : ''}`} aria-pressed={tool === sandbox.tool} onClick={() => setSandbox({ ...sandbox, tool })}>
            <ToolPicture tool={tool} colour={players[sandbox.player].colour} />
            <b>{label}</b>
          </button>
        ))}
        {tracing !== null && (
          <button className={`g-pick${tracing ? ' g-pick-on' : ''}`} aria-pressed={tracing} onClick={onTrace}>
            <ToolPicture tool="picture" />
            <b>Picture</b>
          </button>
        )}
      </div>
    </>
  )
}

// What the rules would not allow in the position being edited; ringed on the board.
function Warnings({ list }) {
  return list.map(w => <span key={w.text} className="g-warning">{w.text}</span>)
}

// Sandbox editor: pieces are placed by clicking the board with the chosen
// player and tool; hands, dev cards, knights and the turn are set here.
// Every change is a recorded sandbox action.
// The turn a position is from. Kept while typing; a number no game reaches is put back.
function TurnNumber({ turn, onTurn }) {
  const [text, setText] = useState(String(turn))
  const keep = () => {
    const n = Number(text)
    if (!Number.isInteger(n) || n < 1 || n > TURN_MAX) setText(String(turn))
    else if (n !== turn) onTurn(n)
  }
  return <input type="text" inputMode="numeric" className="g-turn-number" value={text} aria-label="Turn number" onChange={e => setText(e.target.value)} onBlur={keep} onKeyDown={e => { if (e.key === 'Enter') keep() }} />
}

function SandboxPanel({ tracing, onTrace, state, warnings, sandbox, setSandbox, draft, setDraft, onEdit, onDone }) {
  const p = state.players[sandbox.player]
  // `draft` is only what is being typed; recorded as soon as focus leaves the group.
  const hand = draft.hand ?? p.resources
  const dev = draft.dev ?? Object.fromEntries(DEV_ORDER.map(t => [t, p.devCards.filter(c => c.type === t).length]))
  const knights = draft.knights ?? p.knightsPlayed
  function keep() {
    const edits = draftEdits(state, sandbox.player, draft)
    if (!edits.length || onEdit(edits)) setDraft({}) // a refused value stays, to be put right
  }
  const onBlur = e => { if (!e.currentTarget.contains(e.relatedTarget)) keep() }
  const onKeyDown = e => { if (e.key === 'Enter') keep() }
  return (
    <>
      <div className="g-side-section">
        <strong>Edit position</strong>
        <EditTools players={state.players} sandbox={sandbox} setSandbox={setSandbox} tracing={tracing} onTrace={onTrace} />
        <Warnings list={warnings} />
        {tracing && <span className="g-ok">Your picture lies under the board. Click whatever does not match it, then add the robber and the cards.</span>}
        <span className="g-dim">{SANDBOX_TOOLS[sandbox.tool].hint}</span>
      </div>

      <div className="g-side-section" onBlur={onBlur} onKeyDown={onKeyDown}>
        <label className="g-field">Name
          <input type="text" value={draft.name ?? p.name} maxLength={NAME_MAX} onChange={e => setDraft({ ...draft, name: e.target.value })} />
        </label>
        <strong>{p.name}: cards</strong>
        <div className="g-modal-row">
          <CountInputs counts={hand} onChange={h => setDraft({ ...draft, hand: h })} />
        </div>
        <strong>{p.name}: dev cards</strong>
        <div className="g-modal-row g-dev-inputs">
          <CountInputs counts={dev} onChange={d => setDraft({ ...draft, dev: d })} keys={DEV_ORDER} />
          <label><span><Icon name="sword" /> Knights already played</span>
            <input type="number" min={0} value={knights} aria-label="Knights played"
              onChange={e => setDraft({ ...draft, knights: Math.max(0, Math.floor(+e.target.value || 0)) })} />
          </label>
        </div>
      </div>

      <div className="g-side-section">
        <label className="g-field">To move
          <select value={state.currentPlayerIndex} onChange={e => onEdit({ op: 'setTurn', player: +e.target.value, rolled: state.dice !== null })}>
            {state.players.map((pl, i) => <option key={pl.id} value={i}>{pl.name}</option>)}
          </select>
        </label>
        <label className="g-field">Turn
          <TurnNumber key={state.turn} turn={state.turn} onTurn={turn => onEdit({ op: 'setTurn', player: state.currentPlayerIndex, rolled: state.dice !== null, turn })} />
        </label>
        <label className="g-field">
          <input type="checkbox" checked={state.dice !== null} onChange={e => onEdit({ op: 'setTurn', player: state.currentPlayerIndex, rolled: e.target.checked })} />
          has rolled this turn
        </label>
        <button className="g-btn g-btn-primary" onClick={onDone}>Done: play from here</button>
      </div>
    </>
  )
}

// Beside a replay: what just happened, what comes next, and starting another line from here.
function ReplayPanel({ dice, onWhatIf }) {
  return (
    <div className="g-side-section">
      <WhatIfButtons dice={dice} onSame={() => onWhatIf(false)} onFresh={() => onWhatIf(true)} />
    </div>
  )
}

// Scripted dice: show and replace the queue of upcoming rolls mid-game.
function ScriptedDice({ queue, onSet }) {
  const [draft, setDraft] = useState(formatDiceQueue(queue))
  const parsed = parseDiceScript(draft)
  return (
    <div className="g-side-section">
      <strong>Scripted dice</strong>
      <span className="g-dim">Next: {queue.length ? formatDiceQueue(queue) : 'random (queue empty)'}</span>
      <label className="g-field">Rolls
        <input type="text" value={draft} onChange={e => setDraft(e.target.value)} placeholder="e.g. 6 8 3+4" aria-label="Scripted rolls" />
      </label>
      {typeof parsed === 'string' && <ul className="g-errors"><li>{parsed}</li></ul>}
      <button className="g-btn" disabled={typeof parsed === 'string'} onClick={() => onSet(parsed)}>Set queue</button>
    </div>
  )
}

// One button in the action bar: a picture, a count badge, a label, and the
// cost. `onAsk(true)` when someone wants to know that: a mouse over it, or a press
// while it can't be used, so on those tiles it stays pressable.
function ActionTile({ label, badge, active, disabled, onClick, onAsk, primary, children }) {
  return (
    <button
      className={`g-tile${active ? ' g-tile-active' : ''}${primary ? ' g-tile-primary' : ''}${disabled ? ' g-tile-off' : ''}`}
      disabled={disabled && !onAsk}
      aria-disabled={disabled}
      onClick={disabled ? () => onAsk(true) : () => { onAsk?.(false); onClick() }}
      onFocus={onAsk && (e => { if (e.currentTarget.matches(':focus-visible')) onAsk(true) })}
      onBlur={onAsk && (() => onAsk(false))}
      onPointerEnter={onAsk && (e => { if (e.pointerType === 'mouse') onAsk(true) })}
      onPointerLeave={onAsk && (e => { if (e.pointerType === 'mouse') onAsk(false) })}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
    >
      <svg viewBox="-20 -20 40 40" width={42} height={42} aria-hidden="true">{children}</svg>
      {badge != null && <span className="g-tile-badge">{badge} left</span>}
      <span className="g-tile-label">{label}</span>
    </button>
  )
}

// The cards that came into a hand with the last move, while it is the same player's.
function useGains(who, hand, moves) {
  const [seen, setSeen] = useState({ who, hand, moves, gains: {} })
  if (seen.who !== who || seen.moves !== moves) {
    const same = seen.who === who && moves > seen.moves && hand && seen.hand
    setSeen({ who, hand, moves, gains: same ? Object.fromEntries(RESOURCES.map(r => [r, hand[r] - seen.hand[r]])) : {} })
  }
  return seen.gains
}

// A score; its hidden victory point cards stand apart on a small gold card. `open`: whether to show those; `over`: they are on the table.
function Score({ player, open, over }) {
  const inHand = open ? vpCardCount(player) : 0, total = player.victoryPoints + inHand
  const [seen, setSeen] = useState({ total, jumps: 0 })
  if (seen.total !== total) setSeen({ total, jumps: seen.jumps + 1 })
  return <span key={seen.jumps} className={seen.jumps ? 'g-score-new' : undefined}>{over ? total : player.victoryPoints}{inHand > 0 && !over && <small title={`${inHand} more in victory point cards`}><Icon name="trophy" size={13} />{inHand}</small>}</span>
}

const devCounts = p => p.devCards.reduce((n, c) => ({ ...n, [c.type]: (n[c.type] ?? 0) + 1 }), {})

// `hands`: everyone's cards under their name, as in a replay. `gaps`: on a what-if line, how far everyone's points are from the real game.
function PlayerList({ players, open, over, hands = false, gaps = null, currentPlayerIndex, largestArmy, longestRoad }) {
  return (
    <div className={`g-players${hands ? '' : ' g-players-row'}`}>
      {players.map((p, i) => {
        const cards = RESOURCES.reduce((sum, r) => sum + p.resources[r], 0)
        return (
          <div key={p.id} data-seat={i} className={`g-player${i === currentPlayerIndex ? ' g-player-active' : ''}`} style={{ '--who': paint(p.colour) }}>
            <svg className="g-phouse" viewBox="-19 -20 38 32" aria-hidden="true"><Settlement x={0} y={0} colour={p.colour} /></svg>
            <span className="g-pname">{p.name}</span>
            {largestArmy === i && <span className="g-badge"><Icon name="army" label="Largest Army" /></span>}
            {longestRoad === i && <span className="g-badge"><Icon name="road" label="Longest Road" /></span>}
            <span className="g-pstat" title="resource cards"><Icon name="cards" /> {cards}</span>
            <span className="g-pvp" title="victory points"><Score player={p} open={open} over={over} /></span>
            {gaps?.[i] ? <span className="g-pgap" title="Against the real game"><Change real={0} line={gaps[i]} /></span> : null}
            {hands && <MiniHand row={{ hand: p.resources, dev: devCounts(p) }} />}
          </div>
        )
      })}
    </div>
  )
}

// The current player's own development cards. Only ever shows the player whose
// turn it is — other players' hands (including hidden VP cards) stay private.
function DevHand({ player, canPlay, onPlay }) {
  const counts = {}
  const newlyByType = {}
  player.devCards.forEach(c => {
    counts[c.type] = (counts[c.type] || 0) + 1
    if (c.newlyBought) newlyByType[c.type] = (newlyByType[c.type] || 0) + 1
  })
  const types = DEV_ORDER.filter(t => counts[t])
  if (types.length === 0) return <div className="g-devhand g-devhand-empty">No dev cards</div>
  return (
    <div className="g-devhand">
      {types.map(t => {
        const meta = DEV_META[t]
        const playableNow = meta.playable && canPlay && counts[t] - (newlyByType[t] || 0) > 0
        const tooNew = counts[t] === newlyByType[t]
        return (
          <div key={t} className="g-devcard" title={meta.label}>
            <span className="g-devcard-icon"><Icon name={meta.icon} /></span>
            <span className="g-devcard-count">{counts[t]}</span>
            <span className="g-devcard-label">{meta.label}</span>
            {meta.playable
              ? <button className="g-devcard-play" disabled={!playableNow} onClick={() => onPlay(t)}>{tooNew ? 'Next turn' : 'Play'}</button>
              : <span className="g-devcard-vp">+VP</span>}
          </div>
        )
      })}
    </div>
  )
}

// Online room: the invite, and who plays each seat. Seats nobody has taken
// are played on the host's screen.
function OnlinePanel({ online, players }) {
  const [copied, setCopied] = useState(false)
  const host = online.role === 'host'
  const owner = i => {
    const id = online.seats[i]
    if (id === null) return host ? 'You' : 'Host'
    if (id === online.myId) return 'You'
    return online.names[id] ?? 'Guest'
  }
  async function copy() {
    try { await navigator.clipboard.writeText(online.inviteLink); setCopied(true) } catch { setCopied(false) }
  }
  return (
    <section className="g-side-section g-online">
      <div className="g-online-head">
        <strong>{online.code ? <>Room <b>{online.code}</b></> : 'Opening a room…'}</strong>
        {host && online.inviteLink && <button className="g-btn g-btn-primary" onClick={copy}><Icon name="link" size={16} /> {copied ? 'Copied' : 'Copy link'}</button>}
        {host && <button className="g-btn" onClick={online.onStop} aria-label="Stop playing online" title="Stop playing online">Stop</button>}
      </div>
      {online.error && <ul className="g-errors"><li>{online.error}</li></ul>}
      {!host && online.status === 'closed' && <ul className="g-errors"><li>Lost the connection to the host.</li></ul>}
      <div className="g-online-seats">
        {players.map((p, i) => {
          const id = online.seats[i], act = !host && id === null ? ['Take seat', online.onClaim] : !host && id === online.myId ? ['Leave seat', online.onRelease] : host && id !== null ? ['Take back', online.onReclaim] : null
          return (
            <div key={p.id} className="g-online-seat" style={{ '--who': paint(p.colour) }} title={p.name}>
              <span>{owner(i)}</span>
              {act && <button className="g-btn" onClick={() => act[1](i)} aria-label={`${act[0]}: ${p.name}`}>{act[0]}</button>}
            </div>
          )
        })}
      </div>
      <details className="g-online-help">
        <summary>{host ? 'How do friends join?' : 'How does this work?'}</summary>
        <p>{host ? 'They open the link, enter a name and take a seat. Seats nobody takes are played here. A VPN such as Cloudflare WARP can stop friends connecting: turn it off while hosting.' : 'Take a seat to play it (one each). Seats nobody takes are played by the host.'}</p>
        {host && online.inviteLink && <input className="g-online-link" readOnly value={online.inviteLink} onFocus={e => e.target.select()} aria-label="Invite link" />}
      </details>
    </section>
  )
}

// The play screen. `game` is the engine record { options, actions, state };
// every change is handed back through setGame.
export default function GameScreen({ game, setGame, online = null, parent = null, onHostOnline, onHome, onWhatIf, onRetry, onOpenParent, onExport, onShare, startAt = null, startNote = null, startEditing = false, picture = null }) {
  // Which seats this screen plays: all of them offline; online, the host plays
  // untaken seats and a guest the seats they took.
  const owns = i => !online || online.seats[i] === (online.role === 'host' ? null : online.myId)
  const guest = online?.role === 'guest'
  // null = live, else action index on screen. A shared link opens at its moment.
  const [replayFrom, setReplayAt] = useState(startAt !== null && startAt < game.actions.length ? startAt : null)
  const replaying = replayFrom !== null
  const replayAt = replaying ? Math.min(replayFrom, game.actions.length) : null // another tab may have undone moves
  // null | { player, tool, draft }. While the game stands in the middle of an edit (left
  // that way, or "Done" was undone) the editor is open: nothing else is safe to play.
  const editor = { player: game.state.currentPlayerIndex, tool: 'build', draft: {} }
  const [sandbox, setSandbox] = useState(startEditing && !guest ? editor : null)
  if (!sandbox && leftEditing(game.actions) && !guest && !replaying) setSandbox(editor)
  // A position being copied from a picture has it under the board; `doubt`: the spots
  // the reading was not sure of, until they are clicked.
  const [tracing, setTracing] = useState(picture !== null)
  const [doubt, setDoubt] = useState(picture?.doubt ?? [])
  const [copyLink, setCopyLink] = useState(null) // a share link the browser would not copy
  const [noting, setNoting] = useState(false) // writing a note to go with the link
  const [greeted, setGreeting] = useState(startAt !== null ? game.actions.length : null) // the words on a game opened from a link, until closed or the first move
  const greeting = greeted === game.actions.length
  const [copied, setCopied] = useState(null) // what the message about a copied link says
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(null), 7000)
    return () => clearTimeout(timer)
  }, [copied])
  const replayStates = useMemo(
    () => (replaying ? replay(game.options, game.actions).states : null),
    [replaying, game.options, game.actions],
  )
  // The replay steps from stop to stop: one per action, one for a whole edit.
  const stops = useMemo(() => replayStops(game.actions), [game.actions])
  const stopOf = index => stops.findLastIndex(s => s <= index)
  const replayStop = replaying ? stopOf(replayAt) : null
  const seek = stop => setReplayAt(stops[Math.max(0, Math.min(stops.length - 1, stop))])
  const replayStarts = useMemo(() => (replayStates ? playerTurns(replayStates, stops).map(t => ({ ...t, index: stops.indexOf(t.index) })) : []), [replayStates, stops])
  // While replaying, everything below renders the historical position read-only.
  const gameState = replaying ? replayStates[replayAt] : game.state
  const [showPips, setShowPips] = useState(false)
  const [message, setMessage] = useState(null)
  const [corner] = useState(cornerWire)
  const [tab, setTab] = useState(null) // null: the first there is
  const [why, setWhy] = useState(null) // whose page of "What cost the game?" is open
  // Every state of the game, for that page, the Analysis tab and the turns worth another look.
  const allStates = useMemo(
    () => replayStates ?? (tab === 'analysis' || why !== null ? replay(game.options, game.actions).states : null),
    [tab, why, replayStates, game.options, game.actions],
  )
  const history = useMemo(() => {
    if (tab !== 'analysis') return null
    const at = replaying ? replayAt : game.actions.length // cut at the replay position, if any
    return { states: allStates.slice(0, at + 1), actions: game.actions.slice(0, at) }
  }, [tab, allStates, replaying, replayAt, game.actions])
  const moments = useMemo(() => (allStates && !online ? worthALook(keyMoments(allStates, game.actions), allStates) : []), [allStates, online, game.actions])
  // On a "what if" line: how it stands against the game it was cut from. Not in
  // an online game: it shows every player's cards.
  const parentGame = online ? null : parent?.game, parentAt = parent?.at
  const cmp = useMemo(() => (parentGame ? compareLines(parentGame, parentAt, game) : null), [parentGame, parentAt, game])
  const [comparing, setComparing] = useState(startAt !== null && startAt === game.actions.length && !(parent && startAt <= parent.at + 1)) // a shared line opens on both boards, once it has a move of its own
  const [shared, setShared] = useState(comparing) // until that first look is closed
  const [showing, setShowing] = useState(false) // the big board with every hand
  // The browser's Back closes a full-screen view first, then the replay, then the game.
  // Each has its own step in the history on top of the game's (App.jsx): `over` counts
  // them. A step is taken back when what it stands for is closed another way.
  const depth = (replaying ? 1 : 0) + (comparing || showing ? 1 : 0)
  const leaving = useRef(null)
  useEffect(() => {
    const now = window.history.state, over = now?.over ?? 0
    if (depth > over) {
      if (!now?.inside) window.history.pushState({ inside: true }, '')
      for (let step = over + 1; step <= depth; step++) window.history.pushState({ inside: true, over: step }, '')
    }
    if (depth < over && leaving.current !== depth) {
      leaving.current = depth
      window.history.go(depth - over)
    }
  }, [depth])
  const onBrowserBack = useEffectEvent(() => {
    leaving.current = null
    if ((window.history.state?.over ?? 0) >= depth) return
    if (comparing || showing) { setComparing(false); setShowing(false); setShared(false) } else setReplayAt(null)
  })
  useEffect(() => {
    window.addEventListener('popstate', onBrowserBack)
    return () => window.removeEventListener('popstate', onBrowserBack)
  }, [])
  const [bannerSeen, setBannerSeen] = useState(false)
  const [tradeOpen, setTradeOpen] = useState(false)
  const [buildMode, setBuildMode] = useState(null) // null | 'road' | 'settlement' | 'city'
  const [devPanel, setDevPanel] = useState(null) // null | 'yearOfPlenty' | 'monopoly'
  // Phone layout: the sidebar is a slide-out menu and the tray can be folded away.
  const [menuOpen, setMenuOpen] = useState(false)
  const [trayOpen, setTrayOpen] = useState(true)
  const [trayTurn, setTrayTurn] = useState(null) // whose turn last opened the tray
  const [yop, setYop] = useState(EMPTY_HAND)

  const [dragging, setDragging] = useState(false) // the handle of the timeline is held
  // The log follows once the handle is let go: scrolling it along would cost every step a layout.
  useGameSounds(gameState, dragging)
  const news = useNews(gameState, replaying ? replayAt : game.actions.length, dragging)
  const table = useLanded(gameState, news, !replaying && !dragging), rolling = table !== gameState
  const [logShown, setLogShown] = useState(table.log.length)
  if (!dragging && logShown !== table.log.length) setLogShown(table.log.length)

  const currentPlayer = gameState.players[gameState.currentPlayerIndex]
  const isSetup = gameState.phase === 'setup'
  // Flip modes: the moment the board turns face up, before anyone rolls.
  const justDealt = game.options.twist && !isSetup && gameState.turn === 1 && gameState.currentPlayerIndex === 0 && gameState.dice === null
  const robber = gameState.robber
  const roadBuilding = gameState.roadBuilding
  const offer = gameState.tradeOffer
  const winner = gameState.winner !== null ? gameState.players[gameState.winner] : null
  // Someone has won: their points are counted on the board, with a bar over it, until that is
  // put away. A replay counts them when it plays into the win.
  const wonBar = winner && !sandbox && !replaying && !bannerSeen
  const counting = wonBar || (replaying && news?.won)

  // Victory point cards are shown where nobody is playing against them: a game being studied,
  // or a position from a link or with its cards typed in, until the first move from there.
  const standing = startAt === game.actions.length || (game.actions.at(-1)?.type === 'sandbox' && game.actions.some(a => a.type === 'sandbox' && a.edit.op === 'setDevCards'))
  const openCards = !online && (replaying || winner !== null || Boolean(parent) || standing)

  // The replay, open at a move, with its buttons in sight.
  const sidebar = useRef(null), centre = useRef(null)
  const [ringed, setRinged] = useState(null) // spots a reason points at, while the replay stands there: { at, marks, text }
  const rings = replaying && ringed?.at === replayAt ? ringed : null
  // Standing at a pin that says a build was possible: where.
  const pinned = replaying && !dragging && !rings ? moments.find(m => stopOf(m.index) === stopOf(replayAt)) : null, build = pinned?.kinds.find(k => k.kind === 'city' || k.kind === 'settlement')?.kind
  const possible = useMemo(() => (build ? couldBuild(gameState, pinned.player, build) : []), [build, pinned, gameState])
  function openReplay(index, rings = null) {
    setReplayAt(stops[stopOf(index)])
    setRinged(rings && { ...rings, at: stops[stopOf(index)] })
    sidebar.current.scrollTop = 0
    setMenuOpen(false)
    setTradeOpen(false)
    setBuildMode(null)
    setDevPanel(null)
  }
  function openLogLine(id) {
    const states = replayStates ?? replay(game.options, game.actions).states
    openReplay(Math.max(0, states.findIndex(s => s.log.length > id) - 1))
  }

  // Every change goes through the engine as a recorded action. An error string
  // becomes a transient toast. Returns whether the action(s) applied.
  // Several actions from one click are applied in order before committing.
  function act(actions) {
    let next = game
    for (const action of [].concat(actions)) {
      next = applyAction(next, action)
      if (typeof next === 'string') { setMessage(next); return false }
    }
    setGame(next, [].concat(actions))
    setMessage(null)
    return true
  }
  const me = gameState.currentPlayerIndex

  // End turn takes the place of Roll dice, so the second half of a double press on it is
  // not an End turn.
  const rolledAt = useRef(0)
  function handleRoll() {
    rolledAt.current = performance.now()
    act({ type: 'roll' })
  }

  function sandboxEdit(edits) {
    const problem = editProblem(gameState, [].concat(edits))
    if (problem) { setMessage(problem); return false }
    return act([].concat(edits).map(edit => ({ type: 'sandbox', edit })))
  }

  // A click on the board while editing the position.
  function editAt(spot) {
    const edit = clickEdit(gameState, sandbox, spot)
    setDoubt(list => list.filter(d => d.vertex !== spot.vertex || d.edge !== spot.edge))
    if (edit) sandboxEdit(edit)
  }

  function handleIntersectionClick(intersectionIndex) {
    if (sandbox) { editAt({ vertex: intersectionIndex }); return }
    const ownSettlement = currentPlayer.settlements.some(s => s.intersectionIndex === intersectionIndex)
    const city = buildMode === 'city' || (buildMode !== 'settlement' && gameState.phase !== 'setup' && ownSettlement)
    if (act({ type: city ? 'upgradeToCity' : 'placeSettlement', player: me, vertex: intersectionIndex })) setBuildMode(null)
  }

  function handleEdgeClick(edgeIndex) {
    if (sandbox) { editAt({ edge: edgeIndex }); return }
    if (act({ type: 'placeRoad', player: me, edge: edgeIndex })) setBuildMode(null)
  }

  // The one cue not derived from the state diff: a bank trade only shuffles
  // cards between a hand and the bank, which is indistinguishable from paying
  // a build cost, so it's announced from the handler that knows what happened.
  function handleBankTrade(plan) {
    const ok = act(plan)
    if (ok) playSound('trade')
    return ok
  }

  function handleOffer(to, give, get) {
    act({ type: 'proposeTrade', player: me, to, give, get })
  }

  // Player trades only move cards between hands, like a bank trade, so the
  // cue is played here rather than derived from the state diff.
  function handleAcceptTrade() {
    if (act({ type: 'acceptTrade', player: gameState.tradeOffer.to })) { playSound('trade'); setTradeOpen(false) }
  }

  function handleDiscard(playerIndex, counts) {
    act({ type: 'discard', player: playerIndex, cards: counts })
  }

  function handleHexClick(hexIndex) {
    if (sandbox) { editAt({ hex: hexIndex }); return }
    act({ type: 'moveRobber', player: me, hex: hexIndex })
  }

  function handleSteal(victimIndex) {
    act({ type: 'steal', player: me, victim: victimIndex })
  }

  function handleBuyDev() {
    act({ type: 'buyDevCard', player: me })
  }

  function handlePlayDev(type) {
    if (type === 'knight') { act({ type: 'playKnight', player: me }); return }
    if (type === 'roadBuilding') { act({ type: 'playRoadBuilding', player: me }); return }
    setDevPanel(type) // yearOfPlenty / monopoly need a resource choice first
  }

  function handlePlayYearOfPlenty() {
    const picks = RESOURCES.flatMap(r => Array(yop[r]).fill(r))
    if (act({ type: 'playYearOfPlenty', player: me, picks })) { setDevPanel(null); setYop(EMPTY_HAND) }
  }

  function handlePlayMonopoly(resource) {
    if (act({ type: 'playMonopoly', player: me, resource })) setDevPanel(null)
  }

  // Take back the last action. Off in online games: the others have seen it.
  const undoFloor = parent ? parent.at + 1 : 0
  const canUndo = !online && !replaying && game.actions.length > undoFloor
  const [presses, setPresses] = useState([]) // real turns played in one press, as { from, to } in actions
  function handleUndo() {
    const from = presses.find(p => p.to === game.actions.length)?.from ?? game.actions.length - 1
    let back = undo(game, undoFloor)
    while (back && back.actions.length > from) back = undo(back, undoFloor)
    if (!back) return
    setPresses(list => list.filter(p => p.to <= back.actions.length))
    setGame(back)
    if (!leftEditing(back.actions)) setSandbox(null)
    setMessage(null)
    setTradeOpen(false)
    setBuildMode(null)
    setDevPanel(null)
  }

  // On a "what if" line: do what was done in the real game, in this turn or everyone's
  // up to the next turn of the player whose move was changed.
  function playOn({ game: next, done, skipped, traded, stuck }) {
    setGame(next, done)
    setPresses(list => [...list, { from: game.actions.length, to: next.actions.length }])
    setNotice({ at: next.actions, text: [tradedFor(traded, next.state.players), leftOut(skipped, next.state.players), stuck && `${stuck}. Then the real moves go on.`].filter(Boolean).join(' ') })
    setMessage(null)
    setTradeOpen(false)
    setBuildMode(null)
    setDevPanel(null)
  }
  const [notice, setNotice] = useState(null) // what the real moves left out, shown until the next move: { at, text }
  const told = notice?.at === game.actions && notice.text
  const untouched = Boolean(parent) && game.actions.length === undoFloor // a what-if before its first move: nothing to set against the real game yet
  const realTurn = cmp?.turn && !sandbox && !replaying && !untouched
  const noRealTurn = !sandbox && !replaying && winner === null && cmp?.turnProblem // why it can't go on
  const warnings = useMemo(() => (sandbox ? positionWarnings(game.state) : []), [sandbox, game.state])

  function handleEndTurn() {
    if (performance.now() - rolledAt.current < 500) return
    setMessage(null)
    setTradeOpen(false)
    setBuildMode(null)
    setDevPanel(null)
    act({ type: 'endTurn' })
  }

  // Both Done buttons: a value that was refused is tried again, and keeps the editor open.
  function finishSandbox() {
    if (sandboxEdit([...draftEdits(gameState, sandbox.player, sandbox.draft), { op: 'resume' }])) setSandbox(null)
  }

  // Header status chip: reflects robber/discard/road-building state or the setup prompt.
  // In a replay or the editor the way out stands in its place.
  let status = null
  let statusAlert = false
  if (robber?.stage === 'discard') {
    const p = gameState.players[robber.pending[0]]
    status = `${p.name}: discard ${robber.required[robber.pending[0]]}`
    statusAlert = true
  } else if (robber?.stage === 'move') {
    status = 'Move the robber'
    statusAlert = true
  } else if (robber?.stage === 'steal') {
    status = 'Choose who to rob'
    statusAlert = true
  } else if (roadBuilding) {
    status = `Place ${roadBuilding.remaining} free road${roadBuilding.remaining > 1 ? 's' : ''}`
    statusAlert = true
  } else if (isSetup) {
    status = `Place a ${gameState.setup.expecting}`
  }

  // In play phase, dice must be rolled before building/trading/ending the turn.
  // Dev cards remain playable pre-roll, so canPlayDev is not gated on the roll.
  const preRoll = gameState.phase === 'play' && gameState.dice === null && !robber && winner === null
  const canRoll = !isSetup && gameState.dice === null && winner === null && !robber && !roadBuilding
  const canEndTurn = !isSetup && !robber && !roadBuilding && winner === null && gameState.dice !== null
  const canBuyDev = !isSetup && !robber && !roadBuilding && winner === null
  const canTradeOrBuild = !isSetup && !preRoll
  const canPlayDev = gameState.phase === 'play' && !gameState.devCardPlayedThisTurn && !robber && !roadBuilding && winner === null
  const myTurn = owns(gameState.currentPlayerIndex)
  // Unfold the tray when a turn of ours starts (state adjusted during render, not in an effect).
  const turnKey = myTurn ? `${gameState.turn}:${gameState.currentPlayerIndex}:${gameState.phase}` : null
  if (turnKey !== trayTurn) {
    setTrayTurn(turnKey)
    if (turnKey && !trayOpen) setTrayOpen(true)
  }
  const showActions = !robber && !winner && !roadBuilding && !sandbox && !replaying && myTurn
  // On a phone the trade sheet lies over the foot of the board: that much of it is kept free, and the board fits the rest.
  const trading = tradeOpen && showActions && !preRoll && !offer
  useLayoutEffect(() => {
    const table = centre.current, sheet = trading && table?.closest('.g-app').querySelector('.g-float-panel')
    if (!sheet) return
    const measure = () => {
      const top = sheet.offsetParent.getBoundingClientRect().top + sheet.offsetTop // where it comes to rest
      table.style.setProperty('--covered', window.innerWidth > 720 ? '0px' : `${Math.max(0, table.getBoundingClientRect().bottom - top)}px`)
    }
    const watch = new ResizeObserver(measure)
    watch.observe(sheet)
    watch.observe(table)
    return () => { watch.disconnect(); table.style.removeProperty('--covered') }
  }, [trading])
  const interactive = !replaying && !rolling
  const boardInteractive = !replaying && !(rolling && robber) && (sandbox || myTurn) // building need not wait for the dice
  // Whose cards this screen shows: the player to move if it's ours, else our first seat.
  // While someone has to discard it is theirs.
  const discarding = robber?.stage === 'discard' && !rolling && !sandbox && owns(robber.pending[0]) ? robber.pending[0] : null
  const viewerIndex = discarding !== null ? discarding : myTurn ? gameState.currentPlayerIndex : gameState.players.findIndex((_, i) => owns(i))
  const viewer = viewerIndex >= 0 ? gameState.players[viewerIndex] : null
  const inHand = table.players[viewerIndex]?.resources // the same once the dice lie still
  const gains = useGains(viewerIndex, viewer?.resources, replaying ? replayAt : game.actions.length)
  const ownerLabel = online ? i => {
    const id = online.seats[i]
    if (id === null) return online.role === 'host' ? 'you' : 'host'
    return id === online.myId ? 'you' : (online.names[id] ?? 'guest')
  } : null

  // Where each piece could go right now; the board glows the chosen kind's spots.
  const spots = useMemo(() => (replaying || sandbox || !myTurn ? null : {
    road: legalSpots(gameState, 'road'),
    settlement: legalSpots(gameState, 'settlement'),
    city: legalSpots(gameState, 'city'),
  }), [gameState, replaying, sandbox, myTurn])
  const mode = buildMode && showActions && spots?.[buildMode].length ? buildMode : null
  const spotKind = isSetup ? gameState.setup.expecting : roadBuilding ? 'road' : mode
  const glow = spots && spotKind ? spots[spotKind] : []
  // Who the robber can take a card from: a press on any of their houses beside it, or on their name.
  const stealing = robber?.stage === 'steal' && interactive && !sandbox && myTurn
  const victims = stealing ? robber.candidates.flatMap(i => {
    const { name, colour, settlements, cities } = gameState.players[i]
    return [...settlements, ...cities].filter(p => HEX_TO_VERTICES[gameState.robberHex].includes(p.intersectionIndex))
      .map(p => ({ vertex: p.intersectionIndex, label: `Take a card from ${name}`, colour, onPick: () => handleSteal(i) }))
  }) : undefined
  const canAffordDev = canBuyDev && typeof dispatch(gameState, { type: 'buyDevCard', player: me }) !== 'string'
  const piecesLeft = {
    road: PIECE_LIMITS.roads - currentPlayer.roads.length,
    settlement: PIECE_LIMITS.settlements - currentPlayer.settlements.length,
    city: PIECE_LIMITS.cities - currentPlayer.cities.length,
  }
  // What a tile costs and why it is greyed out, asked by pointing at it or pressing it.
  // The answer goes with the next move: on a phone nothing else would take it away.
  const [question, setQuestion] = useState(null) // null | { kind: 'road' | 'settlement' | 'city' | 'devCard', at: the moves so far }
  const ask = kind => on => setQuestion(was => (on ? { kind, at: game.actions } : was?.kind === kind ? null : was))
  const asked = question?.at === game.actions ? question.kind : null
  function aboutTile(kind) {
    if (isSetup) return `Not yet. First place a ${gameState.setup.expecting}: choose a glowing ${gameState.setup.expecting === 'road' ? 'edge' : 'corner'}`
    const cost = BUILD_COSTS[kind], hand = currentPlayer.resources
    const short = Object.entries(cost).some(([r, n]) => hand[r] < n)
    if (kind === 'devCard' ? gameState.devCardDeck.length === 0 : piecesLeft[kind] <= 0) return 'None left'
    if (!short && preRoll && !(kind === 'devCard' && canAffordDev)) return 'Roll the dice first' // older games sell them before the roll
    if (!short && kind !== 'devCard' && !spots?.[kind].length) return { road: 'No free edge to build on', settlement: 'No free corner on your roads', city: 'No settlement to upgrade' }[kind]
    return <>{{ road: 'Road', settlement: 'Settlement', city: 'City', devCard: 'Dev card' }[kind]} needs <CostCards cost={cost} hand={hand} /></>
  }
  const toggleBuild = kind => { setBuildMode(m => (m === kind ? null : kind)); setTradeOpen(false); setDevPanel(null) }

  const { friendly, points: goal } = formatOf(gameState)
  // One line telling the player what to do next.
  let prompt = null
  if (showActions) {
    if (isSetup) prompt = `${game.actions.length === 0 && !online ? 'You play every colour, or pass it round. ' : ''}Place a ${gameState.setup.expecting}: choose a glowing ${gameState.setup.expecting === 'road' ? 'edge' : 'corner'}`
    else if (preRoll && justDealt) prompt = `${game.options.twist === 'pips' ? 'The numbers' : 'The hexes'} have landed. Roll the dice to start`
    else if (preRoll) prompt = 'Roll the dice to start your turn'
    else if (mode === 'road') prompt = 'Choose a glowing edge to build a road'
    else if (mode === 'settlement') prompt = 'Choose a glowing corner to build a settlement'
    else if (mode === 'city') prompt = 'Choose a glowing settlement to make it a city'
    else if (untouched) prompt = 'What if? Build, trade, or end the turn'
    else if (news?.roll && !rolling && paidNothing(news.before, gameState, me)) prompt = `A ${news.roll.total} brings ${currentPlayer.name} no cards. ${ANY_MOVE}`
    else prompt = ANY_MOVE
  } else if (robber?.stage === 'move' && interactive && !sandbox && myTurn) {
    prompt = `${currentPlayer.name}: choose a hex to move the robber there${friendly ? `, not beside a player with only ${FRIENDLY} points` : ''}`
  } else if (guest && !gameState.players.some((_, i) => owns(i))) {
    prompt = 'Take a seat to play: Online panel, or the menu on a phone'
  } else if (online && !sandbox && !replaying && winner === null && !myTurn) {
    const waitingOn = robber?.stage === 'discard' ? robber.pending[0] : gameState.currentPlayerIndex
    if (!owns(waitingOn)) prompt = `Waiting for ${gameState.players[waitingOn].name} (${ownerLabel(waitingOn)})…`
  }

  // Copy a link that opens this game at the moment on screen. Where the browser
  // won't let a page copy, the link is shown to copy by hand.
  async function copyLinkWith(note) {
    setMenuOpen(false)
    setNoting(false)
    const link = await onShare(replaying ? replayAt : game.actions.length, note)
    if (!link) { setMessage('This game is too long for a link. Save it as a file instead.'); return }
    try {
      await navigator.clipboard.writeText(link)
      setCopied(note ? 'Link copied, with your note' : cmp && !replaying ? 'Link copied. It opens both boards side by side' : 'Link copied. It opens the game at this exact moment')
    } catch {
      setCopyLink(link)
    }
  }

  // Escape closes whatever is open, the last thing first.
  const onEscape = useEffectEvent(e => {
    if (e.key !== 'Escape' || comparing || showing) return
    if (noting) setNoting(false)
    else if (copyLink) setCopyLink(null)
    else if (menuOpen) setMenuOpen(false)
    else if (tradeOpen || devPanel || buildMode) { setTradeOpen(false); setDevPanel(null); setBuildMode(null) }
  })
  useEffect(() => {
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [])

  // Arrow keys step the replay, unless someone is typing or on a slider.
  const onReplayKey = useEffectEvent(e => {
    if (!replaying || e.target.closest?.('input, select, textarea')) return
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.defaultPrevented) { e.preventDefault(); seek(replayStop + (e.key === 'ArrowRight' ? 1 : -1)) }
  })
  useEffect(() => {
    window.addEventListener('keydown', onReplayKey)
    return () => window.removeEventListener('keydown', onReplayKey)
  }, [])

  // Kept as it is while the replay moves on: only what it shows can change it.
  const canPick = !guest && !sandbox
  const logPane = useMemo(
    () => <GameLog log={game.state.log} shown={logShown} players={game.state.players} onPick={canPick ? openLogLine : null} open={menuOpen} />,
    [game.state.log, logShown, game.state.players, canPick, allStates, menuOpen], // eslint-disable-line react-hooks/exhaustive-deps -- openLogLine only reads these
  )
  const finished = winner !== null && !sandbox && !wonBar // and looked at
  const inLine = parent && !online && !sandbox && !replaying, openTab = tab === 'analysis' ? tab : inLine && tab !== 'log' ? 'line' : 'log'
  const replayPanel = replaying && (
    <ReplayPanel
      dice={gameState.dice?.die1 ? gameState.dice : null}
      onWhatIf={fresh => {
        const error = onWhatIf(replayAt, fresh)
        if (error) setMessage(error)
      }}
    />
  )

  const gameButtons = !sandbox && !replaying && !guest && (
    <>
      {!online && <button className="g-btn g-btn-primary" onClick={() => { setMenuOpen(false); onHostOnline() }}><Icon name="people" size={20} /> Play online</button>}
      <button className="g-btn" onClick={() => copyLinkWith(null)}><Icon name="link" size={20} /> Share</button>
      <button className="g-btn" onClick={onExport}><Icon name="folder" size={20} /> Save as a file</button>
      <button className="g-btn" onClick={() => openReplay(game.actions.length)}><Icon name="undo" size={20} /> Replay</button>
      {/* Not while the board is face down: a finished edit ends the setup, which would deal it. */}
      {!gameState.hidden && <button className="g-btn" onClick={() => { sidebar.current.scrollTop = 0; setMenuOpen(false); setSandbox(editor); setTradeOpen(false); setBuildMode(null); setDevPanel(null) }}>
        <Icon name="pencil" size={20} /> Edit position
      </button>}
    </>
  )

  return (
    <div className={`g-app g-game${trayOpen ? '' : ' g-tray-folded'}${replaying || sandbox ? ' g-replaying' : ''}${sandbox ? ' g-editing' : ''}${replaying || wonBar ? ' g-foot' : ''}${rings ? ' g-ringed' : ''}${tab === 'analysis' && !finished ? ' g-reading' : ''}${rolling ? ' g-rolling' : ''}${trading ? ' g-trading' : ''}${dragging ? ' g-scrubbing' : ''}`}>
      <header className="g-header">
        <button className="g-brand" onClick={onHome} title="Home" aria-label="Home"><Icon name="hex" size={28} /><span className="g-brand-text"> Catanalyst</span></button>
        <span className="g-turn"><svg viewBox="-19 -20 38 32" width={30} height={26} aria-hidden="true"><Settlement colour={(winner ?? currentPlayer).colour} /></svg>{winner ? `${winner.name} won` : `${currentPlayer.name}'s turn`}</span>
        <span className="g-phase">{gameState.hidden ? (gameState.hidden.kind === 'pips' ? 'Setup, numbers hidden' : 'Setup, hexes hidden') : sandbox ? `Editing turn ${gameState.turn}` : isSetup ? 'Setup' : `Turn ${gameState.turn}`} · {gameState.format === 'duel' ? `1v1 to ${goal}` : `${DICE_LABELS[gameState.diceMode].split(' (')[0]} dice`}</span>
        <div className="g-header-right">
          {replaying && !guest && <button className="g-btn" onClick={() => copyLinkWith(null)} title="Share this moment" aria-label="Share this moment"><Icon name="link" size={18} /><span className="g-desk-only"> Share this moment</span></button>}
          {replaying && <button className="g-btn g-btn-primary g-way-out" onClick={() => setReplayAt(null)} aria-label="Close replay"><Icon name="close" size={18} /><span className="g-desk-only"> Close replay</span></button>}
          {sandbox && !replaying && <button className="g-btn g-btn-primary g-way-out g-desk-only" onClick={finishSandbox}><Icon name="check" size={18} /> Done editing</button>}
          {status && !rolling && !replaying && !sandbox && <span className={`g-status${statusAlert ? ' g-status-alert' : ''}`} title={status}>{status}</span>}
          <span className="g-header-actions">
            {gameButtons && <button className="g-btn" onClick={() => copyLinkWith(null)}><Icon name="link" size={18} /> Share</button>}
            {gameButtons && <button className="g-btn" onClick={() => openReplay(game.actions.length)}><Icon name="back" size={16} /> Replay</button>}
            <button className="g-btn g-more-btn" popoverTarget="more" aria-label="More"><Icon name="menu" size={22} /></button>
            <div id="more" popover="auto" className="g-more" onClick={e => { if (e.target.closest('.g-btn')) e.currentTarget.hidePopover() }}>
              {gameButtons}
              <ThemeSwitch label />
            <AudioControls />
            </div>
          </span>
          <button className="g-btn g-menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}><Icon name="menu" size={22} /></button>
        </div>
      </header>

      {/* Phones: the player list is in the menu, so keep the score in view here. */}
      <div className="g-scores" aria-label="Score">
        {table.players.map((p, i) => (
          <span key={p.id} data-seat={i} className={i === gameState.currentPlayerIndex ? 'g-score-now' : undefined} style={{ borderColor: paint(p.colour) }} title={p.name}>
            <em><svg viewBox="-19 -20 38 32" aria-hidden="true"><Settlement x={0} y={0} colour={p.colour} /></svg>{p.name}</em>
            <b><Score player={p} open={openCards} over={winner !== null} /></b>
            <i><Icon name="cards" />{RESOURCES.reduce((sum, r) => sum + p.resources[r], 0)}{gameState.longestRoad === i && <Icon name="road" label="Longest Road" />}{gameState.largestArmy === i && <Icon name="army" label="Largest Army" />}</i>
          </span>
        ))}
      </div>

      <div className="g-body">
        <Flights board={centre} news={news} open={openCards} />
        <main ref={centre} className={`g-center${rings ? ' g-telling' : ''}`}>
          {rings && (
            <div className="g-told" role="status">
              {rings.who !== undefined && <button className="g-btn" onClick={() => setWhy(rings.who)}><Icon name="back" size={15} /> <span className="g-desk-only">What cost the game?</span></button>}
              <span>{rings.text}</span>
              {rings.play && <button className="g-btn g-btn-primary" onClick={() => { const error = onWhatIf(replayAt, false, rings.play); if (error) setMessage(error) }}><Icon name="on" size={15} /> Play it out</button>}
            </div>
          )}
          {copied && <div className="g-toast g-toast-ok" role="status">{copied} <button className="g-btn" onClick={() => { setCopied(null); setNoting(true) }}><Icon name="note" size={16} /> Add a note</button></div>}
          {noting && (
            <form className="g-toast g-copy-link" onSubmit={e => { e.preventDefault(); copyLinkWith(e.target.elements.note.value) }}>
              <label>Your note<input type="text" name="note" maxLength={NOTE_MAX} autoFocus placeholder="Orange to move. What would you build?" /></label>
              <button className="g-btn g-btn-primary">Copy link</button>
              <button type="button" className="g-panel-close" onClick={() => setNoting(false)} aria-label="Close">×</button>
            </form>
          )}
          {greeting && !sandbox && (
            <div className="g-toast g-copy-link g-greeting" role="status">
              <span>{startNote ? <><Icon name="note" /> {startNote}</> : 'Someone shared this game with you. Try another move: it does not change theirs.'}</span>
              <button className="g-panel-close" onClick={() => setGreeting(null)} aria-label="Close">×</button>
            </div>
          )}
          {copyLink && (
            <div className="g-toast g-copy-link">
              <label>Copy this link<input type="text" readOnly value={copyLink} autoFocus onFocus={e => e.target.select()} /></label>
              <button className="g-btn" onClick={() => { setCopyLink(null); setNoting(true) }}><Icon name="note" size={16} /> Add a note</button>
              <button className="g-panel-close" onClick={() => setCopyLink(null)} aria-label="Close">×</button>
            </div>
          )}
          {(message || online?.notice) && <div className="g-toast">{message || online.notice}</div>}
          <BoardViewport contentWidth={BOARD_WIDTH} contentHeight={BOARD_HEIGHT}>
            <HexBoard
              board={gameState.board}
              hidden={gameState.hidden}
              dealt={justDealt ? game.options.twist : null}
              pipLabels={showPips && gameState.hidden?.kind !== 'pips' ? openIntersectionPips(gameState) : null}
              {...boardPieces(gameState)}
              live={!sandbox && !dragging}
              apart
              other={Boolean(cmp) && !replaying}
              roll={news?.roll?.total === 7 ? null : news?.roll}
              count={counting ? { steps: countPoints(gameState, gameState.winner), colour: winner.colour } : null}
              marks={sandbox ? [...warnings.flatMap(w => w.marks), ...doubt] : rings?.marks ?? possible}
              underlay={sandbox && tracing ? { ...picture, numbered: true } : null}
              hexOpacity={sandbox && tracing ? 0.3 : 1}
              robberHex={gameState.robberHex}
              highlightVertices={spots ? (spotKind && spotKind !== 'road' ? glow : []) : undefined}
              highlightEdges={spots ? (spotKind === 'road' ? glow : []) : undefined}
              onIntersectionClick={boardInteractive ? handleIntersectionClick : undefined}
              onEdgeClick={boardInteractive ? handleEdgeClick : undefined}
              targets={victims}
              onCorner={corner.tell}
              onHexClick={boardInteractive && (sandbox ? sandbox.tool === 'robber' : robber?.stage === 'move') ? handleHexClick : undefined}
            />
          </BoardViewport>
          {cmp && !replaying && !sandbox && !wonBar && <WhatIfSign sameDice={cmp.sameDice} onCompare={() => setComparing(true)} />}
          {gameState.dice && !sandbox && (
            <div className="g-dice-spot">
              {gameState.dice.total === null ? <span className="g-dice">Dice rolled</span>
                : gameState.dice.die1 ? <Dice dice={gameState.dice} fell={news?.roll?.key ?? null} near={replaying} />
                  : <span className="g-dice"><b className="g-dice-total">{gameState.dice.total}</b></span>}
            </div>
          )}
          {!sandbox && !wonBar && (
            <div className="g-board-top">
              {!online && <button className="g-btn" onClick={() => setShowing(true)} title="Big board with everyone's cards. Draw arrows on it and save a picture" aria-label="Big board, to draw on"><Icon name="expand" /><span className="g-desk-only"> Big board</span></button>}
            </div>
          )}
        </main>

        {menuOpen && <div className="g-menu-backdrop" onClick={() => setMenuOpen(false)} />}
        <aside ref={sidebar} className={`g-sidebar${menuOpen ? ' g-menu-open' : ''}`}>
          <div className="g-menu-head">
            <strong>Menu</strong>
            <button className="g-panel-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">×</button>
          </div>
          <div className="g-menu-actions">
            <button className="g-btn" onClick={onHome}>Home</button>
            {gameButtons}
            <ThemeSwitch label />
            <AudioControls />
          </div>
          <PlayerList
            players={table.players}
            open={openCards}
            over={winner !== null}
            currentPlayerIndex={gameState.currentPlayerIndex}
            largestArmy={gameState.largestArmy}
            longestRoad={gameState.longestRoad}
            hands={replaying && tab !== 'analysis'}
            gaps={cmp && !replaying ? cmp.rows.map(({ line, real }) => line.vp - real.vp) : null}
          />
          {online && <OnlinePanel online={online} players={gameState.players} />}
          {sandbox && (
            <SandboxPanel
              key={sandbox.player}
              tracing={picture && tracing}
              onTrace={() => setTracing(on => !on)}
              state={gameState}
              warnings={warnings}
              sandbox={sandbox}
              setSandbox={setSandbox}
              draft={sandbox.draft}
              setDraft={draft => setSandbox({ ...sandbox, draft })}
              onEdit={sandboxEdit}
              onDone={finishSandbox}
            />
          )}
          {gameState.diceMode === 'scripted' && !sandbox && !replaying && !guest && (
            <ScriptedDice
              key={formatDiceQueue(gameState.diceQueue)}
              queue={gameState.diceQueue}
              onSet={queue => act({ type: 'setDiceQueue', queue })}
            />
          )}
          <div className="g-tabs">
            <div className="g-tabbar">
              {inLine && <button className={`g-tab${openTab === 'line' ? ' g-tab-active' : ''}`} onClick={() => setTab('line')}>What if</button>}
              <button className={`g-tab${openTab === 'log' ? ' g-tab-active' : ''}`} onClick={() => setTab('log')}>
                Game Log
              </button>
              {!guest && (
                <button className={`g-tab${tab === 'analysis' ? ' g-tab-active' : ''}`} onClick={() => setTab('analysis')}>
                  Analysis
                </button>
              )}
            </div>
            {openTab === 'line' && <WhatIfPanel cmp={cmp} gone={!parentGame} onRetry={onRetry} onParent={onOpenParent} />}
            {openTab === 'log' && isSetup && !replaying && !sandbox && <Corner state={gameState} wire={corner} />}
            {openTab === 'log' && logPane}
            {tab === 'analysis' && history && (
              <>
                {!online && !sandbox && (
                  <div className={`g-side-section g-why-door${finished ? ' g-phone-only' : ''}`}>
                    <h2>What cost the game?</h2>
                    <div>
                      {game.state.players.map((p, i) => i !== game.state.winner && <button key={p.id} aria-label={p.name} title={p.name} style={{ '--who': paint(p.colour) }} onClick={() => setWhy(i)}><svg viewBox="-19 -20 38 32" aria-hidden="true"><Settlement x={0} y={0} colour={p.colour} /></svg><span>{p.name}</span></button>)}
                    </div>
                  </div>
                )}
                <Analysis state={gameState} history={history} showPips={showPips} onTogglePips={setShowPips} />
              </>
            )}
          </div>
        </aside>
      </div>

      {showing && !online && (
        <ShowBoard
          state={gameState}
          dealt={justDealt ? game.options.twist : null}
          replay={replaying ? { at: replayStop, total: stops.length - 1, last: moveText(replayStates, game.actions, replayAt - 1), onSeek: seek } : null}
          onClose={() => setShowing(false)}
        />
      )}
      {why !== null && allStates && !online && (
        <Verdict
          game={game} states={allStates} moments={moments} start={why} onClose={() => setWhy(null)}
          onOpen={(index, rings, who) => { setWhy(null); openReplay(index, { marks: [], text: `Turn ${allStates[index].turn}`, ...rings, who }) }}
        />
      )}
      {comparing && cmp && <CompareBoards key={cmp.rolled} cmp={cmp} shared={shared} note={shared ? startNote : null} onClose={() => { setComparing(false); setShared(false) }} />}

      <footer className={`g-tray${wonBar ? ' g-tray-won' : ''}`}>
        <button className="g-tray-toggle" onClick={() => setTrayOpen(o => !o)} aria-expanded={trayOpen} aria-label={trayOpen ? 'Hide cards' : undefined}>
          {trayOpen ? <Icon name="back" size={17} /> : 'Show cards'}
        </button>
        {wonBar && <Won state={gameState} onBoard={() => setBannerSeen(true)} onBoth={cmp && (() => { setBannerSeen(true); setComparing(true) })} onWhy={online ? null : () => { setBannerSeen(true); setWhy(closestLoser(gameState)) }} />}
        <div className="g-tray-float">
          {robber?.stage === 'discard' && interactive && owns(robber.pending[0]) && (
            <DiscardPanel
              key={robber.pending[0]}
              player={gameState.players[robber.pending[0]]}
              required={robber.required[robber.pending[0]]}
              onConfirm={counts => handleDiscard(robber.pending[0], counts)}
            />
          )}

          {roadBuilding && interactive && myTurn && (
            <div className="g-float-panel">
              <div className="g-panel-head">
                <strong style={{ color: paint(currentPlayer.colour) }}>
                  Place {roadBuilding.remaining} free road{roadBuilding.remaining > 1 ? 's' : ''}
                </strong>
                <span className="g-dim">Choose a glowing edge</span>
                <button className="g-btn" onClick={() => act({ type: 'skipRoadBuilding', player: me })}>Skip</button>
              </div>
            </div>
          )}

          {devPanel === 'yearOfPlenty' && showActions && (
            <div className="g-float-panel">
              <div className="g-panel-head">
                <strong>Year of Plenty</strong>
                <span className="g-dim">Pick any 2 cards from the bank</span>
                <button className="g-panel-close" onClick={() => setDevPanel(null)} aria-label="Cancel">×</button>
              </div>
              <CardPicker counts={yop} cap={2} onChange={setYop} />
              <div className="g-trade-actions">
                <button className="g-btn g-btn-primary" disabled={RESOURCES.reduce((n, r) => n + yop[r], 0) !== 2} onClick={handlePlayYearOfPlenty}>Take them</button>
              </div>
            </div>
          )}

          {devPanel === 'monopoly' && showActions && (
            <div className="g-float-panel">
              <div className="g-panel-head">
                <strong>Monopoly</strong>
                <span className="g-dim">Pick a resource: every player gives you all of theirs</span>
                <button className="g-panel-close" onClick={() => setDevPanel(null)} aria-label="Cancel">×</button>
              </div>
              <div className="g-rcards">
                {RESOURCES.map(r => <ResourceCard key={r} resource={r} onAdd={() => handlePlayMonopoly(r)} label={`Claim all ${r}`} />)}
              </div>
            </div>
          )}

          {offer && interactive && (
            <div className="g-float-panel">
              <div className="g-panel-head">
                <span>
                  <strong style={{ color: paint(gameState.players[offer.from].colour) }}>{gameState.players[offer.from].name}</strong>
                  {' offers '}
                  <strong style={{ color: paint(gameState.players[offer.to].colour) }}>{gameState.players[offer.to].name}</strong>
                </span>
              </div>
              <div className="g-offer">
                <span className="g-dim">gives</span><Bundle cards={offer.give} /><span className="g-dim">for</span><Bundle cards={offer.get} />
              </div>
              {owns(offer.to) && (
                <div className="g-offer"><span className="g-dim">{gameState.players[offer.to].name} holds</span><Bundle cards={gameState.players[offer.to].resources} /></div>
              )}
              <div className="g-trade-actions">
                {owns(offer.to) && (
                  <>
                    <button className="g-btn g-btn-primary" onClick={handleAcceptTrade}>
                      {gameState.players[offer.to].name}: Accept
                    </button>
                    <button className="g-btn" onClick={() => act({ type: 'declineTrade', player: offer.to })}>Decline</button>
                  </>
                )}
                {owns(offer.from) && <button className="g-btn" onClick={() => act({ type: 'declineTrade', player: offer.from })}>Withdraw</button>}
                {!owns(offer.to) && !owns(offer.from) && <span className="g-dim">Waiting for {gameState.players[offer.to].name}…</span>}
              </div>
            </div>
          )}

          {trading && (
            <TradePanel
              key={gameState.currentPlayerIndex}
              state={gameState}
              onBank={handleBankTrade}
              onOffer={handleOffer}
              onClose={() => setTradeOpen(false)}
            />
          )}
        </div>

        {/* Phones: replay controls sit under the board, not over it in the menu. */}
        {replaying && (
          <Timeline
            at={replayStop} total={stops.length - 1} starts={replayStarts} states={replayStates} stops={stops} actions={game.actions}
            moments={moments} players={gameState.players} last={moveText(replayStates, game.actions, replayAt - 1)} onSeek={seek} onDrag={setDragging} held={dragging}
            score={p => <Score player={p} open={openCards} over={winner !== null} />}
          >
            <div className="g-desk-only g-time-try">{replayPanel}</div>
          </Timeline>
        )}
        {replaying && <div className="g-phone-only g-replay-tray">{replayPanel}</div>}
        {sandbox && (
          <div className="g-phone-only g-replay-tray g-edit-tray">
            <EditTools players={gameState.players} sandbox={sandbox} setSandbox={setSandbox} tracing={picture && tracing} onTrace={() => setTracing(on => !on)} />
            <Warnings list={warnings} />
            <div className="g-row g-replay-end">
              <button className="g-btn" onClick={() => setMenuOpen(true)}>Cards and turn</button>
              {canUndo && <button className="g-btn" onClick={handleUndo}><Icon name="undo" /> Undo</button>}
              <button className="g-btn g-btn-primary" onClick={finishSandbox}>Done</button>
            </div>
          </div>
        )}

        {!replaying && !finished && <div className={`g-hand${isSetup && Object.values(inHand ?? {}).every(n => n === 0) ? ' g-hand-none' : ''}`}>
          {viewer && RESOURCES.map(r => <ResourceCard key={!rolling && gains[r] > 0 ? `${r} ${inHand[r]}` : r} resource={r} count={inHand[r]} gain={rolling ? 0 : gains[r]} hand={`${viewerIndex} ${r}`} />)}
        </div>}

        {!isSetup && !sandbox && !replaying && !finished && viewer && <DevHand player={viewer} canPlay={canPlayDev && myTurn} onPlay={handlePlayDev} />}

        {!replaying && <div className="g-actions">
          <div className="g-undo-dice">
            {canUndo && <button className="g-btn g-undo" onClick={handleUndo} title="Undo" aria-label="Undo"><Icon name="undo" /> <span>Undo</span></button>}
          </div>
          {tab === 'analysis' && !finished && !replaying && <button className="g-btn g-desk-only g-reading-back" onClick={() => setTab(null)}>Back to the turn</button>}
          {finished && !online && <button className="g-btn g-btn-primary g-after" onClick={() => setWhy(closestLoser(gameState))}>What cost the game?</button>}

          {stealing && (
            <div className="g-actionbar">
              <div className="g-prompt">Take a card from</div>
              <div className="g-tiles">
                {robber.candidates.map(i => (
                  <ActionTile key={i} label={gameState.players[i].name} onClick={() => handleSteal(i)}>
                    <SettlementIcon colour={gameState.players[i].colour} />
                  </ActionTile>
                ))}
              </div>
            </div>
          )}
          {(showActions || prompt || realTurn || noRealTurn || told) && (
            <div className="g-actionbar">
              {(prompt || realTurn || noRealTurn || told) && (
                <div className={`g-prompt${realTurn || noRealTurn || told ? ' g-prompt-more' : ''}`}>
                  {realTurn && (
                    <span className="g-real-turns">
                      <button className="g-btn g-btn-primary" onClick={() => playOn(playReal(game, cmp.turn.actions))} title="Play this turn the way it went in the real game"><Icon name="on" size={14} /> Same as the real turn</button>
                      <button className="g-btn" onClick={() => playOn(playRound(parentGame, parentAt, game, cmp.mover))} title={`Play every turn the way it went in the real game, up to ${gameState.players[cmp.mover].name}'s next one`}><Icon name="on" size={14} /><Icon name="on" size={14} /> Same until {gameState.players[cmp.mover].name}'s turn</button>
                    </span>
                  )}
                  {told ? <span className="g-no-real-turn">{told}</span> : noRealTurn && <span className="g-no-real-turn">{noRealTurn}. Then the real moves go on.</span>}
                  {asked && showActions ? <span className="g-asked">{aboutTile(asked)}</span> : realTurn && prompt?.endsWith(ANY_MOVE) ? null : <span>{prompt}</span>}
                </div>
              )}
              {showActions && <div className="g-tiles">
                <ActionTile label="Trade" active={tradeOpen} disabled={!canTradeOrBuild}
                  onClick={() => { setTradeOpen(o => !o); setBuildMode(null); setDevPanel(null) }}>
                  <TradeIcon />
                </ActionTile>
                <ActionTile label="Dev card" badge={gameState.devCardDeck.length} onAsk={ask('devCard')} disabled={!canAffordDev} onClick={handleBuyDev}>
                  <DevCardIcon />
                </ActionTile>
                <ActionTile label="Road" badge={piecesLeft.road} onAsk={ask('road')} active={mode === 'road'}
                  disabled={isSetup || !spots?.road.length} onClick={() => toggleBuild('road')}>
                  <RoadIcon colour={currentPlayer.colour} />
                </ActionTile>
                <ActionTile label="Settlement" badge={piecesLeft.settlement} onAsk={ask('settlement')} active={mode === 'settlement'}
                  disabled={isSetup || !spots?.settlement.length} onClick={() => toggleBuild('settlement')}>
                  <SettlementIcon colour={currentPlayer.colour} />
                </ActionTile>
                <ActionTile label="City" badge={piecesLeft.city} onAsk={ask('city')} active={mode === 'city'}
                  disabled={isSetup || !spots?.city.length} onClick={() => toggleBuild('city')}>
                  <CityIcon colour={currentPlayer.colour} />
                </ActionTile>
                {canRoll
                  ? <ActionTile label="Roll dice" primary onClick={handleRoll}><DiceIcon /></ActionTile>
                  : <ActionTile label="End turn" primary disabled={!canEndTurn} onClick={handleEndTurn}><EndTurnIcon /></ActionTile>}
              </div>}
            </div>
          )}
        </div>}
      </footer>
    </div>
  )
}
