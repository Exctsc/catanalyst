// Cards that cross the table: from the tiles a roll pays to the players' places, and from one
// player's hand to another's when one is stolen. They only show what has already happened: the
// hands count as soon as the dice lie still, and nothing waits for a card to land.
import { useLayoutEffect, useRef } from 'react'
import { ResourceIcon } from './BoardArt'
import { HEX_CENTERS, VERTICES } from '../game/gameRules'
import { LAND } from './land'

const GROUND = { brick: LAND.hills.base, wood: LAND.forest.base, ore: LAND.mountains.base, wheat: LAND.fields.base, sheep: LAND.pasture.base }
const seen = el => el.getClientRects().length > 0
const middle = el => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
// Where a player's cards lie: the open hand if it is theirs, else their line in the list.
function place(player, resource) {
  const spots = [...document.querySelectorAll(`[data-hand="${player} ${resource}"], [data-seat="${player}"]`)].filter(seen)
  return spots.find(el => el.dataset.hand) ?? spots[0] ?? null
}

// `board`: the element the board is in. `news`: { key, cards } for the move that just came in.
// `open`: may a stolen card be shown.
export default function Flights({ board, news, open }) {
  const box = useRef(null)
  const cards = news?.cards ?? []
  useLayoutEffect(() => {
    const svg = board.current?.querySelector('.g-island'), still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!cards.length || !svg) return
    const toScreen = ({ x, y }) => new DOMPoint(x, y).matrixTransform(svg.getScreenCTM())
    const big = window.innerWidth <= 720 ? 1.1 : 1.7 // a stolen card, held up to be seen
    const flights = [...box.current.children].map((el, i) => {
      const card = cards[i], to = place(card.to, card.resource), from = card.from === undefined ? null : place(card.from, card.resource)
      if (!to || (card.from !== undefined && !from)) return null
      const got = () => to.animate([{ transform: 'none' }, { transform: 'scale(1.09)', offset: 0.3 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' })
      if (still) return el.animate([{ opacity: 0 }, { opacity: 0 }], 1)
      const end = middle(to), start = from ? middle(from) : toScreen({ x: HEX_CENTERS[card.hex].cx, y: HEX_CENTERS[card.hex].cy }), over = from ? null : toScreen(VERTICES[card.vertex])
      const at = ({ x, y }, more) => `translate3d(${x}px, ${y}px, 0) ${more}`, high = { x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - 60 }
      const run = el.animate(from ? [
        { transform: at(start, 'scale(0.5)'), opacity: 0 },
        { transform: at(high, `scale(${big}) rotate(-6deg)`), opacity: 1, offset: 0.35, easing: 'ease-in-out' },
        { transform: at(high, `scale(${big}) rotate(4deg)`), opacity: 1, offset: 0.62, easing: 'cubic-bezier(0.6, 0, 0.8, 0.5)' },
        { transform: at(end, 'scale(0.45)'), opacity: 0.9 },
      ] : [
        { transform: at(start, 'scale(0.3)'), opacity: 0, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
        { transform: at({ x: over.x, y: over.y - 46 }, 'scale(1.18) rotate(-5deg)'), opacity: 1, offset: 0.3 },
        { transform: at({ x: over.x, y: over.y - 52 }, 'scale(1.12) rotate(3deg)'), opacity: 1, offset: 0.52, easing: 'cubic-bezier(0.55, 0, 0.8, 0.45)' },
        { transform: at(end, 'scale(0.45) rotate(0deg)'), opacity: 0.9 },
      ], { duration: 1100, delay: from ? 60 : 1000 + i * 75, fill: 'backwards' } /* the tiles rise first */)
      run.onfinish = got
      return run
    })
    return () => flights.forEach(run => run?.cancel())
  }, [news?.key]) // eslint-disable-line react-hooks/exhaustive-deps -- once for every move
  return (
    <div className="g-flights" ref={box} aria-hidden="true">
      {cards.map((card, i) => {
        const hidden = card.from !== undefined && !open
        return <span key={`${news.key} ${i}`} className={`g-flight${card.n > 1 ? ' g-flight-two' : ''}${hidden ? ' g-flight-back' : ''}`} style={hidden ? undefined : { background: GROUND[card.resource] }}>{!hidden && <ResourceIcon resource={card.resource} size={38} />}</span>
      })}
    </div>
  )
}
