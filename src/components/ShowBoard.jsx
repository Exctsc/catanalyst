import { useEffect, useRef, useState } from 'react'
import { boardPieces } from '../game/gameState'
import { vpCardCount } from '../game/gameActions'
import { DEV_META, DEV_ORDER } from './devMeta'
import { ResourceCard } from './Cards'
import { DicePair } from './WhatIf'
import HexBoard from './HexBoard'
import Icon from './Icons'
import Drawing from './Drawing'
import { savePicture } from '../savePicture'
import { paint } from './pictures'

const RESOURCES = ['brick', 'wood', 'ore', 'wheat', 'sheep']

// The whole screen for one position: a big board and every player's cards face
// up, for coaching, filming and screen sharing. Arrows and rings can be drawn on it, and
// go when the position changes. In a replay, `replay` adds the
// step buttons: { at, total, last, onSeek }.
export default function ShowBoard({ state, dealt, replay = null, onClose }) {
  const [drawn, setDrawn] = useState({ on: state, marks: [] })
  const marks = drawn.on === state ? drawn.marks : []
  const [failed, setFailed] = useState(false)
  const board = useRef(null)
  const save = () => savePicture(board.current.querySelector('svg'), `board-turn-${state.turn}`).then(() => setFailed(false), () => setFailed(true))
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="g-both g-show" role="dialog" aria-label="Big board">
      <div className="g-show-main">
        <div className="g-both-board" ref={board}>
          <HexBoard board={state.board} hidden={state.hidden} dealt={dealt} robberHex={state.robberHex} {...boardPieces(state)}>
            <Drawing drawing={marks} onDraw={next => setDrawn({ on: state, marks: next })} />
          </HexBoard>
        </div>
        <div className="g-show-players">
          {state.players.map((p, i) => (
            <section key={p.id} className={i === state.currentPlayerIndex ? 'g-show-now' : undefined} style={{ borderColor: paint(p.colour), '--who': paint(p.colour) }}>
              <h2>
                <span className="g-pname">{p.name}</span>
                {state.longestRoad === i && <Icon name="road" label="Longest Road" />}
                {state.largestArmy === i && <Icon name="army" label="Largest Army" />}
                <b>{p.victoryPoints + vpCardCount(p)}<small> points</small></b>
              </h2>
              <div className="g-rcards">
                {RESOURCES.map(r => <ResourceCard key={r} resource={r} count={p.resources[r]} />)}
              </div>
              {p.devCards.length > 0 && (
                <div className="g-show-dev">
                  {DEV_ORDER.map(t => [t, p.devCards.filter(c => c.type === t).length]).filter(([, n]) => n > 0).map(([t, n]) => (
                    <span key={t}><Icon name={DEV_META[t].icon} /> {DEV_META[t].label}{n > 1 && ` ×${n}`}</span>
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
            <button className="g-btn" disabled={replay.at === 0} onClick={() => replay.onSeek(replay.at - 1)} aria-label="Step back"><Icon name="back" /></button>
            <button className="g-btn" disabled={replay.at === replay.total} onClick={() => replay.onSeek(replay.at + 1)} aria-label="Step forward"><Icon name="on" /></button>
          </>
        )}
        <span className="g-show-text">{replay ? replay.last ?? 'The start of the game' : state.winner !== null ? `${state.players[state.winner].name} won` : `${state.players[state.currentPlayerIndex].name} to play`}</span>
        {failed && <span className="g-warning">Could not save the picture</span>}
        {marks.length > 0
          ? <button className="g-btn" onClick={() => setDrawn({ on: state, marks: [] })}>Clear arrows</button>
          : <span className="g-show-hint"><Icon name="pencil" /> Drag on the board to draw an arrow</span>}
        <button className="g-btn" onClick={save}>Save picture</button>
        <button className="g-btn g-btn-primary" onClick={onClose}>Close</button>
      </footer>
    </div>
  )
}
