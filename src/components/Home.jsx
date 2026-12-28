import { useState } from 'react'
import DiceSetup from './DiceSetup'
import TwistPicker from './TwistPicker'
import FormatPicker from './FormatPicker'
import FilePicker from './FilePicker'
import HexBoard, { Hex, Token } from './HexBoard'
import Hero from './Hero'
import Pills from './Pills'
import Icon from './Icons'
import ThemeSwitch from './ThemeSwitch'
import { Tile } from './BoardArt'
import { boardPieces } from '../game/gameState'
import { diceOptions } from '../game/dice'
import { cleanRoomCode } from '../net/peer'

// Balanced keeps the red numbers apart; random lets them fall where they like. Three tiles in a row, their numbers large.
const Numbers = ({ of }) => (
  <svg viewBox="-66 -29 132 58" aria-hidden="true">
    {of.map(([terrain, number], i) => <g key={i} transform={`translate(${(i - 1) * 43.3},0) scale(0.5)`}><Tile ground terrain={terrain} /><g transform="scale(1.75)"><Token cx={0} cy={0} number={number} /></g></g>)}
  </svg>
)
const BOARDS = [
  [true, 'Balanced', 'no touching 6/8 or equal numbers', <Numbers key="b" of={[['fields', 6], ['pasture', 3], ['mountains', 8]]} />],
  [false, 'Random', null, <Numbers key="r" of={[['fields', 8], ['pasture', 6], ['mountains', 6]]} />],
]
// The three ways to bring a board: a photo of one, one being drawn, one out of a file.
const Three = ({ last = true }) => [[-23, -14, 'mountains', 5], [23, -14, 'pasture', 10], ...(last ? [[0, 26, 'hills', 8]] : [])].map(([x, y, terrain, number]) => <Hex key={terrain} x={x} y={y} size={26} terrain={terrain} number={number} />)
const PENCIL = <g transform="translate(21,31) rotate(38)"><path d="M-7,-46H7V-6L0,10L-7,-6Z" fill="#f0b649" stroke="#333d52" strokeWidth={3} strokeLinejoin="round" /><path d="M-7,-46H7V-36H-7Z" fill="#d9705c" /><path d="M-3.4,2L0,10L3.4,2Z" fill="#333d52" /></g>
const BRING = {
  photo: <g transform="rotate(-5)"><rect x={-58} y={-46} width={116} height={106} rx={9} fill="#4a3c24" opacity={0.12} transform="translate(1.5,3)" /><rect x={-58} y={-46} width={116} height={106} rx={9} fill="#fff" /><rect x={-51} y={-39} width={102} height={86} rx={5} fill="#d3dcea" /><g transform="translate(0,-2) scale(0.83)"><Three /></g></g>,
  editor: <><Three last={false} /><path d="M0,0L22.5,13V39L0,52L-22.5,39V13Z" fill="none" stroke="var(--g-line)" strokeWidth={3} strokeDasharray="7 5" strokeLinejoin="round" />{PENCIL}</>,
  file: <><path d="M-54,-30q0,-7 7,-7h27l10,11h57q7,0 7,7v72q0,7 -7,7h-94q-7,0 -7,-7z" fill="#c98a2b" /><g transform="translate(0,-16) scale(0.86)"><Three /></g><path d="M-60,17q-1,-8 7,-8h106q8,0 7,8l-6,36q-1,7 -8,7h-92q-7,0 -8,-7z" fill="#f0b649" /></>,
}
const Bring = ({ kind }) => <svg viewBox="-66 -54 132 118" aria-hidden="true">{BRING[kind]}</svg>
const where = ({ state }) => (state.winner !== null ? `${state.players[state.winner].name} won` : state.phase === 'setup' ? 'Setup' : `Turn ${state.turn}`)
const SHOWN = 3 // saved games listed before "Show all"
const NAME_KEY = 'catanalyst.name'
const savedName = () => { try { return window.localStorage.getItem(NAME_KEY) ?? '' } catch { return '' } }

