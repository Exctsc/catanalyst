import { useState } from 'react'
import DiceSetup from './DiceSetup'
import TwistPicker from './TwistPicker'
import FilePicker from './FilePicker'
import HexBoard from './HexBoard'
import { DEFAULT_BOARD } from '../game/gameRules'
import { diceOptions } from '../game/dice'
import { cleanRoomCode } from '../net/peer'

// A mid-game position for the picture at the top.
const [RED, BLUE, GREEN, ORANGE] = ['#E74C3C', '#3498DB', '#2ECC71', '#F39C12']
const at = (colour, id, places) => places.map(place => ({ [id]: place, colour }))
const SAMPLE_PIECES = {
  placements: [
    ...at(RED, 'intersectionIndex', [34, 37]), ...at(BLUE, 'intersectionIndex', [14, 16, 27]),
    ...at(GREEN, 'intersectionIndex', [7, 41]), ...at(ORANGE, 'intersectionIndex', [29, 38]),
  ],
  cities: [...at(RED, 'intersectionIndex', [23, 36]), ...at(BLUE, 'intersectionIndex', [25]), ...at(GREEN, 'intersectionIndex', [11]), ...at(ORANGE, 'intersectionIndex', [21])],
  roads: [
    ...at(RED, 'edgeIndex', [44, 42, 45, 48]), ...at(BLUE, 'edgeIndex', [35, 16, 34, 33]),
    ...at(GREEN, 'edgeIndex', [12, 6, 53, 65]), ...at(ORANGE, 'edgeIndex', [52, 36, 24, 28]),
  ],
}

const SHOWN = 3 // saved games listed before "Show all"
const NAME_KEY = 'catanalyst.name'
const savedName = () => { try { return window.localStorage.getItem(NAME_KEY) ?? '' } catch { return '' } }

