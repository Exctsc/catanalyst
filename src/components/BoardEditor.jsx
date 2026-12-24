import { useState, useEffect } from 'react'
import { BOARD_WIDTH, BOARD_HEIGHT, BOARD_MIN_X, BOARD_MIN_Y, EDGES, COAST_RING, HEX_CENTERS, portSlot } from '../game/gameRules'
import { detectTerrains, readNumbers, readPorts, alignFromHexes, toImagePixel, hexesOutside, readingProblem, landOdds } from '../game/boardImage'
import { lineUp } from '../game/lineUp'
import { readPieces, piecesFor, drawnPieces } from '../game/pieceImage'
import { generateBoard, validateBoard } from '../game/boardGen'
import { createRng, randomSeed } from '../game/rng'
import { encodeBoard, boardLink } from '../game/boardCode'
import DiceSetup from './DiceSetup'
import TwistPicker from './TwistPicker'
import { diceOptions } from '../game/dice'
import HexBoard from './HexBoard'
import Icon from './Icons'
import BoardViewport from './BoardViewport'
import FilePicker from './FilePicker'
import BoardPalette from './BoardPalette'
import { Settlement } from './BoardArt'
import { COLOURS } from '../game/gameState'

const CENTER_X = BOARD_MIN_X + BOARD_WIDTH / 2
const CENTER_Y = BOARD_MIN_Y + BOARD_HEIGHT / 2

// Load an image file into { href, image, width, height } (its natural pixel size).
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const href = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => resolve({ href, image, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight })
    image.onerror = () => { URL.revokeObjectURL(href); reject(new Error('That file is not an image this browser can read.')) }
    image.src = href
  })
}

// Screenshot tracing. The picture stands alone at first; the user presses the
// middle of its top-left hex, then of its bottom-right hex. That pins it to the
// board, the terrain is read off it, and it goes under a see-through board.
const TRACE_STEPS = {
  top: 'Press the middle of the top left tile',
  bottom: 'Now the bottom right one',
}

// Which tile to press next: gold. The one already pressed keeps a ring.
const WhichTile = ({ step }) => (
  <svg className="g-which" viewBox="-226 -48 452 412" aria-hidden="true">
    {HEX_CENTERS.map(({ cx, cy }, i) => {
      const now = i === (step === 'top' ? 0 : 18), done = step === 'bottom' && i === 0;
      return <path key={i} className={now ? 'g-which-now' : undefined} d="M0,-46L39.8,-23V23L0,46L-39.8,23V-23Z" transform={`translate(${cx},${cy})`} fill={now ? '#ffd873' : '#29465a'} stroke={done ? '#ffd873' : 'none'} strokeWidth={6} />
    })}
  </svg>
)