// Landing screen: start a game, bring in a board, resume or open a game.
export default function Home({ error, games = [], joinCode = '', onJoin, onResume, onDelete, onRename, onImport, onNewGame, onEditor, onScreenshot, onExample }) {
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
  const [format, setFormat] = useState('four')
  const [twist, setTwist] = useState(null)
  const [dice, setDice] = useState({ diceMode: 'balanced', script: '' })
  const options = diceOptions(dice)
  const start = () => onNewGame({ balanced, twist, format, ...options })
  return (
    <div className="g-app">
      <div className="g-home">
        <Hero>
          <h1>Catanalyst</h1>
          <p>Change one Catan move. Keep the same dice.</p>
          <span className="g-row">
            <ThemeSwitch />
            {games.length === 0 && <button className="g-btn g-btn-primary" onClick={onExample}>Try this turn</button>}
            {games.length > 0 && <button className="g-btn g-btn-primary" onClick={() => onResume(games[0].id)}>Go on playing</button>}
            <button className="g-btn" onClick={() => document.getElementById('new-game').scrollIntoView({ block: 'start' })}>New game</button>
            {games.length > 0 && <button className="g-btn" onClick={onExample}>Try this turn</button>}
          </span>
        </Hero>
        <div className="g-home-card">
          {error && <ul className="g-errors"><li>{error}</li></ul>}

          {games.length > 0 && (
            <section className="g-home-part">
              <h2>Your games</h2>
              <div className="g-saved">
                {(showAll ? games : games.slice(0, SHOWN)).map(({ id, name, game }) => (
                  <div key={id} className="g-saved-game">
                    <button className="g-saved-open" onClick={() => onResume(id)} aria-label={`Resume ${name}`}>
                      <HexBoard board={game.state.board} hidden={game.state.hidden} robberHex={game.state.robberHex} {...boardPieces(game.state)} />
                      <span>{where(game)}</span>
                    </button>
                    <span className="g-saved-name">
                      {naming?.id === id
                        ? <input type="text" className="g-rename" value={naming.name} maxLength={120} autoFocus aria-label="Name of this game" onFocus={e => e.target.select()} onChange={e => setNaming({ id, name: e.target.value })} onBlur={finishNaming} onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setNaming(null) }} />
                        : <b>{name}</b>}
                      <button className="g-round" title="Rename" aria-label={`Rename ${name}`} onClick={() => setNaming({ id, name })}><Icon name="pencil" /></button>
                      {deleting === id
                        ? <button className="g-btn g-btn-danger" onClick={() => { setDeleting(null); onDelete(id) }} onBlur={() => setDeleting(null)} autoFocus>Delete?</button>
                        : <button className="g-round" title="Delete" onClick={() => setDeleting(id)} aria-label={`Delete ${name}`}><Icon name="close" /></button>}
                    </span>
                    {deleting === id && games.some(g => g.parent?.id === id) && <span className="g-warning">Its what ifs will have nothing left to compare with</span>}
                  </div>
                ))}
              </div>
              {!showAll && games.length > SHOWN && <button className="g-btn" onClick={() => setShowAll(true)}>Show all {games.length}</button>}
            </section>
          )}

          <section className="g-home-part" id="new-game">
            <h2>New game</h2>
            <FormatPicker value={format} onChange={setFormat} />
            <TwistPicker value={twist} onChange={setTwist} />
            <div className="g-home-set">
              <Pills label="Board" choices={BOARDS} value={balanced} onChange={setBalanced} />
              <div><DiceSetup value={dice} onChange={setDice} /></div>
              <button className="g-btn g-btn-primary" disabled={typeof options === 'string'} onClick={start}>Start</button>
            </div>
          </section>

          <div className="g-home-more">
            <section className="g-home-part">
              <h2><Icon name="cards" /> Join friends</h2>
              <form className="g-join" onSubmit={e => { e.preventDefault(); if (code.length === 6) join() }}>
                <label>Your name<input type="text" value={name} maxLength={24} onChange={e => setName(e.target.value)} placeholder="Guest" /></label>
                <label>Room code<input type="text" value={code} onChange={e => setCode(cleanRoomCode(e.target.value))} placeholder="ABC123" autoFocus={!!joinCode} /></label>
                <button className="g-btn g-btn-primary" type="submit" disabled={code.length !== 6}>Join</button>
              </form>
            </section>
            <section className="g-home-part">
              <h2>Bring a board</h2>
              <div className="g-home-tools">
                <FilePicker label={<><Bring kind="photo" /> From a screenshot</>} accept="image/*" onFile={onScreenshot} />
                <button className="g-btn" onClick={onEditor}><Bring kind="editor" /> Board editor</button>
                <FilePicker label={<><Bring kind="file" /> Open a game file</>} accept=".json,application/json" onFile={async file => onImport(await file.text())} />
              </div>
            </section>
          </div>

          <p className="g-home-footer">
            Games are kept in this browser. Catanalyst is open source: <a href="https://github.com/Exctsc/catanalyst" target="_blank" rel="noreferrer">the code</a>.
          </p>
        </div>
      </div>
    </div>
  )
}
