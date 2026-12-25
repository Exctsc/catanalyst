import { parseDiceScript, DICE_LABELS } from '../game/dice'
import Pills from './Pills'
import { DicePair } from './WhatIf'

// Thrown dice; all 36 combinations as a deck; a list of rolls to come.
const PICTURE = {
  random: <DicePair dice={{ die1: 5, die2: 3 }} size={40} />,
  balanced: <svg viewBox="0 0 88 40" width={88} height={40} aria-hidden="true">{[1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((n, i) => <rect key={i} x={i * 8 + 0.8} y={39 - n * 6} width={6.4} height={n * 6} rx={1.4} fill={i === 4 || i === 6 ? '#d9705c' : '#c9bfb0'} />)}</svg>,
  scripted: <svg viewBox="0 0 88 40" width={88} height={40} aria-hidden="true">{[6, 4, 9].map((n, i) => <g key={n} transform={`translate(${15 + i * 29},20)`} opacity={1 - i * 0.2}><circle r={13} fill="#ece5da" /><text textAnchor="middle" dominantBaseline="central" fontSize={18} fontWeight={900} fill={n === 6 ? '#c8472f' : '#333d52'}>{n}</text></g>)}</svg>,
}
const SHORT = Object.entries(DICE_LABELS).map(([mode, label]) => { const [name, more] = label.replace(')', '').split(' ('); return [mode, name, more, PICTURE[mode]] })

// Dice mode picker for starting a game. `value` is { diceMode, script }.
export default function DiceSetup({ value, onChange }) {
  const parsed = parseDiceScript(value.script)
  return (
    <>
      <Pills label="Dice" choices={SHORT} value={value.diceMode} onChange={diceMode => onChange({ ...value, diceMode })} />
      {value.diceMode === 'scripted' && (
        <>
          <label className="g-field">Rolls
            <input
              type="text"
              value={value.script}
              placeholder="e.g. 6 8 3+4 12"
              onChange={e => onChange({ ...value, script: e.target.value })}
              aria-label="Scripted rolls"
            />
          </label>
          {typeof parsed === 'string'
            ? <ul className="g-errors"><li>{parsed}</li></ul>
            : <span className="g-dim">Totals or exact pairs (3+4). Random once the list runs out; editable mid-game.</span>}
        </>
      )}
    </>
  )
}
