// Saves a board on screen as a PNG. Everything in the svg is drawn with plain
// attributes, so a copy of it looks the same outside the page.
const SCALE = 2; // twice the board's own size: sharp in a video or a post
const EDGE = 14; // some sea around the outermost ports

export async function savePicture(svg, name) {
  const { x, y } = svg.viewBox.baseVal, width = svg.viewBox.baseVal.width + 2 * EDGE, height = svg.viewBox.baseVal.height + 2 * EDGE;
  const copy = svg.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('viewBox', `${x - EDGE} ${y - EDGE} ${width} ${height}`);
  copy.setAttribute('width', width * SCALE);
  copy.setAttribute('height', height * SCALE);
  copy.style.fontFamily = 'system-ui, sans-serif';
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width * SCALE;
    canvas.height = height * SCALE;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#2f6fa6'; // the sea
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
