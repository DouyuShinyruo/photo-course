// 时间线画廊的纯计算。【重做 R16，docs/STAGES-2-6.md 11.3】不碰 DOM，Node 里也能测（tests/widgets.test.js R-16-01）。
//
// orderItems(items) → [条目]
//   按 year 从小到大排，同年的保持原来的先后。返回新数组，不改传进来的数组。
//   year 不是数字的条目（没写、写成了文字、是 NaN）排不出先后，不返回：它们在轴上没有位置。
//   items 不是数组：返回 []。
//
// stepIndex(index, delta, total) → 数字 | null
//   从 index 往后（delta 为正）或往前（delta 为负）走 |delta| 步，两头停住：最小 0，最大 total − 1。
//   一个条目都没有（total 不大于 0）：返回 null，位置保持 null。

/** 年份是数字的条目才能排。 */
const hasYear = (item) => !!item && typeof item === 'object' && Number.isFinite(item.year);

/** 按年份排好，同年的保持原顺序。见文件头。 */
export function orderItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item, order) => ({ item, order }))
    .filter((e) => hasYear(e.item))
    // 年份相同再比原来的序号：不依赖 sort 的稳定性
    .sort((a, b) => a.item.year - b.item.year || a.order - b.order)
    .map((e) => e.item);
}

/** 前后移动，两头停住。见文件头。 */
export function stepIndex(index, delta, total) {
  const n = Number.isFinite(total) ? Math.trunc(total) : 0;
  if (n <= 0) return null;
  const from = Number.isFinite(index) ? Math.trunc(index) : 0;
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return Math.min(Math.max(from + step, 0), n - 1);
}
