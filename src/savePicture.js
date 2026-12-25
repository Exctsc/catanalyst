// Saves a board on screen as a PNG. Everything in the svg is drawn with plain
// attributes, so a copy of it looks the same outside the page. Only the numbers need
// their typeface sent along, named colours their value, and pictures on the board their files: a picture can not load anything.
import numbers from './fonts/figtree-latin-wght-normal.woff2';

async function inside(url, type) {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return `data:${type};base64,${btoa(text)}`;
}
const typeface = async () => `@font-face{font-family:'Figtree Variable';font-weight:300 900;src:url(${await inside(numbers, 'font/woff2')}) format('woff2')}`;

const SCALE = 2; // twice the board's own size: sharp in a video or a post
const EDGE = 14; // some room around the outermost ports

export async function savePicture(svg, name) {
  const { x, y } = svg.viewBox.baseVal, width = svg.viewBox.baseVal.width + 2 * EDGE, height = svg.viewBox.baseVal.height + 2 * EDGE;
  const copy = svg.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('viewBox', `${x - EDGE} ${y - EDGE} ${width} ${height}`);
  copy.setAttribute('width', width * SCALE);
  copy.setAttribute('height', height * SCALE);
  copy.style.fontFamily = 'system-ui, sans-serif';
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = await typeface().catch(() => ''); // without it the numbers are plainer, no more
  copy.prepend(style);
  const pictures = [...copy.querySelectorAll('image[href$=".webp"]')], files = new Map();
  for (const p of pictures) if (!files.has(p.getAttribute('href'))) files.set(p.getAttribute('href'), await inside(p.getAttribute('href'), 'image/webp'));
  pictures.forEach(p => p.setAttribute('href', files.get(p.getAttribute('href'))));
  const colour = name => getComputedStyle(svg).getPropertyValue(name).trim(), text = new XMLSerializer().serializeToString(copy).replace(/var\((--g-[\w-]+)\)/g, (all, name) => colour(name));
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width * SCALE;
    canvas.height = height * SCALE;
    const pen = canvas.getContext('2d');
    pen.fillStyle = colour('--g-floor');
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${name}.png`;
    link.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
