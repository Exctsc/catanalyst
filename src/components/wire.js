// Carries the corner from the board to the panel without drawing the whole screen again.
export function cornerWire() {
  let hear = () => {}
  return { tell: vertex => hear(vertex), listen: f => { hear = f; return () => { hear = () => {} } } }
}
