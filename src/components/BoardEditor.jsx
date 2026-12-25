import { useState, useEffect } from 'react'
import { BOARD_WIDTH, BOARD_HEIGHT, BOARD_MIN_X, BOARD_MIN_Y, EDGES, COAST_RING, HEX_CENTERS, portSlot } from '../game/gameRules'
import { alignFromHexes, toImagePixel, readingProblem, landOdds, fillPorts, overCounted } from '../game/boardImage'
import { readBoard } from '../game/readBoard'
import { FORMATS } from '../game/format'
import { drawnPieces, shortOfHouses } from '../game/pieceImage'
import { generateBoard, validateBoard } from '../game/boardGen'
import { createRng, randomSeed } from '../game/rng'
import { encodeBoard, boardLink } from '../game/boardCode'
import DiceSetup from './DiceSetup'
import TwistPicker from './TwistPicker'
import FormatPicker from './FormatPicker'
import { diceOptions } from '../game/dice'
import HexBoard from './HexBoard'
import Icon from './Icons'
import BoardViewport from './BoardViewport'
import FilePicker from './FilePicker'
import BoardPalette from './BoardPalette'
import CheckCard, { Spot } from './CheckCard'
import { SettlementIcon } from './BoardArt'
import { COLOURS, robberStart } from '../game/gameState'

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
// board, which is read off it. From then on the board shows what was read, never the picture itself:
// a wrong number under a see-through board would look right.
const TRACE_STEPS = {
  top: 'Press the middle of the top left tile',
  bottom: 'Now the bottom right one',
}

// Which tile to press next: gold. The one already pressed keeps a ring.
const WhichTile = ({ step }) => (
  <svg className="g-which" viewBox="-226 -48 452 412" aria-hidden="true">
    {HEX_CENTERS.map(({ cx, cy }, i) => {
      const now = i === (step === 'top' ? 0 : 18), done = step === 'bottom' && i === 0;
      return <path key={i} className={now ? 'g-which-now' : undefined} d="M0,-46L39.8,-23V23L0,46L-39.8,23V-23Z" transform={`translate(${cx},${cy})`} fill={now ? '#f0b649' : 'var(--g-line)'} stroke={done ? '#f0b649' : 'none'} strokeWidth={6} />
    })}
  </svg>
)

