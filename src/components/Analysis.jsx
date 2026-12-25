// The numbers behind a position: what everyone's land gives, how the dice fell, where cards came from.
import { playerPips, expectedPerRoll, rollHistogram, incomeBreakdown, GAIN_KEYS, LOSS_KEYS, RESOURCES } from '../game/analysis'
import { ResourceIcon, Settlement } from './BoardArt'
import { LAND } from './land'

const GROUND = { brick: LAND.hills.base, wood: LAND.forest.base, ore: LAND.mountains.base, wheat: LAND.fields.base, sheep: LAND.pasture.base }
const SOURCE = {
  rolls: 'Rolls', setup: 'Start', trades: 'Trades', devCards: 'Dev cards', stolen: 'Stolen',
  robber: 'Robbed', discards: 'Lost to a 7', monopoly: 'Monopoly',
}
const House = ({ player }) => <svg className="g-an-house" viewBox="-15 -13 32 27" role="img" aria-label={player.name}><title>{player.name}</title><Settlement x={0} y={0} colour={player.colour} /></svg>

// Pips by player and resource: the fuller the cell, the more it gives.
function Land({ state }) {
  const pips = playerPips(state), a = expectedPerRoll(state), most = Math.max(1, ...pips.flatMap(p => RESOURCES.map(r => p[r]))), sum = row => RESOURCES.reduce((n, r) => n + row[r], 0)
  return (
    <table className="g-an-land">
      <thead><tr><td />{RESOURCES.map(r => <th key={r} scope="col" title={r}><span style={{ background: GROUND[r] }}><ResourceIcon resource={r} size={30} /></span></th>)}<th scope="col">A roll</th></tr></thead>
      <tbody>
        {state.players.map((p, i) => (
          <tr key={p.id}>
            <th scope="row"><House player={p} /></th>
            {RESOURCES.map(r => <td key={r}><span className={pips[i][r] ? undefined : 'g-an-none'}><i style={{ background: GROUND[r], height: `${(pips[i][r] / most) * 100}%` }} /><b>{pips[i][r]}</b></span></td>)}
            <td className="g-an-sum">{sum(a[i]).toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// Every total: how often it came, against the line of what 36 combinations promise.
function Rolls({ bins }) {
  const W = 330, H = 176, FOOT = 34, TOP = 18, slot = W / bins.length, most = Math.max(1, ...bins.map(b => Math.max(b.actual, b.expected)))
  const y = v => H - FOOT - (v / most) * (H - FOOT - TOP), at = i => i * slot + slot / 2
  return (
    <svg className="g-an-rolls" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Rolls: ${bins.map(b => `${b.total} came ${b.actual} times, ${b.expected.toFixed(1)} expected`).join('; ')}`}>
      {bins.map((b, i) => {
        const hot = b.total === 6 || b.total === 8
        return (
          <g key={b.total}>
            <title>{`${b.total}: rolled ${b.actual}, expected ${b.expected.toFixed(1)}`}</title>
            {b.actual > 0 && <path d={`M${at(i) - 11},${H - FOOT}V${y(b.actual) + 4}q0,-4 4,-4h14q4,0 4,4V${H - FOOT}Z`} fill={b.total === 7 ? '#8ba3b0' : '#e3ae55'} />}
            <text x={at(i)} y={y(b.actual) - 5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff7e2">{b.actual}</text>
            <circle cx={at(i)} cy={H - 15} r={13} fill="#fbf2dd" /><text x={at(i)} y={H - 14.4} textAnchor="middle" dominantBaseline="central" fontSize={16} fontWeight={900} fill={hot ? '#c22a17' : '#2a211a'}>{b.total}</text>
          </g>
        )
      })}
      <path d={bins.map((b, i) => `${i ? 'L' : 'M'}${at(i)},${y(b.expected)}`).join('')} fill="none" stroke="#11232f" strokeWidth={5} strokeLinejoin="round" /><path d={bins.map((b, i) => `${i ? 'L' : 'M'}${at(i)},${y(b.expected)}`).join('')} fill="none" stroke="#fff7e2" strokeWidth={2.2} strokeDasharray="1 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Cards({ players, income }) {
  const rows = [...GAIN_KEYS.map(k => [k, 'gained', '+']), ...LOSS_KEYS.map(k => [k, 'lost', '−'])].filter(([k, side]) => income.some(p => p[side][k] > 0))
  const most = Math.max(1, ...rows.flatMap(([k, side]) => income.map(p => p[side][k])))
  return (
    <table className="g-an-cards">
      <thead><tr><td />{players.map(p => <th key={p.id} scope="col"><House player={p} /></th>)}</tr></thead>
      <tbody>
        {rows.map(([k, side, sign]) => (
          <tr key={k} className={`g-an-${side}`}>
            <th scope="row">{SOURCE[k]}</th>
            {income.map((p, i) => <td key={i}>{p[side][k] > 0 ? <><i style={{ width: `${(p[side][k] / most) * 100}%`, background: players[i].colour }} /><b>{sign}{p[side][k]}</b></> : <b className="g-an-none">0</b>}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function Analysis({ state, history, showPips, onTogglePips }) {
  const bins = rollHistogram(history.states, history.actions), rolls = bins.reduce((n, b) => n + b.actual, 0)
  return (
    <div className="g-analysis">
      <section className="g-side-section">
        <h3>Pips</h3>
        <Land state={state} />
        <label className="g-field"><input type="checkbox" checked={showPips} onChange={e => onTogglePips(e.target.checked)} /> Show them on the open corners</label>
      </section>
      <section className="g-side-section">
        <h3>{rolls} roll{rolls === 1 ? '' : 's'}</h3>
        <Rolls bins={bins} />
        <span className="g-an-key"><i /> what the dice promise</span>
      </section>
      <section className="g-side-section">
        <h3>Where the cards came from</h3>
        <Cards players={state.players} income={incomeBreakdown(history.states, history.actions)} />
      </section>
    </div>
  )
}
