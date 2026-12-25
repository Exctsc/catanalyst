import { HEX_CENTERS, SIZE, VERTICES, EDGES } from '../game/gameRules'
import { TERRAINS, NUMBER_TOKENS, PORT_TYPES } from '../game/boardGen'
import { PortArt } from './BoardArt'
import { Hex, Token } from './HexBoard'
import { RESOURCE_OF } from './landNames'

const portName = type => (type === 'generic' ? 'any 3 for 1' : `${RESOURCE_OF[type] ?? type} 2 for 1`)

// A part of the player's own picture, `box` in the board's measures: the spot that a tile, port or
// piece was read from, or all of the board.
export function Spot({ trace, box, label }) {
  const { placement: p } = trace, height = p.width * (trace.naturalHeight / trace.naturalWidth)
  return (
    <svg className="g-spot" viewBox={box.join(' ')} role="img" aria-label={label}>
      <image href={trace.href} x={p.x} y={p.y} width={p.width} height={height} preserveAspectRatio="none" />
    </svg>
  )
}

const Choice = ({ on, label, onPick, children }) => (
  <button type="button" className={`g-paint${on ? ' g-pick-on' : ''}`} aria-pressed={on} aria-label={label} title={label} onClick={onPick}>
    <svg viewBox="-24 -24 48 48" aria-hidden="true">{children}</svg>
  </button>
)

// One spot to look at: the picture on one side, what was read on the other, and a press puts it right.
// `item`: { hex }, { port }, { vertex } or { edge }. `left`: how many are still to check; `asked`: whether
// this is one of them or a tile the player pressed.
export default function CheckCard({ trace, board, item, asked, left, guessed, onTile, onNumber, onPort, onPiece, onDone }) {
  const { hex, port, vertex, edge } = item
  const built = trace.pieces?.buildings.find(b => b.vertex === vertex), road = trace.pieces?.roads.some(r => r.edge === edge)
  const at = hex !== undefined ? { x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy, reach: 1.12 * SIZE }
    : port !== undefined ? { ...board.ports[port], reach: 1.05 * SIZE }
      : vertex !== undefined ? { ...VERTICES[vertex], reach: 0.8 * SIZE }
        : { x: (VERTICES[EDGES[edge][0]].x + VERTICES[EDGES[edge][1]].x) / 2, y: (VERTICES[EDGES[edge][0]].y + VERTICES[EDGES[edge][1]].y) / 2, reach: 0.8 * SIZE }
  const tile = board.tiles[hex], number = board.numbers[hex]
  const read = hex !== undefined ? `${RESOURCE_OF[tile]}${tile === 'desert' ? '' : number === null ? ', no number' : ` ${number}`}`
    : port !== undefined ? portName(board.ports[port].type)
      : vertex !== undefined ? (built ? (built.city ? 'a city' : 'a settlement') : 'nothing') : road ? 'a road' : 'nothing'
  const ready = hex === undefined || tile === 'desert' || number !== null
  return (
    <div className="g-side-section g-check" role="group" aria-label="Check this spot">
      <strong>{asked ? (left === 1 ? 'One spot to check' : `${left} spots to check`) : 'Put it right'}</strong>
      <div className="g-check-top">
        <Spot trace={trace} box={[at.x - at.reach, at.y - at.reach, 2 * at.reach, 2 * at.reach]} label="This spot in your picture" />
        <span>
          {guessed ? <>This port is <b>not in your picture</b>. We put {read} here to fill the board.</>
            : ready ? <>We read <b>{read}</b>. Is that what your picture shows?</> : <>We could not read the <b>number</b>. Which one is it?</>}
          <button className="g-btn g-btn-primary" disabled={!ready} onClick={onDone}>{asked && left > 1 ? 'Right, next' : 'Right'}</button>
        </span>
      </div>
      {hex !== undefined && (
        <>
          <div className="g-paints">
            {TERRAINS.map(t => <Choice key={t} on={tile === t} label={RESOURCE_OF[t]} onPick={() => onTile(hex, t)}><Hex x={0} y={0} size={22} terrain={t} /></Choice>)}
          </div>
          {tile !== 'desert' && (
            <div className="g-paints g-paints-numbers">
              {NUMBER_TOKENS.map(n => <Choice key={n} on={number === n} label={`Number ${n}`} onPick={() => onNumber(hex, n)}><Token cx={0} cy={0} number={n} /></Choice>)}
            </div>
          )}
        </>
      )}
      {port !== undefined && (
        <div className="g-paints">
          {PORT_TYPES.map(t => <Choice key={t} on={board.ports[port].type === t} label={portName(t)} onPick={() => onPort(port, t)}><PortArt x={0} y={2.6} scale={0.87} type={t} /></Choice>)}
        </div>
      )}
      {(vertex !== undefined || edge !== undefined) && (
        <div className="g-row">
          {(vertex !== undefined ? ['settlement', 'city', 'nothing'] : ['road', 'nothing']).map(kind => {
            const on = vertex !== undefined ? kind === (built ? (built.city ? 'city' : 'settlement') : 'nothing') : (kind === 'road') === Boolean(road)
            return <button key={kind} className={`g-btn${on ? ' g-pick-on' : ''}`} aria-pressed={on} onClick={() => onPiece(item, kind)}>{kind[0].toUpperCase() + kind.slice(1)}</button>
          })}
        </div>
      )}
    </div>
  )
}