// Landing screen: start a game, bring in a board, resume or open a game.
export default function Home({ error, games = [], joinCode = '', onJoin, onResume, onDelete, onRename, onImport, onNewGame, onEditor, onScreenshot }) {
  const [name, setName] = useState(savedName)
  const [code, setCode] = useState(joinCode)
  const join = () => {
    try { window.localStorage.setItem(NAME_KEY, name.trim()) } catch { /* storage unavailable */ }
    onJoin(code, name.trim() || 'Guest')
  }
  const [balanced, setBalanced] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const [deleting, setDeleting] = useState(null) // id of the game whose Delete was pressed once
  const [naming, setNaming] = useState(null) // { id, name } while a game's name is being typed
  const finishNaming = () => { onRename(naming.id, naming.name); setNaming(null) }
  const [twist, setTwist] = useState(null)
  const [dice, setDice] = useState({ diceMode: 'balanced', script: '' })
  const options = diceOptions(dice)
  return (
    <div className="g-app">
      <div className="g-home">
        <div className="g-home-card">
          <header className="g-home-top">
            <div>
              <h1>⬡ Catanalyst</h1>
              <p>
                The study board for serious Catan players. Rebuild any position, change one move, and
                play it again on the same dice.
              </p>
            </div>
            <div className="g-home-board" aria-hidden="true">
              <HexBoard board={DEFAULT_BOARD} robberHex={DEFAULT_BOARD.tiles.indexOf('desert')} {...SAMPLE_PIECES} />
            </div>
          </header>
          {error && <ul className="g-errors"><li>{error}</li></ul>}

          {games.length > 0 && (
            <section className="g-side-section">
              <strong>Your games</strong>
              {(showAll ? games : games.slice(0, SHOWN)).map(({ id, name, game }) => (
                <div key={id} className="g-row g-game-row">
                  <span className="g-game-name">
                    {naming?.id === id
                      ? <input type="text" className="g-rename" value={naming.name} maxLength={120} autoFocus aria-label="Name of this game" onFocus={e => e.target.select()} onChange={e => setNaming({ id, name: e.target.value })} onBlur={finishNaming} onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setNaming(null) }} />
                      : <>{name} <button className="g-link" title="Rename" aria-label={`Rename ${name}`} onClick={() => setNaming({ id, name })}>✏️</button></>}
                    <span className="g-dim"> · {game.state.winner !== null ? `${game.state.players[game.state.winner].name} won` : game.state.phase === 'setup' ? 'setup' : `turn ${game.state.turn}`}</span>
                    {deleting === id && games.some(g => g.parent?.id === id) && <span className="g-warning">⚠️ Its what ifs will have nothing left to compare with</span>}
                  </span>
                  <span className="g-row g-game-buttons">
                    <button className="g-btn g-btn-primary" onClick={() => onResume(id)}>Resume</button>
                    {deleting === id
                      ? <button className="g-btn g-btn-danger" onClick={() => { setDeleting(null); onDelete(id) }} onBlur={() => setDeleting(null)} autoFocus>Delete it?</button>
                      : <button className="g-btn" onClick={() => setDeleting(id)} aria-label={`Delete ${name}`}>Delete</button>}
                  </span>
                </div>
              ))}
              {!showAll && games.length > SHOWN && <button className="g-link" onClick={() => setShowAll(true)}>Show all {games.length}</button>}
            </section>
          )}

          <section className="g-side-section">
            <strong>New game</strong>
            <TwistPicker value={twist} onChange={setTwist} />
            <label className="g-field">Board
              <select value={balanced ? 'balanced' : 'random'} onChange={e => setBalanced(e.target.value === 'balanced')}>
                <option value="balanced">Balanced (no touching 6/8 or equal numbers)</option>
                <option value="random">Random</option>
              </select>
            </label>
            <DiceSetup value={dice} onChange={setDice} />
            <button className="g-btn g-btn-primary" disabled={typeof options === 'string'} onClick={() => onNewGame({ balanced, twist, ...options })}>
              Start new game
            </button>
          </section>

          <section className="g-side-section">
            <strong>Play online with friends</strong>
            <span className="g-dim">
              To host, start or open a game, set up the position you want, then press Play online in the
              game and send your friends the link. To join, enter the host's room code.
            </span>
            <form className="g-row" onSubmit={e => { e.preventDefault(); if (code.length === 6) join() }}>
              <label className="g-field">Your name
                <input type="text" value={name} maxLength={24} onChange={e => setName(e.target.value)} placeholder="Guest" />
              </label>
              <label className="g-field">Room code
                <input type="text" value={code} onChange={e => setCode(cleanRoomCode(e.target.value))} placeholder="ABC123" autoFocus={!!joinCode} />
              </label>
              <button className="g-btn g-btn-primary" type="submit" disabled={code.length !== 6}>Join game</button>
            </form>
          </section>

          <section className="g-side-section">
            <strong>Board from a screenshot</strong>
            <span className="g-dim">
              Playing online? Load a screenshot of the board and click two hexes to line it up: the
              terrain, numbers and ports fill in, ready to study or play here.
            </span>
            <FilePicker label="Choose screenshot" accept="image/*" onFile={onScreenshot} />
          </section>

          <section className="g-side-section">
            <strong>Board editor</strong>
            <span className="g-dim">Set every hex, number token and port, then start a game on it.</span>
            <button className="g-btn" onClick={onEditor}>Open board editor</button>
          </section>

          <section className="g-side-section">
            <strong>Open a Catanalyst game file</strong>
            <span className="g-dim">Games autosave in this browser. To move one to another browser or send it to someone, use Export in the game, then open the .json file here.</span>
            <FilePicker label="Open game file" accept=".json,application/json" onFile={async file => onImport(await file.text())} />
          </section>

          <p className="g-home-footer">
            Catanalyst is open source: <a href="https://github.com/Exctsc/catanalyst" target="_blank" rel="noreferrer">view the code on GitHub</a>.
          </p>
        </div>
      </div>
    </div>
  )
}
