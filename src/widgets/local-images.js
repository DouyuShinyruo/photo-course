// 学员自己的照片。【重做 R08，docs/STAGES-2-6.md 4.4】D-49
// 只存在于本页面的内存里：不上传、不写盘、不进仓库。刷新页面就没了，
// 所以组件只把“保留了哪些文件、排成什么顺序”用文件名存草稿（persist.js），下次导入同名文件时恢复。
//
//   pickImages() → Promise<条目数组>    弹出文件选择框（可多选，只收 image/*）；用户取消返回 []
//   addImageFile(file) → Promise<条目>  往内存里加一个 File（调试台和测试用）
//   addImageBlob(name, blob) → 同上     用一段二进制加文件名加（调试台和测试用）
//   listImages() → [条目]               本页面导入过的全部条目，按导入先后
//   getImage(id) → 条目 | null
//   srcFor(src, ctx) → 地址 | null      所有要显示图片的组件统一用它解析地址：
//                                       'local:<id>' 开头 → 本地条目的缩略图地址；否则 → ctx.assetUrl(src)
//   forgetImages()                      释放全部（“清空”按钮和测试用）
//   条目：{ id: 'local-1', name, url, thumb, width, height }
//     url   原图的 object URL（导出联系表时用）
//     thumb 长边 360 像素的 JPEG 缩略图的 object URL（页面上显示用，省内存）
//   读不出来的文件跳过，不抛错。

const THUMB = 360;

const images = new Map();
let counter = 0;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片读不出来'));
    img.src = src;
  });
}

async function thumbOf(img) {
  const scale = Math.min(1, THUMB / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  return URL.createObjectURL(blob);
}

/** 加一条。任何一步失败都返回 null（文件不是图片、浏览器画不了）。 */
export async function addImageBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const entry = {
      id: `local-${++counter}`,
      name: String(name || '照片'),
      url,
      thumb: await thumbOf(img),
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
    images.set(entry.id, entry);
    return entry;
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

export const addImageFile = (file) => addImageBlob(file.name, file);

export function pickImages() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    input.addEventListener('change', async () => {
      const files = [...(input.files || [])];
      const entries = await Promise.all(files.map(addImageFile));
      finish(entries.filter(Boolean));
    });
    input.addEventListener('cancel', () => finish([]));
    input.click();
  });
}

export const listImages = () => [...images.values()];

export const getImage = (id) => images.get(id) || null;

export function srcFor(src, ctx) {
  if (typeof src !== 'string' || !src) return null;
  if (src.startsWith('local:')) {
    const entry = images.get(src.slice(6));
    return entry ? entry.thumb : null;
  }
  return ctx && typeof ctx.assetUrl === 'function' ? ctx.assetUrl(src) : src;
}

export function forgetImages() {
  for (const entry of images.values()) {
    URL.revokeObjectURL(entry.url);
    URL.revokeObjectURL(entry.thumb);
  }
  images.clear();
}
