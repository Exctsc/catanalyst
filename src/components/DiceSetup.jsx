import { parseDiceScript, DICE_LABELS } from '../game/dice'
import Pills from './Pills'

const SHORT = Object.entries(DICE_LABELS).map(([mode, label]) => { const [name, more] = label.replace(')', '').split(' ('); return [mode, name, more] })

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
