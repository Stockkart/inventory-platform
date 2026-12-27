/**
 * Runs in the hidden print window: draws a PDF's pages as pictures at the printer's resolution,
 * because Electron does not reliably print a PDF from its own viewer.
 */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';

// No worker file to load: pdf.js runs it on this thread.
(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;

const MM_PER_PT = 25.4 / 72;
/** Narrower than this is a receipt roll, printed by a 203 dpi thermal head (8 dots per mm). */
const ROLL_MAX_MM = 100;
const ROLL_DPI = 203.2;
const SHEET_DPI = 300;

/** A thermal head prints a dot or nothing, so grey edges come out broken. */
function toBlackAndWhite(context: CanvasRenderingContext2D, width: number, height: number) {
  const image = context.getImageData(0, 0, width, height);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const light = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    px[i] = px[i + 1] = px[i + 2] = light < 170 ? 0 : 255;
  }
  context.putImageData(image, 0, 0);
}

/** The canvas without its blank top and bottom rows, keeping 1 mm of white. */
function trimBlankRows(canvas: HTMLCanvasElement, dpi: number): HTMLCanvasElement {
  const px = (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(
    0,
    0,
    canvas.width,
    canvas.height,
  ).data;
  const inked = (row: number) => {
    for (let i = row * canvas.width * 4, end = i + canvas.width * 4; i < end; i += 4) {
      if (px[i] < 200) return true;
    }
    return false;
  };
  let top = 0;
  while (top < canvas.height && !inked(top)) top++;
  if (top === canvas.height) return canvas;
  let bottom = canvas.height - 1;
  while (!inked(bottom)) bottom--;
  const pad = Math.round(dpi / 25.4);
  top = Math.max(0, top - pad);
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = Math.min(canvas.height, bottom + pad + 1) - top;
  (out.getContext('2d') as CanvasRenderingContext2D).drawImage(canvas, 0, -top);
  return out;
}

/** Replaces this page with the PDF's pages and returns the paper size they need. */
async function showPdf(base64: string) {
  const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const doc = await pdfjs.getDocument({ data }).promise;
  const size = { widthMm: 0, heightMm: 0 };
  const images: { src: string; widthMm: number }[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    size.widthMm = base.width * MM_PER_PT;
    size.heightMm = base.height * MM_PER_PT;
    const roll = size.widthMm < ROLL_MAX_MM;
    const dpi = roll ? ROLL_DPI : SHEET_DPI;
    const viewport = page.getViewport({ scale: dpi / 72 });
    let canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    await page.render({ canvasContext: context, viewport }).promise;
    if (roll) toBlackAndWhite(context, canvas.width, canvas.height);
    const widthMm = (canvas.width / dpi) * 25.4;
    if (roll && doc.numPages === 1) {
      canvas = trimBlankRows(canvas, dpi);
      size.heightMm = (canvas.height / dpi) * 25.4 + 0.5;
    }
    images.push({ src: canvas.toDataURL('image/png'), widthMm });
  }
  // A hair shorter than the page, so rounding never spills onto a second sheet.
  document.head.innerHTML += `<style>@page{size:${size.widthMm}mm ${size.heightMm}mm;margin:0}
    html,body{margin:0;padding:0}.sheet{height:${size.heightMm - 0.3}mm;overflow:hidden}
    img{display:block;image-rendering:pixelated}</style>`;
  document.body.innerHTML = images
    .map((i) => `<div class="sheet"><img src="${i.src}" style="width:${i.widthMm}mm"></div>`)
    .join('');
  await Promise.all(Array.from(document.images, (img) => img.decode()));
  return size;
}

(window as unknown as { showPdf: typeof showPdf }).showPdf = showPdf;
