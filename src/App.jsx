import { useState, useEffect, useEffectEvent, useRef } from 'react'
import { flushSync } from 'react-dom'
import { newGame, applyAction } from './game/engine'
import { FORMATS } from './game/format'
import { pieceEdits } from './game/pieceImage'
import { whatIf, freshBranch } from './game/whatif'
import { createRng, randomSeed } from './game/rng'
import { generateBoard } from './game/boardGen'
import { decodeBoard } from './game/boardCode'
import { exportGame, importGame, openLibrary, saveLibrary, takeStored, freeName, renamed, STORAGE_KEY } from './game/saveFile'
import { encodeShare, decodeShare, shareLink, readShareHash } from './game/shareLink'
import { EXAMPLE } from './game/example'
import { createRoom, hostAct, hostReceive, hostLeave, hostReclaim, guestReceive, emptyView } from './game/online'
import { hostRoom, joinRoom, cleanRoomCode } from './net/peer'
import Home from './components/Home'
import BoardEditor from './components/BoardEditor'
import GameScreen from './components/GameScreen'
import './game.css'

const randomBoard = balanced => generateBoard(createRng(randomSeed()), { balanced })[0]

// A ?board=<code> link opens that board in the editor.
function boardFromUrl() {
  const code = new URLSearchParams(window.location.search).get('board')
  if (code === null) return { board: null, error: null }
  const board = decodeBoard(code)
  return board ? { board, error: null } : { board: null, error: 'That board link is not valid.' }
}

// Autosave: every game in the session lives in localStorage. Storage can be
// unavailable (private mode, quota, disabled), which only costs persistence.
// ponytail: the whole library is rewritten on each change; fine for dozens of
// games, switch to per-game keys if it ever gets slow.
function loadLibrary() {
  try {
    return openLibrary(window.localStorage)
  } catch {
    return { games: [], currentId: null }
  }
}

// The game this tab had open, if the page was only reloaded: { id, at? }. The mark
// in the history tells a reload from a new visit.
const OPEN_KEY = 'catanalyst.open'
function gameBeforeReload(games) {
  if (!window.history.state?.inside || readShareHash(window.location.hash) !== null) return null
  try {
    const open = JSON.parse(window.sessionStorage.getItem(OPEN_KEY))
    return games.some(g => g.id === open?.id) ? open : null
  } catch {
    return null
  }
}

function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

// A ?join=<code> link fills in the room code on Home.
const joinFromUrl = () => cleanRoomCode(new URLSearchParams(window.location.search).get('join'))

const stamp = () => new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

