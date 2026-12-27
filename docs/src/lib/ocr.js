/** Reads text from screenshots on the device. The picture is never uploaded. */
const FILES = new URL('../../vendor/ocr/', import.meta.url).href;
let worker = null;
let report = () => {};

async function start() {
  const { default: Tesseract } = await import(`${FILES}tesseract.esm.min.js`);
  return Tesseract.createWorker(['eng', 'fin'], 1, {
    workerPath: `${FILES}worker.min.js`, corePath: `${FILES}tesseract-core-simd-lstm.wasm.js`, langPath: FILES.replace(/\/$/, ''),
    workerBlobURL: false, logger: (m) => m.status === 'recognizing text' && report(m.progress),
  });
}

/** Screens wrap long lines. Join a line to the one before when that one ran to the edge. */
export function joinWrapped(text) {
  const lines = text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim());
  const width = Math.max(0, ...lines.map((l) => l.length));
  const out = [];
  let previous = '';
  for (const l of lines) {
    const starts = /^(?:[-–•*·]|\d|[¼½¾⅓⅔]|step\b|ingredients|method|instructions|ainekset|ohje)/i.test(l);
    if (out.length && l && previous && !starts && previous.length > Math.max(24, width * 0.7) && !/[.:!?]$/.test(previous)) out[out.length - 1] += ` ${l}`;
    else out.push(l);
    previous = l;
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** @param {Blob[]} images @param {(share: number) => void} onProgress 0 to 1 */
export async function readImages(images, onProgress = () => {}) {
  worker ??= start().catch((e) => { worker = null; throw e; });
  const w = await worker;
  const texts = [];
  for (const [i, image] of images.entries()) {
    report = (p) => onProgress((i + p) / images.length);
    const { data } = await w.recognize(image);
    texts.push(joinWrapped(data.text));
  }
  return texts.join('\n');
}
