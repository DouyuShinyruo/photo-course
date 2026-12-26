// 局部实验室的蒙版权重和幅度。【重做 R21，docs/STAGES-2-6.md 11.3】
// 纯函数，不依赖 DOM，Node 里也能测（tests/widgets.test.js 的 R-21-01、R-21-02）。
// 坐标都是归一化的 0 到 1：x 向右，y 向下，原点在左上角。
//
// radialWeight(x, y, cx, cy, rx, ry, feather)   椭圆蒙版在 (x, y) 处的权重，0 到 1
//   d = hypot((x − cx) / rx, (y − cy) / ry)，是以椭圆半径为单位的距离
//   d ≤ 1（椭圆里和椭圆边上）权重 1；d ≥ 1 + feather 权重 0；中间是羽化带，从椭圆边缘往外平滑过渡到 0
// linearWeight(y, edge, feather, side)          线性蒙版在高度 y 处的权重，0 到 1
//   side 是 'above'（分界线以上受作用）或 'below'（分界线以下受作用）
//   以 edge 为中心、半宽 feather / 2 的带里平滑过渡；带外受作用的一侧是 1，另一侧是 0
// applyAmount(luma, amount, weight)             幅度按权重作用在亮度上：clamp(luma × 2^(amount × weight), 0, 1)
//   amount 的单位是挡：+1 挡亮度翻倍，−1 挡减半
//   幅度是 0 或权重是 0 时原样返回（乘 2 的 0 次方），不做任何别的处理

// 判“在椭圆边上”的容差：坐标的浮点误差不该决定边上的点算里还是算外
const EDGE = 1e-9;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 0 到 1 之间平滑过渡（smoothstep）：两头的变化慢，接上外面的 0 和 1 时不出现折角。 */
function fade(t) {
  const s = clamp01(t);
  return s * s * (3 - 2 * s);
}

/** 椭圆蒙版的权重。见文件头。 */
export function radialWeight(x, y, cx, cy, rx, ry, feather) {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  // 没有羽化时椭圆边上是 1 和 0 的分界，按“边上算里面”处理
  if (!(feather > 0)) return d <= 1 + EDGE ? 1 : 0;
  if (d <= 1 + EDGE) return 1;
  if (d >= 1 + feather) return 0;
  return 1 - fade((d - 1) / feather);
}

/** 线性蒙版的权重。见文件头。 */
export function linearWeight(y, edge, feather, side) {
  // belowW 是“分界线以下”这一侧的权重：带里从 0 过渡到 1
  const belowW = feather > 0 ? fade((y - edge) / feather + 0.5) : y >= edge - EDGE ? 1 : 0;
  return side === 'below' ? belowW : 1 - belowW;
}

/** 幅度按权重作用在亮度上。见文件头。 */
export function applyAmount(luma, amount, weight) {
  return clamp01(luma * Math.pow(2, amount * weight));
}
