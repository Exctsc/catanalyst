import { useEffect } from 'react'
import { boardPieces } from '../game/gameState'
import { vpCardCount } from '../game/gameActions'
import { DEV_META, DEV_ORDER } from './devMeta'
import { ResourceCard } from './Cards'
import { DicePair } from './WhatIf'
import HexBoard from './HexBoard'

const RESOURCES = ['brick', 'wood', 'ore', 'wheat', 'sheep']

// The whole screen for one position: a big board and every player's cards face
// up, for coaching, filming and screen sharing. In a replay, `replay` adds the
// step buttons: { at, total, last, onSeek }.
export default function ShowBoard({ state, dealt, replay = null, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="g-both g-show" role="dialog" aria-label="Big board">
      <div className="g-show-main">
        <div className="g-both-board"><HexBoard board={state.board} hidden={state.hidden} dealt={dealt} robberHex={state.robberHex} {...boardPieces(state)} /></div>
        <div className="g-show-players">
          {state.players.map((p, i) => (
            <section key={p.id} className={i === state.currentPlayerIndex ? 'g-show-now' : undefined} style={{ borderColor: p.colour }}>
              <h2>
                <span className="g-pname">{p.name}</span>
                {state.longestRoad === i && <span title="Longest Road">🛣️</span>}
                {state.largestArmy === i && <span title="Largest Army">⚔️</span>}
                <b>{p.victoryPoints + vpCardCount(p)}<small> VP</small></b>
              </h2>
              <div className="g-rcards">
                {RESOURCES.map(r => <ResourceCard key={r} resource={r} count={p.resources[r]} />)}
              </div>
              {p.devCards.length > 0 && (
                <div className="g-show-dev">
                  {DEV_ORDER.map(t => [t, p.devCards.filter(c => c.type === t).length]).filter(([, n]) => n > 0).map(([t, n]) => (
                    <span key={t}>{DEV_META[t].icon} {DEV_META[t].label}{n > 1 && ` ×${n}`}</span>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
      <footer className="g-both-foot">
        {state.dice?.die1 && <DicePair dice={state.dice} size={40} />}
        {replay && (
          <>
            <button className="g-btn" disabled={replay.at === 0} onClick={() => replay.onSeek(replay.at - 1)} aria-label="Step back">◀</button>
            <button className="g-btn" disabled={replay.at === replay.total} onClick={() => replay.onSeek(replay.at + 1)} aria-label="Step forward">▶</button>
          </>
        )}
        <span className="g-show-text">{replay ? replay.last ?? 'The start of the game' : `${state.players[state.currentPlayerIndex].name} to play`}</span>
        <button className="g-btn g-btn-primary" onClick={onClose}>Close</button>
      </footer>
    </div>
  )
}