function TracePanel({ trace, tiles, order, onOrder, onLoad, onRealign, onUse, onRemove }) {
  if (!trace) {
    return (
      <div className="g-side-section">
        <strong>Board from a screenshot</strong>
        <span className="g-dim">Press two tiles in a picture of a game. The land, numbers and ports fill in.</span>
        <FilePicker label="Choose screenshot" accept="image/*" onFile={onLoad} />
      </div>
    )
  }
  const { step, problem, check, checkPorts, portsRead, pieces } = trace
  if (step === 'doubt') {
    return (
      <div className="g-side-section">
        <strong>That doesn't look right</strong>
        <span className="g-errors">{problem}</span>
        <div className="g-row">
          <button className="g-btn g-btn-primary" onClick={onRealign}>Click again</button>
          <button className="g-btn" onClick={onUse}>Use it anyway</button>
          <button className="g-btn" onClick={onRemove}>Remove image</button>
        </div>
      </div>
    )
  }
  if (step === 'done') {
    const odds = landOdds(tiles) // of the board as it is now, so it goes when put right
    const read = [odds ? null : 'the land', check.length === 0 ? 'every number' : null, portsRead && checkPorts.length === 0 ? 'the ports' : null].filter(Boolean)
    return (
      <div className="g-side-section">
        <strong>Screenshot read</strong>
        {read.length > 0 && <span className="g-ok">Read {read.length > 1 ? `${read.slice(0, -1).join(', ')} and ${read.at(-1)}` : read[0]}. Check against your screenshot.</span>}
        {odds && <span className="g-errors">Found {odds}. Look for the wrong one and paint over it.</span>}
        {check.length > 0 && <span className="g-errors">{check.length === 1 ? 'One number is' : `${check.length} numbers are`} hard to read. Look at the ringed {check.length === 1 ? 'hex' : 'hexes'} and paint in what your picture says.</span>}
        {checkPorts.length > 0 && <span className="g-errors">{checkPorts.length > 4 ? `The ports are a guess. Check all ${checkPorts.length} ringed ones against your picture, and paint in the wrong ones.` : `${checkPorts.length === 1 ? 'One port is' : `${checkPorts.length} ports are`} hard to read. Look at the ringed ${checkPorts.length === 1 ? 'one' : 'ones'} too.`}</span>}
        {pieces && (
          <span className="g-ok">
            Also found {many(pieces.roads.length, 'road')}, {many(pieces.buildings.filter(b => !b.city).length, 'settlement')} and {many(pieces.buildings.filter(b => b.city).length, 'city', 'cities')} of {many(new Set([...pieces.roads, ...pieces.buildings].map(p => p.player)).size, 'player')}. <b>Set up a position on it</b> starts with them on the board.
            {pieces.doubt.length > 0 && ' The ringed ones are worth a look.'} Robber and cards are yours to add.
          </span>
        )}
        {pieces && <TurnOrder order={order} onOrder={onOrder} />}
        {!portsRead && <span className="g-errors">The ports could not be read. The ones on the board are not from your picture: paint them in below.</span>}
        <div className="g-row">
          <button className="g-btn" onClick={onRealign}>Line up again</button>
          <button className="g-btn" onClick={onRemove}>Remove image</button>
        </div>
      </div>
    )
  }
  return (
    <div className="g-side-section">
      <strong className="g-which-words">{TRACE_STEPS[step]}</strong>
      <WhichTile step={step} />
      <span className="g-dim">Tiles too small? Zoom in first.</span>
      <div className="g-row">
        <button className="g-btn" onClick={onRemove}>Remove image</button>
      </div>
    </div>
  )
}

const many = (n, one, more = `${one}s`) => `${n === 0 ? 'no' : n} ${n === 1 ? one : more}`

const COLOUR_NAMES = ['red', 'blue', 'green', 'orange']

// Who plays first, second and so on. Press two colours to swap them.
function TurnOrder({ order, onOrder }) {
  const [picked, setPicked] = useState(null) // the seat pressed first
  const press = seat => {
    if (picked === null) { setPicked(seat); return }
    const next = [...order]
    ;[next[picked], next[seat]] = [next[seat], next[picked]]
    onOrder(next)
    setPicked(null)
  }
  return (
    <>
      <span><b>Is this the order they play in?</b> {picked === null ? 'A picture of the board does not say, so check yours. Press two houses to swap them.' : 'Now press the one to swap it with.'}</span>
      <div className="g-row">
        {order.map((colour, seat) => (
          <button key={seat} className={`g-btn g-seat${seat === picked ? ' g-seat-picked' : ''}`} aria-pressed={seat === picked} aria-label={`Seat ${seat + 1}: ${COLOUR_NAMES[colour]}`} onClick={() => press(seat)}>
            {seat + 1}<svg viewBox="-20 -20 40 40" width={34} height={34} aria-hidden="true"><g transform="scale(1.9)"><Settlement x={0} y={0} colour={COLOURS[colour]} /></g></svg>
          </button>
        ))}
      </div>
    </>
  )
}

// Whole image shown inside the board area to start with.
function fitPlacement(naturalWidth, naturalHeight) {
  const width = Math.min(BOARD_WIDTH, BOARD_HEIGHT * (naturalWidth / naturalHeight))
  const height = width * (naturalHeight / naturalWidth)
  return { x: CENTER_X - width / 2, y: CENTER_Y - height / 2, width }
}

