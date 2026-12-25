// Numbers as outlines, so that they look the same everywhere. `glyphs`: { font: { cap, ch: { '1': [path, advance] } } } in a 1000 em.
export const numbersFrom = glyphs => (font, text, x, y, size, fill) => {
  const { cap, ch } = glyphs[font], k = size / cap, list = [...String(text)].map(c => ch[c]), step = 0.97; // set a little tight
  const wide = list.reduce((s, [, a]) => s + a * step, 0) + list.at(-1)[1] * (1 - step);
  let at = 0;
  return `<g transform="translate(${(x - (wide * k) / 2).toFixed(2)},${(y + size / 2).toFixed(2)}) scale(${k.toFixed(5)})" fill="${fill}">${list.map(([d, a]) => { const s = `<path transform="translate(${at.toFixed(1)},0)" d="${d}"/>`; at += a * step; return s; }).join('')}</g>`;
};
