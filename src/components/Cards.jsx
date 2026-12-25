// Resource cards drawn with the board's terrain art, and the click-to-pick
// rows built from them: the hand, trades, discards and dev card choices.
import { useState } from 'react'
import { ResourceIcon, Settlement } from './BoardArt.jsx'
import { portRate } from '../game/gameActions'
import { bankTradePlan } from '../game/engine'
import { DEV_META, DEV_ORDER } from './devMeta'
import Icon from './Icons.jsx'
import { LAND } from './land.js'

const RESOURCES = ['brick', 'wood', 'ore', 'wheat', 'sheep']
const EMPTY = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 }
// The board's hex colours, so a card looks like the land it comes from.
const CARD_BG = { brick: LAND.hills.base, wood: LAND.forest.base, ore: LAND.mountains.dark, wheat: LAND.fields.dark, sheep: LAND.pasture.base }
const total = b => RESOURCES.reduce((n, r) => n + (b[r] || 0), 0)

// One card. `picked`: chosen so far, as "−2" or "+1", over the picture. `gain`: how many just came in. With onAdd it is a button (click adds one); onRemove adds a − chip.
export function ResourceCard({ resource, count = null, picked = null, badge = null, gain = 0, onAdd, onRemove, disabled = false, label, hand }) {
  const body = (
    <>
      <span className="g-rcard-art" style={{ background: CARD_BG[resource] }}><ResourceIcon resource={resource} size={34} />{picked && <b key={picked} className="g-rcard-picked">{picked}</b>}</span>
      {count !== null && <span className="g-rcard-count" data-none={count === 0 || undefined}>{count}</span>}
      <span className="g-rcard-name">{resource}</span>
      {badge && <span className="g-rcard-badge">{badge}</span>}
      {gain > 0 && <span className="g-rcard-gain">+{gain}</span>}
    </>
  )
  return (
    <span className="g-rcard-wrap" data-hand={hand}>
      {onAdd
        ? <button className="g-rcard g-rcard-btn" onClick={onAdd} disabled={disabled} aria-label={label ?? `Add ${resource}`}>{body}</button>
        : <span className="g-rcard" title={resource}>{body}</span>}
      {onRemove && (
        <button className="g-rcard-minus" onClick={onRemove} aria-label={`Remove ${resource}`}>−</button>
      )}
    </span>
  )
}

// A card as nothing but its small picture.
export function CardFace({ card }) {
  const dev = DEV_META[card]
  return <i className="g-mini-art" style={{ background: CARD_BG[card] }} title={dev?.label ?? card}>{dev ? <Icon name={dev.icon} size={17} /> : <ResourceIcon resource={card} size={25} />}</i>
}

// A card as a small picture with a number under it.
export function MiniCard({ card, count }) {
  return (
    <span className={`g-mini${count === 0 ? ' g-mini-none' : ''}`} title={DEV_META[card]?.label ?? card}>
      <CardFace card={card} />
      <b>{count}</b>
    </span>
  )
}

// Everything a player holds, as small cards: { hand, dev } from a comparison row.
export function MiniHand({ row }) {
  return (
    <div className="g-minis">
      {RESOURCES.map(r => <MiniCard key={r} card={r} count={row.hand[r]} />)}
      {DEV_ORDER.filter(t => row.dev[t]).map(t => <MiniCard key={t} card={t} count={row.dev[t]} />)}
    </div>
  )
}

// The five resources; clicking a card adds one, its − takes one back.
// `max` caps each resource; `cap` caps the total. `from`: the hand they come out of, shown as what is left.
export function CardPicker({ counts, onChange, max, cap = Infinity, badges, from }) {
  const full = total(counts) >= cap
  return (
    <div className="g-rcards">
      {RESOURCES.map(r => (
        <ResourceCard
          key={r}
          resource={r}
          count={from ? from[r] - counts[r] : null}
          picked={counts[r] ? `${from ? '−' : '+'}${counts[r]}` : null}
          badge={badges?.[r]}
          disabled={full || (max && counts[r] >= max[r])}
          onAdd={() => onChange({ ...counts, [r]: counts[r] + 1 })}
          onRemove={counts[r] ? () => onChange({ ...counts, [r]: counts[r] - 1 }) : undefined}
        />
      ))}
    </div>
  )
}

// A bundle of cards as small pictures with counts, e.g. in an offer or a cost.
export function Bundle({ cards }) {
  const kinds = RESOURCES.filter(r => cards[r] > 0)
  if (!kinds.length) return <span className="g-dim">nothing</span>
  return (
    <span className="g-bundle">
      {kinds.map(r => (
        <span key={r} className="g-bundle-item" title={`${cards[r]} ${r}`}>
          <span className="g-bundle-art" style={{ background: CARD_BG[r] }}><ResourceIcon resource={r} size={20} /></span>
          {cards[r] > 1 && <span className="g-bundle-n">×{cards[r]}</span>}
        </span>
      ))}
    </span>
  )
}

// A cost card by card: a tick on those in the hand, the missing ones faint.
export function CostCards({ cost, hand }) {
  return (
    <span className="g-bundle g-cost">
      {RESOURCES.flatMap(r => Array.from({ length: cost[r] || 0 }, (_, i) => (
        <span key={`${r}${i}`} className={hand[r] > i ? 'g-cost-have' : 'g-cost-miss'} title={hand[r] > i ? `${r}: you have it` : `${r}: missing`}>
          <span className="g-bundle-art" style={{ background: CARD_BG[r] }}><ResourceIcon resource={r} size={20} /></span>
        </span>
      )))}
    </span>
  )
}

// Pick what to give and what to get, then trade with the bank (at your port
// rates, shown on each card) or offer it to another player.
export function TradePanel({ state, onBank, onOffer, onClose }) {
  const me = state.currentPlayerIndex
  const hand = state.players[me].resources
  const [give, setGive] = useState(EMPTY)
  const [get, setGet] = useState(EMPTY)
  const plan = bankTradePlan(state, give, get)
  const rates = Object.fromEntries(RESOURCES.map(r => [r, `${portRate(state, me, r)}:1`]))
  const picked = total(give) > 0 || total(get) > 0
  const clear = () => { setGive(EMPTY); setGet(EMPTY) }
  const opponents = state.players.map((p, i) => ({ ...p, i })).filter(p => p.i !== me)
  return (
    <div className="g-float-panel">
      <div className="g-panel-head">
        <strong>Trade</strong>
        {picked && <button className="g-btn g-trade-clear" onClick={clear}>Clear</button>}
        <button className="g-panel-close" onClick={onClose} aria-label="Close trade">×</button>
      </div>
      <div className="g-trade-row"><span className="g-trade-label">Give</span><CardPicker counts={give} max={hand} from={hand} badges={rates} onChange={setGive} /></div>
      <div className="g-trade-row"><span className="g-trade-label">Get</span><CardPicker counts={get} onChange={setGet} /></div>
      <div className="g-trade-actions">
        <button
          className="g-btn g-btn-primary g-trade-bank"
          disabled={typeof plan === 'string'}
          onClick={() => { if (onBank(plan)) clear() }}
        >
          {picked && typeof plan === 'string' ? `The bank: ${plan}` : 'With the bank'}
        </button>
        {opponents.map(p => (
          <button key={p.i} className="g-btn" disabled={!total(give) || !total(get)} onClick={() => onOffer(p.i, give, get)}>
            <svg viewBox="-15 -13 32 27" width={28} height={24} aria-hidden="true"><Settlement x={0} y={0} colour={p.colour} /></svg> <span>{p.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
