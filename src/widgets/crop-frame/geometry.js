// 取景裁切器的几何计算。【重做 R15，docs/STAGES-2-6.md 11.3】
// 纯函数，不碰 DOM，Node 里也能测（tests/widgets.test.js 的 R-15-01 到 R-15-03）。
//
// 坐标都是归一化的：图的左上角是 (0, 0)，右下角是 (1, 1)。框写成 { x, y, w, h }，x、y 是左上角。
// 所有函数都不改传进来的对象，返回一个新的 { x, y, w, h }，结果一定在图里、边长不小于 MIN_SIZE。
//
//   MIN_SIZE                                      框的最小边长 0.05
//   clampRect(rect)                               把越界的框收回图里：先封住大小，再挪位置；太小的撑到最小边长
//   moveRect(rect, dx, dy)                        整体平移，再收回图里
//   resizeFromHandle(rect, handle, dx, dy, aspect)
//                                                 拖手柄缩放。handle 是 n s e w ne nw se sw 之一；
//                                                 dx、dy 是指针在图里的位移；aspect 是锁定的宽高比，null 或不合法表示不锁
//   thirdDistance(x, y)                           到最近的那个三分线交点的距离（横向、纵向里取大的）
//   validAspect(value)                            宽高比合法（0.05 到 20 之间的有限数）就返回它，否则 null
//   HANDLES                                       八个手柄的名字，单边在前、角在后

export const MIN_SIZE = 0.05;

export const HANDLES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

// 每个手柄管哪条竖边（e / w）和哪条横边（n / s）；null 表示这个方向不动
const AXES = {
  n: [null, 'n'],
  s: [null, 's'],
  e: ['e', null],
  w: ['w', null],
  ne: ['e', 'n'],
  nw: ['w', 'n'],
  se: ['e', 's'],
  sw: ['w', 's'],
};

const THIRDS = [1 / 3, 2 / 3];

const num = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** 宽高比要能让框放得进图里：宽、高都得在 MIN_SIZE 和 1 之间。 */
export function validAspect(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= MIN_SIZE && value <= 1 / MIN_SIZE ? value : null;
}

/** 把框收回图里。 */
export function clampRect(rect) {
  const w = Math.min(1, Math.max(MIN_SIZE, num(rect && rect.w, MIN_SIZE)));
  const h = Math.min(1, Math.max(MIN_SIZE, num(rect && rect.h, MIN_SIZE)));
  const x = Math.min(1 - w, Math.max(0, num(rect && rect.x)));
  const y = Math.min(1 - h, Math.max(0, num(rect && rect.y)));
  return { x, y, w, h };
}

/** 整体平移 (dx, dy)，再收回图里。 */
export function moveRect(rect, dx, dy) {
  const r = clampRect(rect);
  return clampRect({ x: r.x + num(dx), y: r.y + num(dy), w: r.w, h: r.h });
}

/**
 * 一条边拖了 d 之后落在哪。a 是不动的对边，s 是这条边相对对边的方向（1 在右边 / 下边，-1 在左边 / 上边）。
 * 框要在图里、边长不小于 MIN_SIZE；只有对边贴着图边、最小边长放不下时，才连对边一起挪。
 */
function moveEdge(moving, d, anchor, s) {
  const lo = s > 0 ? anchor + MIN_SIZE : 0;
  const hi = s > 0 ? 1 : anchor - MIN_SIZE;
  if (lo <= hi) return { moving: Math.min(hi, Math.max(lo, moving + d)), anchor };
  return s > 0 ? { moving: 1, anchor: 1 - MIN_SIZE } : { moving: 0, anchor: MIN_SIZE };
}

