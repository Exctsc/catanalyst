// One of a few: pressed, not pulled out of a list. `choices`: [[value, name, what it means]].
export default function Pills({ label, choices, value, onChange }) {
  const more = choices.find(([v]) => v === value)?.[2]
  return (
    <div className="g-pills" role="group" aria-label={label}>
      <b>{label}</b>
      <span>
        {choices.map(([v, name]) => <button key={name} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}
      </span>
      {more && <small>{more}</small>}
    </div>
  )
}
