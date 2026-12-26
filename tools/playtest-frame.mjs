// 画面引擎的性能检查和截图导出。不依赖浏览器，直接在 Node 里跑画面引擎。
// 用法：node tools/playtest-frame.mjs      截图存到 tools/screenshots/frame/
// 验收：性能检查通过（见下面的阈值）；截图自己打开看一眼，曝光、景深、运动模糊的方向对不对。
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFrameEngine } from '../src/sim/frame.js';
import { encodePng } from './png.mjs';
import { makeSynth, ev100For } from './synth-scene.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'screenshots', 'frame');
const TARGET_MS = 40; // 目标：缓存热了以后每次 render 不超过这个时间
const LIMIT_MS = 120; // 超过这个时间算不通过
const W = 480;
const H = 320;

const fmt = (x) => x.toFixed(1).padStart(6);

try {
  // 一组覆盖各种情况的画面
  const shots = [
    { name: '01-neutral', opts: { pattern: 'gradient', depth: 'half', nearM: 2, farM: 60, focalLength: 50, focusDistanceM: 2, moving: { speedPxPerSec: 160 } }, set: [5.6, 1 / 60, 100], render: { time: 0.3, support: 'steady' } },
    { name: '02-over-2ev', opts: { ev100Offset: 2 }, set: [5.6, 1 / 60, 100], render: {} },
    { name: '03-under-2ev', opts: { ev100Offset: -2 }, set: [5.6, 1 / 60, 100], render: {} },
    { name: '04-dof-wide', opts: { pattern: 'gradient', depth: 'half', nearM: 2, farM: 60, focalLength: 50, focusDistanceM: 2 }, set: [4, 1 / 125, 100], render: { support: 'steady' } },
    { name: '05-dof-narrow', opts: { pattern: 'gradient', depth: 'half', nearM: 2, farM: 60, focalLength: 50, focusDistanceM: 2 }, set: [22, 1 / 8, 100], render: { support: 'steady' } },
    { name: '06-motion-fast', opts: { moving: { speedPxPerSec: 160 } }, set: [5.6, 1 / 1000, 800], render: { time: 0.3, support: 'steady' } },
    { name: '07-motion-slow', opts: { moving: { speedPxPerSec: 160 } }, set: [5.6, 1 / 8, 100], render: { time: 0.3, support: 'steady' } },
    { name: '08-shake', opts: { pattern: 'stripes', focalLength: 120 }, set: [4, 1, 100], render: { support: 'handheld' } },
    { name: '09-noise-iso6400', opts: {}, set: [5.6, 1 / 60, 6400], render: { seed: 5 } },
  ];
  mkdirSync(OUT, { recursive: true });
  const lines = [];
  for (const s of shots) {
    const [aperture, shutter, iso] = s.set;
    const { scene, assets } = makeSynth({ ...s.opts, width: W, height: H, ev100: ev100For(aperture, shutter, iso) + (s.opts.ev100Offset || 0) });
    const eng = createFrameEngine(scene, assets, { width: W, height: H });
    const t0 = performance.now();
    const out = eng.render({ resolved: { aperture, shutter, iso }, seed: 1, ...s.render });
    const first = performance.now() - t0;
    writeFileSync(path.join(OUT, `${s.name}.png`), encodePng(out.data));
    const f = out.frame;
    lines.push(
      `${s.name.padEnd(16)} 首帧 ${fmt(first)} ms  模糊 远${f.blurPx.far.toFixed(1)}/背${f.blurPx.background.toFixed(1)}  抖动 ${f.shakePx.toFixed(1)}  运动 ${f.motionPx.toFixed(2)}  裁切 高${(out.stats.clippedHigh * 100).toFixed(0)}% 低${(out.stats.clippedLow * 100).toFixed(0)}%`,
    );
    eng.dispose();
  }
  console.log(lines.join('\n'));

  // 性能：带深度图的场景，缓存热了以后连续渲染取中位数
  const { scene, assets } = makeSynth({ width: W, height: H, pattern: 'gradient', depth: 'box', slices: 6, moving: { speedPxPerSec: 120 } });
  const eng = createFrameEngine(scene, assets, { width: W, height: H });
  const render = (i) => eng.render({ resolved: { aperture: 4, shutter: 1 / 60, iso: 400 }, time: i * 0.1, support: 'handheld' });
  for (let i = 0; i < 6; i++) render(i);
  const times = [];
  for (let i = 0; i < 20; i++) {
    const t0 = performance.now();
    render(i);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const median = times[times.length >> 1];
  eng.dispose();
  console.log(`\n性能：480×320、6 个切片、含运动主体和手持抖动，每次 render 中位数 ${median.toFixed(1)} ms（目标 ≤ ${TARGET_MS} ms，上限 ${LIMIT_MS} ms）`);
  console.log(`截图已导出到 ${path.relative(process.cwd(), OUT)}`);
  if (median > LIMIT_MS) {
    console.error('不通过：太慢了。');
    process.exit(1);
  }
  if (median > TARGET_MS) console.warn(`警告：超过目标 ${TARGET_MS} ms，但还在上限内。`);
} catch (err) {
  console.error(`画面引擎检查没跑起来：${err.message}`);
  console.error('如果是 NOT_IMPLEMENTED，说明任务 T06 还没做。');
  process.exit(1);
}
