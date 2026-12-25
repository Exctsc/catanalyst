// How a die is put together and how it lies, in CSS turns [round x, round y] in degrees. No JSX, so the tests can read it.
// Its faces, from the one that looks at you: 1 in front, 6 behind, 2 on top, 5 under it, 3 and 4 at the sides.
export const TURNS = { 1: [0, 0], 6: [0, 180], 3: [0, 90], 4: [0, -90], 2: [90, 0], 5: [-90, 0] };
// The whole die, turned so that this number is on top: as at a real table, that is the one that counts.
export const LIE = { 1: [90, 0], 6: [90, 180], 3: [90, -90], 4: [90, 90], 2: [0, 0], 5: [180, 0] };

const rad = d => (d * Math.PI) / 180;
const roundX = (d, [x, y, z]) => [x, y * Math.cos(rad(d)) - z * Math.sin(rad(d)), y * Math.sin(rad(d)) + z * Math.cos(rad(d))];
const roundY = (d, [x, y, z]) => [x * Math.cos(rad(d)) + z * Math.sin(rad(d)), y, z * Math.cos(rad(d)) - x * Math.sin(rad(d))];

// The faces you see of a die that lies there, from `high` degrees above the table and turned `round` degrees.
export function inSight(value, high, round) {
  return [1, 2, 3, 4, 5, 6].filter(n => {
    const face = roundX(TURNS[n][0], roundY(TURNS[n][1], [0, 0, 1])), lying = roundX(LIE[value][0], roundY(LIE[value][1], face));
    return roundX(-high, roundY(round, lying))[2] > 0.01;
  });
}
