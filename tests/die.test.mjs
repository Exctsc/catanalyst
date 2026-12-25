// The dice as they lie on the table: what was rolled is on top, as with real dice.
import { TURNS, LIE, inSight } from '../src/components/die.js';

let passed = 0, failed = 0;
const check = (name, ok, got) => { if (ok) { passed++; console.log(`PASS ${name}`); } else { failed++; console.log(`FAIL ${name}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); } };

// CSS turns, by hand: y points down, the front of a die looks along +z.
const rad = d => (d * Math.PI) / 180;
const turnX = (d, [x, y, z]) => [x, y * Math.cos(rad(d)) - z * Math.sin(rad(d)), y * Math.sin(rad(d)) + z * Math.cos(rad(d))];
const turnY = (d, [x, y, z]) => [x * Math.cos(rad(d)) + z * Math.sin(rad(d)), y, -x * Math.sin(rad(d)) + z * Math.cos(rad(d))];
const normal = n => turnX(TURNS[n][0], turnY(TURNS[n][1], [0, 0, 1]));
const lying = (value, n) => { const [x, y] = LIE[value]; return turnX(x, turnY(y, normal(n))); };
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

for (const n of [1, 2, 3, 4, 5, 6]) {
  check(`a rolled ${n} lies with the ${n} on top`, near(lying(n, n), [0, -1, 0]), lying(n, n));
  check(`the ${7 - n} is under it`, near(lying(n, 7 - n), [0, 1, 0]), lying(n, 7 - n));
}
check('opposite faces add up to seven', [1, 2, 3].every(n => near(normal(n), normal(7 - n).map(v => -v))));

for (const [high, round] of [[58, 18], [58, -14]]) for (const n of [1, 2, 3, 4, 5, 6]) {
  // Seen from `high` degrees above the table, turned `round` degrees.
  const seen = [1, 2, 3, 4, 5, 6].map(m => [m, turnX(-high, turnY(round, lying(n, m)))[2]]).filter(([, z]) => z > 0.01).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  check(`rolled ${n}, turned ${round}: three faces in sight, the top one the plainest`, seen.length === 3 && seen[0] === n, seen);
  check(`rolled ${n}, turned ${round}: inSight names those three`, String([...inSight(n, high, round)].sort()) === String([...seen].sort()), inSight(n, high, round));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