export default function App() {
  const [linked] = useState(boardFromUrl)
  // Every game this session, newest first: { id, name, game, parent? }. A branch is a
  // new entry whose parent is { id, at }: the game it was cut from and after how many actions.
  const [library] = useState(loadLibrary)
  const [games, setGames] = useState(library.games)
  const [reopen] = useState(() => gameBeforeReload(library.games))
  const [screen, setScreen] = useState(reopen ? 'game' : linked.board ? 'editor' : 'home') // 'home' | 'editor' | 'game'
  const [currentId, setCurrentId] = useState(reopen?.id ?? library.currentId)
  const [importError, setImportError] = useState(null)
  const [screenshot, setScreenshot] = useState(null) // image file handed from Home to the editor
  const [joinCode] = useState(joinFromUrl)
  // Online play. Host: the room lives in a ref (network callbacks need the
  // latest copy at once) and is mirrored into state for rendering.
  const [hosting, setHosting] = useState(null) // { gameId, code, error, seats, names }
  const hostRef = useRef(null) // { link, room, gameId }
  const [guest, setGuest] = useState(null) // { code, name, status, error, view, myId }
  const guestRef = useRef(null) // { link, view }
  useEffect(() => () => { hostRef.current?.link.close(); guestRef.current?.link.close() }, [])

  // Other tabs save to the same place, so only what changed here is written, and
  // what they write is taken in. `synced`: the games as last read or written, by id.
  const synced = useRef(null)
  useEffect(() => {
    synced.current ??= new Map(library.games.map(g => [g.id, g.game]))
    try {
      saveLibrary(window.localStorage, games, currentId, synced.current)
      for (const g of games) synced.current.set(g.id, g.game)
    } catch {
      // storage unavailable: keep playing without persistence
    }
  }, [library, games, currentId])
  const takeFromOtherTab = useEffectEvent(e => {
    if (e.key !== STORAGE_KEY) return
    const next = takeStored(window.localStorage.getItem(STORAGE_KEY), games, synced.current, hosting?.gameId)
    // At once, so the next event starts from this list and not the old one.
    if (next !== games) flushSync(() => setGames(next))
  })
  useEffect(() => {
    window.addEventListener('storage', takeFromOtherTab)
    return () => window.removeEventListener('storage', takeFromOtherTab)
  }, [])
  const current = games.find(g => g.id === currentId) ?? null

  function addGame(name, game, parent) {
    const id = `${Date.now()}-${games.length}`
    setGames(list => [{ id, name, game, parent }, ...list])
    setCurrentId(id)
    setScreen('game')
    return id
  }

  // A #game=<code> link holds a whole game and the moment to open it at. The
  // code is taken out of the address, so a reload goes on with the saved copy.
  const [openAt, setOpenAt] = useState(Number.isInteger(reopen?.at) ? reopen : null) // { id, at, note } for a game opened from a link
  useEffect(() => {
    try {
      if (screen === 'game') window.sessionStorage.setItem(OPEN_KEY, JSON.stringify(openAt?.id === currentId ? openAt : { id: currentId }))
    } catch {
      // storage unavailable: a reload goes to Home
    }
  }, [screen, currentId, openAt])
  function openLinked(shared) {
    stopHosting()
    leaveGuest()
    if (typeof shared === 'string') { setImportError(shared); setScreen('home'); return }
    // The same link twice opens the same saved games, unless they were played on.
    const added = []
    const keep = ({ name, game }, parent) => {
      const same = games.find(g => g.parent?.id === parent?.id && JSON.stringify([g.game.options, g.game.actions]) === JSON.stringify([game.options, game.actions]))
      if (same) return same.id
      const id = `${Date.now()}-${games.length + added.length}`
      added.unshift({ id, name, game, parent })
      return id
    }
    const { at, real, note } = shared
    const id = keep(shared, real ? { id: keep(real), at: real.at } : undefined)
    setGames(list => [...added, ...list])
    setCurrentId(id)
    setOpenAt({ id, at, note })
    setScreen('game')
  }
  const openShared = useEffectEvent(openLinked)
  useEffect(() => {
    const read = async () => {
      const code = readShareHash(window.location.hash)
      if (code === null) return
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      openShared(await decodeShare(code))
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  // The link that opens the current game after `at` moves, or null if it is too
  // long. A what-if line brings its real game along, to compare the two.
  async function shareCurrent(at, note) {
    const origin = current.parent && games.find(g => g.id === current.parent.id)
    const code = await encodeShare({ name: current.name, game: current.game, at, note, real: origin ? { ...origin, at: current.parent.at } : null })
    return code && shareLink(code, window.location.origin + window.location.pathname)
  }

  // `editing` opens the new game in the position editor, with the pieces that were found
  // in a `picture` of it on the board and the picture itself under it.
  const [editFirst, setEditFirst] = useState(null) // { id, picture } of a game to open that way
  function startGame({ board, diceMode, diceQueue, twist, format = 'four', editing = false, picture = null }) {
    const title = { pips: 'Flip the pips', hexes: 'Flip the hexes' }[twist] ?? (format === 'duel' ? '1v1' : 'Game')
    const bare = newGame({ seed: randomSeed(), board, diceMode, diceQueue, ...(twist ? { twist } : {}), ...(format !== 'four' ? { format } : {}) })
    const game = picture ? pieceEdits(picture, picture.order.slice(0, FORMATS[format].players)).reduce((g, edit) => applyAction(g, { type: 'sandbox', edit }), bare) : bare
    const id = addGame(`${title} · ${stamp()}`, game)
    setEditFirst(editing ? { id, picture } : null)
  }

  function saveGame(id, game) {
    setGames(list => list.map(g => (g.id === id ? { ...g, game } : g)))
  }

  // GameScreen hands over the validated next game and the actions behind it.
  // When hosting, the room applies them so guests get the same actions.
  function setGame(game, actions) {
    const host = hostRef.current
    if (host && host.gameId === currentId && actions) { hostUpdate(hostAct(host.room, actions)); return }
    saveGame(currentId, game)
  }

  function hostUpdate({ room, out }) {
    const host = hostRef.current
    if (!host) return
    host.room = room
    for (const { to, msg } of out) host.link.send(to, msg)
    saveGame(host.gameId, room.game)
    setHosting(h => h && { ...h, seats: room.seats, names: room.names })
  }

  function startHosting() {
    stopHosting()
    const gameId = currentId
    const room = createRoom(current.game)
    const link = hostRoom({
      onReady: code => setHosting(h => h && { ...h, code, error: null }),
      onMessage: (from, msg) => hostRef.current && hostUpdate(hostReceive(hostRef.current.room, from, msg)),
      onLeave: id => hostRef.current && hostUpdate(hostLeave(hostRef.current.room, id)),
      onError: error => setHosting(h => h && { ...h, error }),
    })
    hostRef.current = { link, room, gameId }
    setHosting({ gameId, code: null, error: null, seats: room.seats, names: room.names })
  }

  function stopHosting() {
    hostRef.current?.link.close()
    hostRef.current = null
    setHosting(null)
  }

  function joinGame(code, name) {
    leaveGuest()
    guestRef.current = { link: null, view: emptyView() }
    setGuest({ code, name, status: 'connecting', error: null, view: emptyView(), myId: null })
    setScreen('guest')
    const link = joinRoom(code, {
      onOpen: myId => { setGuest(g => g && { ...g, status: 'open', myId }); link.send({ t: 'hello', name }) },
      onMessage: msg => {
        if (!guestRef.current) return
        let view = guestReceive(guestRef.current.view, msg)
        if (view.stale) { view = { ...view, stale: false }; link.send({ t: 'resync' }) }
        guestRef.current.view = view
        setGuest(g => g && { ...g, view })
      },
      onClose: () => setGuest(g => g && { ...g, status: 'closed' }),
      onError: error => setGuest(g => g && { ...g, error, status: g.status === 'connecting' ? 'failed' : g.status }),
    })
    guestRef.current.link = link
  }

  function leaveGuest() {
    guestRef.current?.link?.close()
    guestRef.current = null
    setGuest(null)
  }

  // The browser's Back goes from a game or the editor to Home, not off the site,
  // and the Home button takes the same step back, so it leaves no extra one behind.
  const shownScreen = useRef(screen)
  useEffect(() => {
    const inside = Boolean(window.history.state?.inside), moved = shownScreen.current !== screen
    shownScreen.current = screen
    if (screen !== 'home' && !inside) window.history.pushState({ inside: true }, '')
    if (screen === 'home' && inside) {
      if (moved) window.history.go(-1 - (window.history.state.over ?? 0))
      else window.history.replaceState(null, '') // reloaded where there is nothing to open again
    }
  }, [screen, currentId])
  const onBrowserBack = useEffectEvent(() => {
    // `inside`: only a full-screen view was closed, and the game is still open.
    if (screen !== 'home' && !window.history.state?.inside && readShareHash(window.location.hash) === null) goHome()
  })
  useEffect(() => {
    window.addEventListener('popstate', onBrowserBack)
    return () => window.removeEventListener('popstate', onBrowserBack)
  }, [])

  function goHome() {
    stopHosting()
    leaveGuest()
    setOpenAt(null)
    setEditFirst(null)
    setScreen('home')
  }

  function handleImport(text) {
    const result = importGame(text)
    if (typeof result === 'string') { setImportError(result); return }
    setImportError(null)
    addGame(result.name, result.game)
  }

  function handleExport() {
    const safe = current.name.replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase()
    download(`catanalyst-${safe || 'game'}.json`, exportGame(current.game, current.name))
  }

  // Cut a new line from `entry` after `at` actions, on the same dice or new ones.
  // `moves` are played on it at once. Returns an error message if it can't.
  function branch(entry, at, fresh, moves = []) {
    const cut = fresh ? freshBranch(entry.game, at, randomSeed()) : whatIf(entry.game, at)
    const game = moves.reduce((g, a) => (typeof g === 'string' ? g : applyAction(g, a)), cut)
    if (typeof game === 'string') return game
    const where = game.state.phase === 'setup' ? 'setup' : `turn ${game.state.turn}`
    stopHosting()
    addGame(freeName(`${entry.name} ↳ what if at ${where}`, games.map(g => g.name)), game, { id: entry.id, at })
    return null
  }

  if (screen === 'guest' && guest) {
    const { view, myId } = guest
    if (view.game) {
      const online = {
        role: 'guest', code: guest.code, status: guest.status, notice: view.error,
        seats: view.seats, names: view.names, myId,
        onClaim: seat => guestRef.current?.link.send({ t: 'claim', seat }),
        onRelease: seat => guestRef.current?.link.send({ t: 'release', seat }),
      }
      return <GameScreen key="guest" game={view.game} setGame={(_, actions) => guestRef.current?.link.send({ t: 'act', actions })} online={online} onHome={goHome} />
    }
    return (
      <div className="g-app">
        <div className="g-home">
          <div className="g-home-card">
            <h1>Catanalyst</h1>
            <section className="g-side-section">
              <strong>Joining room {guest.code}</strong>
              {guest.error
                ? <ul className="g-errors"><li>{guest.error}</li></ul>
                : <span className="g-dim">{guest.status === 'open' ? 'Connected. Waiting for the host to send the game…' : 'Connecting to the host…'}</span>}
              <div className="g-row">
                {guest.error && <button className="g-btn g-btn-primary" onClick={() => joinGame(guest.code, guest.name)}>Try again</button>}
                <button className="g-btn" onClick={goHome}>Back</button>
              </div>
            </section>
          </div>
        </div>
      </div>
    )
  }

  if (screen === 'editor') {
    return <BoardEditor initialBoard={linked.board ?? (current?.game.state.hidden ? current.game.options.board : current?.game.state.board) ?? randomBoard(true)} initialImageFile={screenshot} onStart={startGame} onHome={() => { setScreenshot(null); setScreen('home') }} />
  }
  if (screen === 'game' && current) {
    const online = hosting && hosting.gameId === current.id ? {
      role: 'host', code: hosting.code, error: hosting.error, seats: hosting.seats, names: hosting.names,
      inviteLink: hosting.code && `${window.location.origin}${window.location.pathname}?join=${hosting.code}`,
      onStop: stopHosting,
      onReclaim: seat => hostRef.current && hostUpdate(hostReclaim(hostRef.current.room, seat)),
    } : null
    const origin = current.parent && games.find(g => g.id === current.parent.id)
    return (
      <GameScreen
        key={openAt?.id === current.id ? `${current.id} at ${openAt.at}` : current.id}
        startAt={openAt?.id === current.id ? openAt.at : null}
        startNote={openAt?.id === current.id ? openAt.note : null}
        startEditing={editFirst?.id === current.id} picture={editFirst?.id === current.id ? editFirst.picture : null}
        game={current.game} setGame={setGame} online={online} onShare={shareCurrent}
        parent={current.parent ? { game: origin?.game, at: current.parent.at } : null}
        onWhatIf={(at, fresh, moves) => branch(current, at, fresh, moves)}
        onRetry={() => origin && branch(origin, current.parent.at, false)}
        onOpenParent={() => { if (origin) { stopHosting(); setEditFirst(null); setCurrentId(origin.id) } }}
        onHostOnline={startHosting} onHome={goHome} onExport={handleExport}
      />
    )
  }
  return (
    <Home
      error={linked.error ?? importError}
      games={games}
      joinCode={joinCode}
      onJoin={joinGame}
      onImport={handleImport}
      onResume={id => { setCurrentId(id); setScreen('game') }}
      onDelete={id => {
        setGames(list => list.filter(g => g.id !== id))
        if (id === currentId) setCurrentId(null)
      }}
      onRename={(id, name) => setGames(list => renamed(list, id, name))}
      onNewGame={({ balanced, ...options }) => startGame({ board: randomBoard(balanced), ...options })}
      onEditor={() => { setScreenshot(null); setScreen('editor') }}
      onExample={async () => openLinked(await decodeShare(EXAMPLE))}
      onScreenshot={file => { setScreenshot(file); setScreen('editor') }}
    />
  )
}
