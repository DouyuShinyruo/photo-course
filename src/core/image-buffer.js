// 浏览器里图片和像素缓冲之间的转换。纯计算模块（src/sim）不许 import 这个文件。

const sizeOf = (source) => [
  source.naturalWidth || source.videoWidth || source.width,
  source.naturalHeight || source.videoHeight || source.height,
];

/** <img>、<canvas>、ImageBitmap → { data: Uint8ClampedArray, width, height }（RGBA）。 */
export function bufferFromImage(source) {
  const [w, h] = sizeOf(source);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  return { data: new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data), width: w, height: h };
}

/** 灰度的深度图 → { data: Uint8Array, width, height }：每个像素取红通道。 */
export function depthBufferFromImage(source) {
  const b = bufferFromImage(source);
  const out = new Uint8Array(b.width * b.height);
  for (let i = 0; i < out.length; i++) out[i] = b.data[i * 4];
  return { data: out, width: b.width, height: b.height };
}

/** 加载一张图，失败时 reject。 */
export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败: ' + url));
    img.src = url;
  });
}

/** 把画面引擎的输出（{ data, width, height }）画到 canvas 上。 */
export function drawToCanvas(canvas, frame) {
  if (canvas.width !== frame.width || canvas.height !== frame.height) {
    canvas.width = frame.width;
    canvas.height = frame.height;
  }
  canvas.getContext('2d').putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
}