const withHeight = (p, trace) => ({ ...p, height: p.width * (trace.naturalHeight / trace.naturalWidth) })

// The picture alone, while its two tiles are pressed; a ring where the first press was.
function Picture({ trace: { href, placement, q0, step, ...trace } }) {
  const { x, y, width, height } = withHeight(placement, trace), k = width / trace.naturalWidth
  return (
    <svg width={BOARD_WIDTH} height={BOARD_HEIGHT} viewBox={`${BOARD_MIN_X} ${BOARD_MIN_Y} ${BOARD_WIDTH} ${BOARD_HEIGHT}`} style={{ display: 'block', overflow: 'visible' }}>
      <image href={href} x={x} y={y} width={width} height={height} />
      {step === 'bottom' && <circle cx={x + q0.x * k} cy={y + q0.y * k} r={16} fill="none" stroke="#fff" strokeWidth={5} paintOrder="stroke" />}
      {step === 'bottom' && <circle cx={x + q0.x * k} cy={y + q0.y * k} r={16} fill="none" stroke="#17242c" strokeWidth={2} />}
    </svg>
  )
}

// Click a hex to set its terrain and number, click a port to set its type.
// Start is blocked until the board matches standard counts, unless free mode.
export default function BoardEditor({ initialBoard, initialImageFile = null, onStart, onHome }) {
  const [board, setBoard] = useState(initialBoard)
  const [trace, setTrace] = useState(null)
  const [traceError, setTraceError] = useState(null)
  const [brush, setBrush] = useState(null) // the picture picked in the palette
  const [selectedPort, setSelectedPort] = useState(null) // last port clicked, to slide along the coast
  // A shared non-standard board opens in free mode rather than looking broken.
  const [free, setFree] = useState(() => validateBoard(initialBoard).length > 0)
  const [copied, setCopied] = useState(false)
  const [twist, setTwist] = useState(null)
  const [dice, setDice] = useState({ diceMode: 'balanced', script: '' })
  const options = diceOptions(dice)
  const errors = validateBoard(board, { free })
  const link = boardLink(board, `${window.location.origin}${window.location.pathname}`)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false) // clipboard blocked: the link is still selectable in the field
    }
  }

  const edit = fn => { setCopied(false); setBoard(fn) }
  const put = (list, at, value) => list.map((x, i) => (i === at ? value : x))

  // A click with a picture picked puts it there; without one it only selects.
  function handleHex(index) {
    setSelectedPort(null)
    if (brush?.kind === 'tile') edit(b => ({ ...b, tiles: put(b.tiles, index, brush.value), numbers: brush.value === 'desert' ? put(b.numbers, index, null) : b.numbers }))
    if (trace && (brush?.kind === 'number' || brush?.value === 'desert')) setTrace({ ...trace, check: trace.check.filter(h => h !== index) })
    if (brush?.kind === 'number' && board.tiles[index] !== 'desert') edit(b => ({ ...b, numbers: put(b.numbers, index, brush.value) }))
  }
  function handlePort(index) {
    setSelectedPort(index)
    if (trace && brush?.kind === 'port') setTrace({ ...trace, checkPorts: trace.checkPorts.filter(i => i !== index) })
    if (brush?.kind === 'port') edit(b => ({ ...b, ports: put(b.ports, index, { ...b.ports[index], type: brush.value }) }))
  }

  // Slide the selected port to the next free coastal edge (dir 1 or -1).
  function movePort(dir) {
    const port = board.ports[selectedPort]
    const others = new Set(board.ports.filter((_, i) => i !== selectedPort).flatMap(p => p.vertices))
    const at = COAST_RING.findIndex(e => EDGES[e].includes(port.vertices[0]) && EDGES[e].includes(port.vertices[1]))
    for (let step = 1; step < COAST_RING.length; step++) {
      const edge = COAST_RING[(at + dir * step + COAST_RING.length) % COAST_RING.length]
      if (EDGES[edge].some(v => others.has(v))) continue
      edit(b => ({ ...b, ports: b.ports.map((p, i) => (i === selectedPort ? { ...portSlot(edge), type: p.type } : p)) }))
      return
    }
  }
  const shuffleBoard = balanced => edit(() => generateBoard(createRng(randomSeed()), { balanced })[0])

  const pieces = trace?.step === 'done' ? trace.pieces : null
  const [order, setOrder] = useState([0, 1, 2, 3]) // the picture's colours in turn order
  const lining = trace !== null && (trace.step === 'top' || trace.step === 'bottom')
  const startTrace = img => setTrace({ ...img, placement: fitPlacement(img.naturalWidth, img.naturalHeight), step: 'top' })

  async function loadTrace(file) {
    try {
      startTrace(await loadImage(file))
      setOrder([0, 1, 2, 3])
      setTraceError(null)
    } catch (e) {
      setTraceError(e.message)
    }
  }

  // A screenshot picked on Home arrives as a file; load it once on open.
  useEffect(() => {
    if (!initialImageFile) return
    let live = true
    loadImage(initialImageFile)
      .then(img => { if (live) startTrace(img) })
      .catch(e => { if (live) setTraceError(e.message) })
    return () => { live = false }
  }, [initialImageFile])

  // A click on the board while lining up: where it lands in the image's pixels.
  // getScreenCTM includes the viewport's zoom/pan transform.
  function handleTraceClick(e) {
    const svg = e.currentTarget.querySelector('svg')
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    const q = toImagePixel(pt, trace.placement, trace.naturalWidth)
    if (trace.step === 'top') { setTrace({ ...trace, q0: q, step: 'bottom' }); return }
    const { reading, placement, ...found } = detect(alignFromHexes(trace.q0, q, trace.naturalWidth))
    const problem = readingProblem(found)
    const next = { ...trace, placement, reading, check: found.check, checkPorts: found.checkPorts, portsRead: reading.ports !== null, pieces: problem ? null : found.pieces, problem, step: problem ? 'doubt' : 'done' }
    if (!problem) applyReading(reading)
    setTrace(next)
  }

  const applyReading = ({ tiles, numbers, ports }) => edit(b => ({ ...b, tiles, numbers, ports: ports ?? b.ports }))

  // Read every pixel once, put the two clicks right, then each hex's terrain and number token, and the
  // ports. Changes nothing: the reading is checked before it goes on the board.
  function detect(clicked) {
    const canvas = document.createElement('canvas')
    canvas.width = trace.naturalWidth
    canvas.height = trace.naturalHeight
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(trace.image, 0, 0)
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const getPixel = (px, py) => {
      if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return null
      const i = (py * canvas.width + px) * 4
      return [data[i], data[i + 1], data[i + 2]]
    }
    const placement = lineUp(getPixel, clicked, trace.naturalWidth)
    const tiles = detectTerrains(getPixel, placement, trace.naturalWidth, board.tiles)
    const read = readNumbers(getPixel, placement, trace.naturalWidth)
    const ports = readPorts(getPixel, placement, trace.naturalWidth)
    const numbers = tiles.map((t, i) => (t === 'desert' ? null : read.numbers[i]))
    return {
      placement, reading: { tiles, numbers, ports: ports?.ports ?? null }, tiles, numbers,
      checkPorts: ports?.unsure ?? [],
      pieces: piecesFor(readPieces(getPixel, placement, trace.naturalWidth)),
      outside: hexesOutside(getPixel, placement, trace.naturalWidth),
      check: tiles.flatMap((t, i) => (t !== 'desert' && (numbers[i] === null || read.unsure.includes(i)) ? [i] : [])),
    }
  }

  return (
    <div className={`g-app g-maker${lining ? ' g-lining' : ''}`}>
      <header className="g-header">
        <button className="g-brand" onClick={onHome} title="Home"><Icon name="hex" size={28} /> Catanalyst</button>
        <span className="g-turn">Board editor</span>
        <span className="g-phase">Pick a picture, then press the board</span>
      </header>

      <div className="g-body">
        <main className="g-center">
          <BoardViewport contentWidth={BOARD_WIDTH} contentHeight={BOARD_HEIGHT}>
            <div onClick={lining ? handleTraceClick : undefined} style={lining ? { cursor: 'crosshair' } : undefined}>
              {lining ? <Picture trace={trace} /> : <HexBoard
                water
                board={board}
                underlay={trace && { href: trace.href, ...withHeight(trace.placement, trace) }}
                hexOpacity={trace ? 0.3 : 1}
                marks={trace?.step === 'done' ? [...trace.check.map(number => ({ number })), ...trace.checkPorts.map(port => ({ port })), ...(pieces?.doubt ?? [])] : []}
                {...(pieces ? drawnPieces(pieces) : {})}
                robberHex={board.tiles.indexOf('desert')}
                onHexClick={handleHex}
                onPortClick={handlePort}
                selectedPort={selectedPort}
              />}
            </div>
          </BoardViewport>
        </main>

        <aside className="g-sidebar">
          {!trace && <BoardPalette board={board} brush={brush} onPick={setBrush} />}
          <TracePanel
            trace={trace}
            tiles={board.tiles}
            onLoad={loadTrace}
            order={order}
            onOrder={setOrder}
            onRealign={() => startTrace(trace)}
            onUse={() => { applyReading(trace.reading); setTrace({ ...trace, step: 'done' }) }}
            onRemove={() => setTrace(null)}
          />
          {traceError && <ul className="g-errors g-side-section"><li>{traceError}</li></ul>}
          {trace && !lining && <BoardPalette board={board} brush={brush} onPick={setBrush} />}
          {selectedPort !== null && (
            <div className="g-side-section">
              <strong>Slide this port along the coast</strong>
              <div className="g-row">
                <button className="g-btn" onClick={() => movePort(-1)} aria-label="Move port back along the coast"><Icon name="back" /> Move</button>
                <button className="g-btn" onClick={() => movePort(1)} aria-label="Move port on along the coast">Move <Icon name="on" /></button>
              </div>
            </div>
          )}

          <div className="g-side-section">
            <label className="g-field">
              <input type="checkbox" checked={free} onChange={e => setFree(e.target.checked)} />
              Free mode (skip standard counts)
            </label>
            {errors.length === 0
              ? <span className="g-ok">Board is valid</span>
              : <ul className="g-errors">{errors.map(e => <li key={e}>{e}</li>)}</ul>}
          </div>

          <div className="g-side-section">
            <strong>Share</strong>
            <label className="g-field">Code
              <input type="text" readOnly value={encodeBoard(board)} onFocus={e => e.target.select()} aria-label="Board code" />
            </label>
            <div className="g-row">
              <button className="g-btn" onClick={copyLink}>{copied ? 'Link copied' : 'Copy link'}</button>
              <a className="g-btn" href={link}>Open link</a>
            </div>
          </div>

          <div className="g-side-section">
            <div className="g-row">
              <button className="g-btn" onClick={() => shuffleBoard(false)}>Random</button>
              <button className="g-btn" onClick={() => shuffleBoard(true)}>Balanced</button>
            </div>
            <TwistPicker value={twist} onChange={setTwist} />
            <DiceSetup value={dice} onChange={setDice} />
            <button className="g-btn g-btn-primary" disabled={errors.length > 0 || typeof options === 'string'} onClick={() => onStart({ board, twist, ...options })}>
              Start game on this board
            </button>
            <button className="g-btn" disabled={errors.length > 0 || typeof options === 'string'} onClick={() => onStart({ board, ...options, editing: true, picture: trace?.step === 'done' ? { roads: [], buildings: [], doubt: [], ...pieces, order, href: trace.href, ...withHeight(trace.placement, trace) } : null })}>
              Set up a position on it
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