/** 不锁比例：横向、纵向各走各的。 */
function freeResize(r, hx, hy, dx, dy) {
  let left = r.x;
  let right = r.x + r.w;
  let top = r.y;
  let bottom = r.y + r.h;
  if (hx) {
    const e = moveEdge(hx === 'e' ? right : left, dx, hx === 'e' ? left : right, hx === 'e' ? 1 : -1);
    left = Math.min(e.moving, e.anchor);
    right = Math.max(e.moving, e.anchor);
  }
  if (hy) {
    const e = moveEdge(hy === 's' ? bottom : top, dy, hy === 's' ? top : bottom, hy === 's' ? 1 : -1);
    top = Math.min(e.moving, e.anchor);
    bottom = Math.max(e.moving, e.anchor);
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/**
 * 锁了比例：
 *   拖角：对角不动。横向、纵向各算一个能让指针跟手的尺寸，取让框更大的那个（往里拖时就是缩得更少的那个），
 *         这样指针越过对角时尺寸连续地收到 0，不会跳。
 *   拖单边：对边不动，另一个方向以原来的中心为准。
 * 尺寸定下来以后，超过图的地方按比例缩小去贴图边；最小边长放不下时退回 clampRect 挪一挪。
 */
function lockedResize(r, hx, hy, dx, dy, ratio) {
  const minW = Math.max(MIN_SIZE, MIN_SIZE * ratio);
  let width;
  let place;
  if (hx && hy) {
    const ax = hx === 'e' ? r.x : r.x + r.w;
    const ay = hy === 's' ? r.y : r.y + r.h;
    const sx = hx === 'e' ? 1 : -1;
    const sy = hy === 's' ? 1 : -1;
    const spanX = Math.max(0, sx * ((hx === 'e' ? r.x + r.w : r.x) + dx - ax));
    const spanY = Math.max(0, sy * ((hy === 's' ? r.y + r.h : r.y) + dy - ay));
    width = Math.max(spanX, spanY * ratio);
    place = (w) => ({ x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - w / ratio, spanX: sx > 0 ? 1 - ax : ax, spanY: sy > 0 ? 1 - ay : ay });
  } else if (hx) {
    const ax = hx === 'e' ? r.x : r.x + r.w;
    const sx = hx === 'e' ? 1 : -1;
    const cy = r.y + r.h / 2;
    width = Math.max(0, sx * ((hx === 'e' ? r.x + r.w : r.x) + dx - ax));
    place = (w) => ({ x: sx > 0 ? ax : ax - w, y: cy - w / ratio / 2, spanX: sx > 0 ? 1 - ax : ax, spanY: 2 * Math.min(cy, 1 - cy) });
  } else {
    const ay = hy === 's' ? r.y : r.y + r.h;
    const sy = hy === 's' ? 1 : -1;
    const cx = r.x + r.w / 2;
    width = Math.max(0, sy * ((hy === 's' ? r.y + r.h : r.y) + dy - ay)) * ratio;
    place = (w) => ({ x: cx - w / 2, y: sy > 0 ? ay : ay - w / ratio, spanX: 2 * Math.min(cx, 1 - cx), spanY: sy > 0 ? 1 - ay : ay });
  }
  // 这个位置放得下的最大宽度：横向受 spanX 限制，纵向折成宽度是 spanY × ratio
  const probe = place(0);
  const maxW = Math.max(0, Math.min(probe.spanX, probe.spanY * ratio, 1, ratio));
  const w = Math.min(Math.max(width, minW), Math.max(maxW, minW));
  const { spanX, spanY, ...at } = place(w);
  return clampRect({ ...at, w, h: w / ratio });
}

/** 拖手柄缩放。见文件头。不认识的手柄名原样收回图里。 */
export function resizeFromHandle(rect, handle, dx, dy, aspect) {
  const axes = Object.prototype.hasOwnProperty.call(AXES, handle) ? AXES[handle] : null;
  if (!axes) return clampRect(rect);
  const r = clampRect(rect);
  const ratio = validAspect(aspect);
  return ratio ? lockedResize(r, axes[0], axes[1], num(dx), num(dy), ratio) : freeResize(r, axes[0], axes[1], num(dx), num(dy));
}

/** 到四个三分线交点里最近一个的距离：横向、纵向的差里取大的那个。正好在交点上是 0。 */
export function thirdDistance(x, y) {
  const px = num(x, NaN);
  const py = num(y, NaN);
  let best = Infinity;
  for (const tx of THIRDS) {
    for (const ty of THIRDS) best = Math.min(best, Math.max(Math.abs(px - tx), Math.abs(py - ty)));
  }
  return best;
}
