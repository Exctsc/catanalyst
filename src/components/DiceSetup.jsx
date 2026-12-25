import { parseDiceScript, DICE_LABELS } from '../game/dice'
import Pills from './Pills'
import { LAND } from './land'
import { RestingDice } from './Dice'
import { Token } from './HexBoard'

// Thrown dice; all 36 combinations as a deck; a list of rolls to come.
const PICTURE = {
  random: <RestingDice die1={5} die2={3} />,
  balanced: <svg viewBox="0 0 88 40" aria-hidden="true">{[1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((n, i) => <g key={i} fill={i === 5 ? LAND.hills : LAND.mountains}><rect x={i * 8 + 0.6} y={39 - n * 6} width={6.8} height={n * 6} rx={2.6} /><rect x={i * 8 + 1.9} y={40.4 - n * 6} width={1.7} height={Math.max(2, n * 6 - 4)} rx={0.85} fill="#fff" opacity={0.45} /></g>)}</svg>,
  scripted: <svg viewBox="-52 -21 104 42" aria-hidden="true">{[6, 4, 9].map((n, i) => <g key={n} transform={`translate(${(i - 1) * 34},0)`}><Token cx={0} cy={0} number={n} /></g>)}</svg>,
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
