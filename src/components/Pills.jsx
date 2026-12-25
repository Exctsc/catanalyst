// One of a few: pressed, not pulled out of a list. `choices`: [[value, name, what it means, a picture]].
// With pictures every choice is a tile.
export default function Pills({ label, choices, value, onChange }) {
  const more = choices.find(([v]) => v === value)?.[2], tiles = choices.some(c => c[3])
  return (
    <div className={`g-pills${tiles ? ' g-pills-tiles' : ''}`} role="group" aria-label={label}>
      <b>{label}</b>
      <span>
        {choices.map(([v, name, , picture]) => <button key={name} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{picture}{name}</button>)}
      </span>
      {more && !tiles && <small>{more}</small>}
    </div>
  )
}