function TracePanel({ trace, checks, board: { tiles, numbers }, order, duel, onOrder, onLoad, onRealign, onUse, onRemove }) {
  if (!trace) {
    return (
      <div className="g-side-section">
        <strong>Board from a screenshot</strong>
        <span className="g-dim">Press two tiles in a picture of a game. The land, numbers and ports fill in.</span>
        <FilePicker label="Choose screenshot" accept="image/*" onFile={onLoad} />
      </div>
    )
  }
  const { step, problem, guessed, pieces } = trace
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
    const short = pieces ? shortOfHouses(pieces) : []
    const twice = checks.length ? [] : [...new Set(overCounted(numbers).map(h => numbers[h]))] // checked, and still too many of a number
    const odds = landOdds(tiles) // of the board as it is now, so it goes when put right
    return (
      <div className="g-side-section">
        <strong>Compare it with your picture</strong>
        <Spot trace={trace} box={[BOARD_MIN_X, BOARD_MIN_Y, BOARD_WIDTH, BOARD_HEIGHT]} label="Your picture" />
        {odds && <span className="g-errors">Found {odds}. Press the wrong one on the board and put it right.</span>}
        {twice.length > 0 && <span className="g-errors">There are too many tiles with {twice.join(' and ')}. Press the wrong one on the board and put it right.</span>}
        <span className={checks.length ? 'g-errors' : 'g-ok'}>{checks.length ? `${many(checks.length, 'spot')} we are not sure of, ringed on the board.` : twice.length || odds ? '' : 'Nothing left that we doubt.'} <b>Something else wrong? Press that tile or port.</b></span>
        {pieces && (
          <span className="g-ok">
            Also found {many(pieces.roads.length, 'road')}, {many(pieces.buildings.filter(b => !b.city).length, 'settlement')} and {many(pieces.buildings.filter(b => b.city).length, 'city', 'cities')} of {many(new Set([...pieces.roads, ...pieces.buildings].map(p => p.player)).size, 'player')}. <b>Set up a position on it</b> starts with them on the board.
            {' '}Robber and cards are yours to add.
          </span>
        )}
        {short.length > 0 && <span className="g-errors">We found fewer than two houses for {short.map(c => COLOUR_NAMES[c]).join(' and ')}. Everyone has two after setup, so look for one we missed.</span>}
        {pieces && trace.found.edgesCut > 0 && <span className="g-errors">Your picture cuts off {many(trace.found.edgesCut, 'edge')} of the coast. Roads and houses there are yours to add.</span>}
        {!pieces && <span>No roads or houses were read. If your picture has some, put them in under <b>Set up a position on it</b>.</span>}
        {pieces && duel && coloursOf(pieces).length === 2 && <span><b>Two colours, so this is set to 1v1 ranked.</b> Further down you can make it 4 players.</span>}
        {pieces && <TurnOrder order={order} onOrder={onOrder} />}
        {guessed.length > 0 && <span className="g-errors">{guessed.length === 9 ? 'No ports could be read. The 9 on the board are not from your picture.' : `${guessed.length} of the 9 ports ${guessed.length === 1 ? 'is' : 'are'} not in your picture, so ${guessed.length === 1 ? 'that one is a guess' : 'those are guesses'}.`}</span>}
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

const same = (a, b) => a !== null && b !== null && ['hex', 'port', 'vertex', 'edge'].every(k => a[k] === b[k])

const many = (n, one, more = `${one}s`) => `${n === 0 ? 'no' : n} ${n === 1 ? one : more}`

const coloursOf = pieces => (pieces ? [...new Set([...pieces.roads, ...pieces.buildings].map(p => p.player))].sort((a, b) => a - b) : [])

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
            {seat + 1}<svg viewBox="-20 -20 40 40" width={34} height={34} aria-hidden="true"><SettlementIcon colour={COLOURS[colour]} /></svg>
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
      {step === 'bottom' && <circle cx={x + q0.x * k} cy={y + q0.y * k} r={16} fill="none" stroke="#333d52" strokeWidth={2} />}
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
  const [format, setFormat] = useState('four')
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
    if (reading && !brush) { setLooking({ hex: index }); return }
    if (brush?.kind === 'tile') edit(b => ({ ...b, tiles: put(b.tiles, index, brush.value), numbers: brush.value === 'desert' ? put(b.numbers, index, null) : b.numbers }))
    if (reading && brush) settled({ hex: index })
    if (brush?.kind === 'number' && board.tiles[index] !== 'desert') edit(b => ({ ...b, numbers: put(b.numbers, index, brush.value) }))
  }
  function handlePort(index) {
    setSelectedPort(index)
    if (reading && !brush) setLooking({ port: index })
    if (reading && brush?.kind === 'port') settled({ port: index })
    if (brush?.kind === 'port') edit(b => ({ ...b, ports: put(b.ports, index, { ...b.ports[index], type: brush.value }) }))
  }

  // Slide the selected port to the next free coastal edge (dir 1 or -1).
  function movePort(dir) {
    const port = board.ports[sliding]
    const others = new Set(board.ports.filter((_, i) => i !== sliding).flatMap(p => p.vertices))
    const at = COAST_RING.findIndex(e => EDGES[e].includes(port.vertices[0]) && EDGES[e].includes(port.vertices[1]))
    for (let step = 1; step < COAST_RING.length; step++) {
      const edge = COAST_RING[(at + dir * step + COAST_RING.length) % COAST_RING.length]
      if (EDGES[edge].some(v => others.has(v))) continue
      edit(b => ({ ...b, ports: b.ports.map((p, i) => (i === sliding ? { ...portSlot(edge), type: p.type } : p)) }))
      return
    }
  }
  // After a screenshot: the spot to look at now, the one the player pressed or else the first doubtful one.
  const reading = trace?.step === 'done'
  const [looking, setLooking] = useState(null)
  // A number put right can show another to be wrong: three elevens, and one of them is really the 12.
  const extra = reading ? overCounted(board.numbers).filter(h => !trace.sure.includes(h) && !trace.checks.some(c => c.hex === h)).map(hex => ({ hex })) : []
  const checks = reading ? [...trace.checks, ...extra] : [], now = looking ?? checks[0] ?? null
  const sliding = now ? now.port ?? null : selectedPort // the port the two arrows move
  const settled = item => { setTrace(t => ({ ...t, sure: item.hex === undefined ? t.sure : [...t.sure, item.hex], checks: t.checks.filter(c => !same(c, item)), guessed: t.guessed.filter(i => i !== item.port) })); setLooking(null) }
  const setPiece = ({ vertex, edge }, kind) => setTrace(t => {
    const { roads, buildings } = t.pieces, was = [...t.read.roads, ...t.read.buildings].find(p => (edge !== undefined ? p.edge === edge : p.vertex === vertex))
    return { ...t, pieces: edge !== undefined
      ? { ...t.pieces, roads: [...roads.filter(p => p.edge !== edge), ...(kind === 'road' ? [was] : [])] }
      : { ...t.pieces, buildings: [...buildings.filter(p => p.vertex !== vertex), ...(kind === 'nothing' ? [] : [{ ...was, city: kind === 'city' }])] } }
  })
  const setTile = (hex, tile) => edit(b => ({ ...b, tiles: put(b.tiles, hex, tile), numbers: tile === 'desert' ? put(b.numbers, hex, null) : b.numbers }))

  const shuffleBoard = balanced => edit(() => generateBoard(createRng(randomSeed()), { balanced })[0])

  const pieces = reading ? trace.pieces : null
  const [order, setOrder] = useState([0, 1, 2, 3]) // the picture's colours in turn order
  const colours = coloursOf(pieces), crowded = format === 'duel' && colours.length > 2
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
    const found = detect(alignFromHexes(trace.q0, q, trace.naturalWidth))
    const problem = readingProblem(found), pieces = problem ? null : found.pieces, ports = found.ports ?? fillPorts([]).ports
    const next = {
      ...trace, placement: found.placement, found: { ...found, ports }, problem, step: problem ? 'doubt' : 'done',
      guessed: found.ports ? found.guessedPorts : ports.map((_, i) => i), pieces, read: pieces, sure: [],
      // Everything a player should look at, one after the other: a wrong one must not pass for right.
      checks: [
        ...[...new Set([...found.checkLand, ...found.check])].sort((a, b) => a - b).map(hex => ({ hex })),
        ...(found.ports ? found.checkPorts : ports.map((_, i) => i)).map(port => ({ port })),
        ...(pieces?.doubt ?? []),
      ],
    }
    if (!problem) applyReading(next.found)
    // The colours in the picture take the first seats, and two of them are a 1v1 game.
    const seen = coloursOf(pieces)
    setOrder([...seen, ...[0, 1, 2, 3].filter(c => !seen.includes(c))])
    if (seen.length > 0) setFormat(seen.length === 2 ? 'duel' : 'four')
    setLooking(null)
    setTrace(next)
  }

  const applyReading = ({ tiles, numbers, ports }) => edit(b => ({ ...b, tiles, numbers, ports }))

  // Read every pixel once. Changes nothing: the reading is checked before it goes on the board.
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
    return readBoard(getPixel, clicked, trace.naturalWidth, board.tiles)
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
                apart
                board={board}
                underlay={trace && !reading && { href: trace.href, ...withHeight(trace.placement, trace) }}
                hexOpacity={trace && !reading ? 0.3 : 1}
                marks={checks.filter(c => !same(c, now)).map(c => (c.hex === undefined ? c : { number: c.hex }))}
                halos={now && now.port === undefined ? [now] : []}
                {...(pieces ? drawnPieces(pieces) : {})}
                robberHex={robberStart(board.tiles)}
                onHexClick={handleHex}
                onPortClick={handlePort}
                selectedPort={sliding}
              />}
            </div>
          </BoardViewport>
        </main>

        <aside className="g-sidebar">
          {!trace && <BoardPalette board={board} brush={brush} onPick={setBrush} />}
          {now && (
            <CheckCard
              trace={trace} board={board} item={now} asked={checks.some(c => same(c, now))} left={checks.length} guessed={trace.guessed.includes(now.port)}
              onTile={setTile}
              onNumber={(hex, n) => edit(b => ({ ...b, numbers: put(b.numbers, hex, n) }))}
              onPort={(port, type) => { edit(b => ({ ...b, ports: put(b.ports, port, { ...b.ports[port], type }) })) }}
              onPiece={setPiece}
              onDone={() => settled(now)}
            />
          )}
          {sliding !== null && (
            <div className="g-side-section">
              <strong>Slide this port along the coast</strong>
              <div className="g-row">
                <button className="g-btn" onClick={() => movePort(-1)} aria-label="Move port back along the coast"><Icon name="back" /> Move</button>
                <button className="g-btn" onClick={() => movePort(1)} aria-label="Move port on along the coast">Move <Icon name="on" /></button>
              </div>
            </div>
          )}
          <TracePanel
            trace={trace} checks={checks}
            board={board}
            onLoad={loadTrace}
            order={order.slice(0, FORMATS[format].players)} duel={format === 'duel'}
            onOrder={next => setOrder([...next, ...order.slice(next.length)])}
            onRealign={() => startTrace(trace)}
            onUse={() => { applyReading(trace.found); setTrace({ ...trace, step: 'done' }) }}
            onRemove={() => setTrace(null)}
          />
          {traceError && <ul className="g-errors g-side-section"><li>{traceError}</li></ul>}
          {trace && !lining && <BoardPalette board={board} brush={brush} onPick={setBrush} />}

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
            <FormatPicker value={format} onChange={setFormat} />
            {crowded && <span className="g-errors">Your picture has {colours.length} colours, and 1v1 is for two. Choose 4 players to set up its position.</span>}
            <TwistPicker value={twist} onChange={setTwist} />
            <DiceSetup value={dice} onChange={setDice} />
            <button className="g-btn g-btn-primary" disabled={errors.length > 0 || typeof options === 'string'} onClick={() => onStart({ board, twist, format, ...options })}>
              {checks.length > 0 ? `Start anyway, ${checks.length} not checked` : 'Start game on this board'}
            </button>
            <button className="g-btn" disabled={errors.length > 0 || typeof options === 'string' || crowded} onClick={() => onStart({ board, format, ...options, editing: true, picture: trace?.step === 'done' ? { roads: [], buildings: [], ...pieces, doubt: checks.filter(c => c.vertex !== undefined || c.edge !== undefined), order, href: trace.href, ...withHeight(trace.placement, trace) } : null })}>
              Set up a position on it{checks.length > 0 && `, ${checks.length} not checked`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
