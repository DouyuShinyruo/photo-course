# 工作日志

只追加，不改写。每个任务一段。

## 2026-12-25 · 第 0 波 · 执行者：主会话

改动：建了整个项目骨架。曝光数学（`src/sim/exposure.js`）和镜头数学（`src/sim/lens.js`）完整实现；五个模拟模块写好契约和桩；应用外壳、小测组件、样例课文、测试、工具、调试页。

验证：`npm run verify:base` 通过（50 条测试、素材检查、22 项试玩检查）。

备注：

- 用参考实现验证契约测试时修正了这些判题标准和契约：
  - `camera.js`：M 挡自动 ISO 的增益公式里 ec 的符号写反了；补了 P 挡越界判定、P 挡拨盘到头的规则、自动 ISO 在“光太多”时不抬 ISO、`meterStops` 不钳范围。
  - `tests/camera.test.js`：T02-27 的期望值算错（−8 应为约 −14.7）；T02-10 用了“一次转 4 格”，和 T02-30 矛盾，拆成 T02-10b。
  - `tests/histogram.test.js`：T04-02 对“通道全 0”的期望写反了。
  - `tests/metrics.test.js`：T05-08 里 deepFocus 的例子用错了阈值。
  - `scene-model.js`：`depthSlices` 的深度参数明确为 `Uint8Array`；测光的圆为空时取最近像素；切片的首尾两段锚在 0 和 255（原来最近处的主体会被多算模糊）。
  - `histogram.js`：写明分位数、中位数、边缘跳过的定义。
  - `frame.js`：从“依赖 Canvas、靠试玩脚本验收”改成纯计算契约，配 `tests/frame.test.js`。
- 地基参数改了两处：读出噪声底 0.01 → 0.003（D-04）；快门刻度从标称值改成精确 1/3 挡（D-06）。
- 补验证：无头 Edge 159 里 Canvas 2D 正常（渐变、模糊滤镜、逐像素写入读回）。
- 改正：T09 找按键的图，按主计划 8.2 改成“私有截图 + 仓库示意图，可替换”，之前手册里误写成“不能用说明书截图”。

## 2026-12-26 · 规则变更：说明书截图可以进仓库 · 执行者：主会话

改动：用户决定“说明书截图可以本机使用，放进仓库，教具做成图片可替换”。新增 `assets/manual/`；资源清单新增 `manual` 类（不受 CC 许可规则约束，只能放在 `manual/` 下）；`schema.js`、`check-assets.mjs`、`tests/data.test.js`、执行手册（规则 7、8，D-25，T09，附录 B）、交接文件、主计划 8.2 / 12.2 / 14 / 15 同步更新。`assets/private/` 现在只放用户自己的照片。

验证：`npm run test:core` 50/50；`npm run check` 通过。
- 已知：T02-30 和 T05-15 在桩阶段会假通过。
- 没做：图片素材和深度估计的可行性探测。

## 2026-12-26 · T01 仓库基线 · 执行者：主会话

改动：新建 `LICENSE`（从 polyformproject.org/licenses/noncommercial/1.0.0.txt 下载的官方纯文本，131 行，未改字）、新建 `CREDITS.md`（表头：图片 | 作者 | 来源 | 许可 | 用在哪，图片待 T07 追加）。

验证：`npm run verify:base` 通过（50 条测试、素材检查、22 项试玩）。

备注：未建 git 仓库、未提交（按用户决定）。

## 2026-12-26 · T02 相机状态机 · 执行者：flash-worker

改动：`src/sim/camera.js` 函数体（文件头、导出常量、签名未动；删掉 `const TODO`，在头部加入对 profiles/exposure 的 import）。

验证：`node --test tests/camera.test.js` → 32/32；`grep -c NOT_IMPLEMENTED src/sim/camera.js` → 0；`npm run test:core` → 50/50。

备注：三处契约未明说的取舍：P 挡柔性程序范围用当前 ISO 与补偿算 evTarget；P 挡自动 ISO 的“最小快门速度”按叠加柔性程序后的快门判断；M 挡自动 ISO 越界按半步规则（D-10）。全部不修改传入对象。

## 2026-12-26 · T03 场景模型 · 执行者：flash-worker

改动：`src/sim/scene-model.js` 函数体（文件头、METER、签名未动；删掉 `const TODO`；内置了 sRGB 查表和测光私有帮手，未扩 import）。

验证：`node --test tests/scene-model.test.js` → 13/13；`grep -c NOT_IMPLEMENTED src/sim/scene-model.js` → 0；`npm run test:core` → 50/50。

备注：validateScene 在契约外另要求 `depthRangeM` 两项 > 0（否则 depthToMeters 会出 NaN）；测光圆为空时退回最近像素；highlight 用二分找第 k 大值再求平均，不建逐像素数组。

## 2026-12-26 · T05 任务判定 · 执行者：flash-worker

改动：`src/sim/metrics.js` 函数体（文件头、CONDITION_DEFAULTS、签名未动；删掉 `const TODO`）。

验证：`node --test tests/metrics.test.js` → 15/15；`grep -c NOT_IMPLEMENTED src/sim/metrics.js` → 0；`npm run test:core` → 50/50。

备注：`luma` 的 min/max 写成可选端点（测试 T05-05 只给 min）；`light.minStops` 无默认值，缺了抛错；`settings` 的 value/target 只带写到的项。

## 2026-12-26 · T08 对比选择器 ab-choice · 执行者：flash-worker

改动：新建 `src/widgets/ab-choice.js`；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加 3 条场景（三组全选对、图片缺失时用占位框、选错时揭示答案）。

验证：`npm run test:ui` 通过（含本组件 3 条场景）；截图：ab-choice-picked.png、ab-choice-all-correct.png、ab-choice-missing-image.png、ab-choice-missing-summary.png、ab-choice-wrong-pick.png。

备注：图片存在性按任务卡用 ctx.manifest 判断（调试台 manifest 为 []，所以调试场景显示占位框）；样式注入放在 mount() 里，不在模块顶层（顶层碰 document 会让 Node 里 import 总入口的 test:core 崩）。空 pairs 显示“这一课没有对比图”。

## 2026-12-26 · T09 找按键 hotspot · 执行者：flash-worker（截图与登记由主会话准备）

改动：新建 `src/widgets/hotspot.js`；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加 3 条场景（正常流程背面按键、图片加载不到、全部找到后再点已找到的热区）；`assets/manual/z5ii-top.png`、`assets/manual/z5ii-back.png` 及 manifest 两条 manual 登记（主会话）。

验证：`npm run test:ui` 通过（含本组件 3 条场景）；截图：hotspot-all-found.png、hotspot-missing-image.png、hotspot-found-again.png。

备注：说明书截图直接取自 Z5II 中文参考指南“照相机机身”页的官方插图（643×355 / 643×363）；x/y 按图宽高归一化，r 归一化到图宽。场景 2 用 `manifest.json`（存在但不是图片）触发 img error 走占位框，避免 404 被试玩脚本记为页面错误。图片路径只来自 config，代码里不写文件名。未核的 top 图两个坐标（模式拨盘 0.585,0.52、快门 0.715,0.22）写课文时再核。

## 2026-12-26 · T10 设置清单 checklist · 执行者：flash-worker

改动：新建 `src/widgets/checklist.js`；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加 4 条场景（逐项勾选到全部完成、收起再展开勾选还在、全勾后再取消一项、空清单）。

验证：`npm run test:ui` 通过（含本组件 4 条场景）；截图：checklist-all-done.png、checklist-reopened.png、checklist-recheck-done.png、checklist-empty.png。

备注：勾选唯一真相在 ctx.store（每次 render 从 store 重建 DOM）；harness 不支持 remount，用“收起清单/展开清单”整表重建来验证恢复；带 url 的项显示“看说明”新标签页打开；每次全勾都报 markResult；空清单 done=false、不报。

## 2026-12-26 · T13 等效曝光滑轨 stops-slider · 执行者：flash-worker

改动：新建 `src/widgets/stops-slider.js`（含可在 Node 测的 createStopsModel）；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加 3 条场景（光圈收一挡快门慢一挡亮度不变、快门一路放慢补偿全部到头、只开放 ISO 由光圈补偿）。

验证：`npm run test:ui` 通过（含本组件 3 条场景）；截图：stops-slider-aperture-one-stop.png、stops-slider-limit-reached.png、stops-slider-iso-compensated.png。

备注：初亮度按“初始设定正确曝光”推场景 EV（初始 ISO 100 时为 0）；“+”= 刻度数值变大（光圈收小、快门放慢、ISO 提高）；补偿顺序：拖光圈→快门、ISO，拖快门→光圈、ISO，拖 ISO→光圈、快门；补偿到头或补不回来就整步回退并显示“到头了”，亮度仍锁定；getState 的 aperture/shutter/iso 为刻度数值、brightnessStops 取 snapToThird、locked 按 ±1/6 挡。

## 2026-12-26 · T12 水桶演示 bucket-demo · 执行者：flash-worker

改动：新建 `src/widgets/bucket-demo.js`；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加 4 条场景（改光圈和快门进光量与亮度跟着变、ISO 翻倍只改亮度不改进光量、光圈到头停住不会绕回、亮度顶到桶沿溢出掉到桶底见底）。

验证：`npm run test:ui` → 44/44 通过（含本组件 4 条场景）；截图：bucket-demo-main.png、bucket-demo-iso-double.png、bucket-demo-aperture-ends.png、bucket-demo-overflow.png。

备注：初始设定当作正确曝光推场景 EV（初始进光量、亮度都是 0）；“+”按钮表示进光更多 / 更亮（光圈开大、快门放慢、ISO 提高）；桶沿 +2.5 挡，桶底 −shadowStopsForIso(iso)；getState 的 aperture/shutter/iso 为刻度数值，lightStops/brightnessStops 取 snapToThird，noiseSigma 保留 4 位小数；控件到头时按钮 disabled 不绕回；第一次操作前水面动画暂停。
另：读数“噪点 x%”用的是契约公式的绝对 σ（以初始正确曝光的中灰为 1），所以固定 ISO 收光圈时该读数会变小；这是契约行为，若以后要改成相对噪声需主会话先改约定。

## 2026-12-26 · T07 第一批场景素材（含探路） · 执行者：主会话

改动：`assets/scenes/` 五套底图 + 深度图 + 一份 `street-noon-sprite.png` + 五份场景清单；`assets/manifest.json` 登记 11 条；`CREDITS.md` 追加 11 行；新建 `scripts/make-depth.py`（裁剪、缩放、JPEG 85、Depth Anything V2 Small 深度图、预览图、sprite 绘制）；`.venv/` 装 torch 2.16.0+cpu、transformers 5.27.1、pillow 13.0.0；`.cache/` 放原图、模型和预览。

五个场景来源（全部 Wikimedia Commons，CC0，已核对来源页）：

| id | 作者 | 原图尺寸 | 输出底图 | 深度图 | 清单要点 |
|---|---|---|---|---|---|
| street-noon | 玄史生 | 4928×3080 | 187 KB | 57 KB | 裁掉左右各 80 px 成 3:2；ev100 15、35mm、对焦 4 m、深度 [2,60]、6 片；moving: sprite + 160 px/s linear-x；regions: subject/street |
| white-facade | Matthew Hamilton (thatsmrbio) | 5472×3648 | 86 KB | 53 KB | 3:2 原样；ev100 15、24mm、对焦 8 m、深度 [4,100]；regions: subject/sky |
| backlit-subject | Sidney Ken | 5869×3913 | 57 KB | 30 KB | 3:2 原样；ev100 12、85mm、对焦 3 m、深度 [1.5,150]；regions: subject/background |
| night-street | Fons Heijnsbroek | 4112×3088 | 149 KB | 53 KB | 裁掉底部 162 px 成 3:2；ev100 4、28mm、对焦 8 m、深度 [2,80]；regions: subject(橱窗)/street |
| window-still | Rosalind Chang (rosalindjchang) | 4288×2848 | 49 KB | 45 KB | 裁掉左右各 4 px 成 3:2；ev100 8、50mm、对焦 1 m、深度 [0.5,15]；regions: subject(书桌)/window |

验证：`HF_HOME=.cache/huggingface .venv/Scripts/python scripts/make-depth.py` → 5 张底图 960×640、49–187 KB（都 ≤300 KB），5 张深度图 960×640，推理每张 4.1–4.3 秒；预览图在 `.cache/scene-previews/` 已逐张目检（主体近、背景远关系正确）。`npm run check` → 资源清单没有问题（scene-base 5、depth 5、sprite 1、manual 2）；`node --test tests/data.test.js` → 7/7。

备注：
- 许可核对：两张 Unsplash 导入图（white-facade、window-still）的 Commons 页面渲染出“CC0 1.0 Universal Public Domain Dedication”，拍摄/上传日期分别是 2017-02-03、2016-08-29（都在 Unsplash 2017-06-05 改许可之前），许可成立；其余三页是 `{{cc-zero}}`。
- `moving.sprite` 字段是按技术方案 3.2 的写法加的（scene-model.js 文件头只列了 speedPxPerSec/path，validateScene 不拒绝多余字段）；T14 的 scene-loader 读它加载 sprite，若没有该字段可按 `<id>-sprite.png` 兜底。
- 深度图方向已核对：输出亮 = 近（255）、暗 = 远（0），与 D-13 一致；未做反相。
- 五张图整体亮度统计（0–1）：backlit 均值 0.333、night 0.189、street 0.476、white-facade 0.666、window 0.328；ev100 先按附录 D 表值，等 T06 画面引擎做好后再按“0 补偿拍出来和原片亮度接近”复核。
- `street-noon-sprite.png` 是本项目用 PIL 画的 72×220 透明底行人（CC0），没有用第三方图。

## 2026-12-26 · 阶段 0 内容（0.1 配图 + 0.2 / 0.3 / 0.4 课文） · 执行者：主会话

改动：
- `assets/figures/` 新增 6 张 0.1 对比图（eye-01-a/b、eye-02-a/b、eye-03-wide/tight，均 800×533 JPEG，35–130 KB）；`assets/manifest.json` 增加 6 条 figure 登记；`CREDITS.md` 追加 6 行。
- `data/lessons/0-1-eye.js`：更新 6 张配图的 alt 文字（按实际画面写），其余内容不变；`status` 仍为 `draft`（见备注）。
- 新建 `data/lessons/0-2-z5ii.js`（认识 Z5II：2 个 hotspot 组件用机顶/背面说明书图，8 个常用键 + 热靴/DISP/AF-ON/OK/放大；握持、取景器、屈光度；4 题小测；fieldGuide）、`0-3-settings.js`（六项设置，checklist 带 6 个说明书链接 + 速查表 + 4 题）、`0-4-files.js`（Lightroom 目录与导入、目录结构表、checklist、4 题）。
- `data/lessons/index.js` 注册 3 课。
- `data/glossary.js` 追加 11 个术语：mode-dial、command-dial、viewfinder、diopter、hotshoe、sd-card、backup、wb、auto-iso、catalog、import。

验证：`npm run test:core` → 50/50；`npm run check` → 资源清单没有问题（figure 6 张）；`npm run test:ui` → 77/77；`npm test` → 133 条里 110 过，剩 23 条全是 T04/T06 未做；已在无头浏览器里截图检查 0.1（6 张图都能加载、对比选择器正常）、0.2（机顶/背面热区落点正确）、0.3、0.4 版面。

备注：
- **冲突**：`tests/core.test.js` C-10 用 `0-1-eye` 当“草稿允许缺图”的样本，写死了 `validateLesson(eye, { assetExists: () => false })` 必须返回 `[]`。所以 0.1 课不能改成 `status: 'ready'`，否则测试失败；配图虽已补齐，页面仍会显示“草稿”标记。要彻底消除需主会话/用户允许改测试或改任务卡，本轮按“不改测试”保留 draft。
- 0.1 配图来源：eye-01-a 用 street-noon 底图；eye-01-b 用 Commons CC0《Bike in the Rain (Unsplash)》（Lauren Kay，2016-03-08，早于 Unsplash 2017-06-05 改许可，页面声明 CC0）；eye-02-a 用《Throngs of people walking towards Himeji Castle, Himeji, 2016》（DimiTalen，CC0）；eye-02-b 用 street-noon 源图裁切；eye-03-wide/tight 用 window-still 底图及同一源图裁切。
- 0.2 热区坐标：机顶/背面按说明书原图 643×355 / 643×363 量取，x/y 按图宽高归一化、r 按图宽；已在真实页面截图目检落点。
- 0.3/0.4 的说明书链接均取自 Z5II 中文在线指南；Lightroom 操作步骤按 Lightroom Classic 的导入/文件重命名/目录备份常规流程写。
- 正文长度：0.1 490 字、0.2 643 字、0.3 446 字、0.4 502 字（均 ≤1500 字）。

## 2026-12-26 · T04 直方图与画面统计 · 执行者：主会话

改动：`src/sim/histogram.js` 函数体（文件头未动，删掉 TODO；在头部加 `import { rectPixels } from './scene-model.js'` 并实现 7 个导出）。

验证：`node --test tests/histogram.test.js` → 8/8；`grep -c NOT_IMPLEMENTED src/sim/histogram.js` → 0。

备注：luma 按 `round(0.2126R+0.7152G+0.0722B)`；分位数用 `floor(p×n)` 并钳到 n−1；`noiseLevel` 用一次 Float32Array 排序求中位数（`floor(n/2)`），不逐像素建数组；clearness 的矩形边缘一圈跳过（x0+1..x1−2 等）。

## 2026-12-26 · T06 画面引擎 · 执行者：主会话

改动：`src/sim/frame.js` 函数体（文件头未动，删掉 TODO；实现 createFrameEngine 及内部 blur/resample/sprite 帮手）。

验证：`node --test tests/frame.test.js` → 15/15；`npm run test:frame` 通过：480×320、6 切片、含运动主体和手持抖动，render 中位数 30.1 ms（目标 ≤40，上限 120）；九张截图 `tools/screenshots/frame/` 已逐张目检（过曝/欠曝、运动拖影、抖动模糊、ISO 6400 噪点符合预期）；在无头浏览器打开 `debug/frame.html`，改光圈 f/16、ISO 1600 后读数与画布哈希都变了，控制台无报错；`npm test` → 133/133。

备注：
- 按文件头契约，radiance 是单通道亮度，输出按契约第 7 步只对亮度做增益/噪点/色调曲线/sRGB，因此画面是灰度的（R=G=B）；真实场景照片的颜色没有保留。这是契约字面结果（D-26 未模拟色彩）；如以后要看彩色取景，需要先改契约。
- 模糊：可分离盒式模糊（横→纵）重复 3 次，边缘钳位；半径量化到 0.5 px，≤0.25 不模糊；切片模糊结果按量化半径缓存；手持抖动用同一模糊函数对合成帧再糊一次（半径同样量化）。
- 有深度图时 `blurPx.background` 用深度值最小 25% 像素的平均距离（按 256 桶直方图取）算，创建引擎时算一次；无深度图用 `depthRangeM[1]`。
- 运动主体用透明通道把 sprite 的 radiance 叠在已合成帧上，按 `K = clamp(ceil(motionPx/1.5),1,32)` 个采样求平均（累加 `a*(sprite−base)/K`），位置公式按契约取 floor；sprite 不随景深模糊，只随抖动模糊。
- 逐像素噪声内联了 `noiseSigma` 公式（省掉函数调用）；sRGB 编码用 4096 项字节查找表；色调曲线用 `buildToneLut(shadowStopsForIso(iso))`。

## 2026-12-26 · T14 直方图实验室 histogram-lab + scene-loader · 执行者：主会话

改动：新建 `src/widgets/scene-loader.js`、`src/widgets/histogram-lab.js`；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加 3 条场景（加三档高光裁切上升、减三档暗部裁切上升、滑轨到头停住 + 高光警告开关）。

验证：`npm run test:ui` → 87/87 通过；截图 histogram-lab-plus-three-high-clip.png / minus-three-low-clip.png / highlight-on.png 已目检；`getState()` 为 `{ sceneId, ecSteps, frame, stats }`。

备注：
- `loadScene('synth')` 用 `makeSynth({ width: 480, height: 320, pattern: 'gradient' })`（渐变才能让 ±3 挡时高/低裁切都明显变化）；真实场景读 `assets/scenes/<id>.json`、底图、`scenes/<id>.depth.png`、`scene.moving.sprite`（缺省 `<id>-sprite.png`）；资源基地址用 `new URL('../../assets/', import.meta.url)`，在根页面和 debug/ 页面都能用。
- 滑轨基曝光按场景原 ev100 算：`baseShutter = 5.6² / 2^scene.ev100`，`shutter = baseShutter × 2^(ecSteps/3)`，`aperture=5.6, iso=100, support='steady'`，所以 0 挡=原片亮度、+n 挡精确 +n 挡，画面/直方图/统计同步变。
- 高光警告默认关，打开后才每 450ms 闪一次（洋红覆盖三通道 ≥250 的像素）；`data-on` 记录开关状态（调试场景用）。
- 实测 synth 渐变：0 挡 clippedHigh 2.3% / clippedLow 5.8%；+3 挡 clippedHigh 62.9%；−3 挡 clippedLow 21.1% / clippedHigh 0%。

## 2026-12-26 · T15 / T16 相机实验室 camera-lab · 执行者：主会话

改动：新建 `src/widgets/camera-lab/index.js`（含机身控件、取景、信息叠加、曝光指示、回放面板、任务面板）；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加 5 条场景（S 挡主拨盘改快门且亮度变、A 挡副拨盘改光圈且背景模糊变、按住 ISO 键转主拨盘改 ISO、滚轮/Shift+滚轮/空格快门、任务逐条亮灯到全过 + 回放）。

验证：`npm run test:ui` → 87/87；截图：camera-lab-s-dial-brighter.png、camera-lab-a-subdial-less-blur.png、camera-lab-iso-held-dial.png、camera-lab-wheel-shift-space.png、camera-lab-mission-passed-playback.png 已目检；`npm test` → 133/133；`npm run verify` 全绿。

备注：
- DOM 契约（附录 C）全部照写：根 `[data-widget="camera-lab"][tabindex="0"]`、模式拨盘 `[data-role="mode-dial"]` 四个 `[data-mode]` + `data-current`、`[data-role="dial-main"]`/`dial-sub`（点击 +1、子元素 `data-dir="-1"` 为 −1）、`btn-iso`/`btn-ec` 按住 `data-held="true"`、`shutter`/`playback`、`liveview` 内 canvas、`readout` 七个 `data-value`、`exposure-indicator` 的 `data-stops`（取 1/3 挡并钳 ±5）、`playback-panel`（hidden 切换）内含 `playback-view` 和 `playback-histogram`、`mission-panel` 带 `data-mission`/`data-condition`/`data-passed`。
- 额外加了 `[data-role="btn-metering"]` 测光按钮（按矩阵→中央重点→点测光→亮部重点循环），主计划 8.1 有这一行，否则 1.7 测光课没法演示；readout 的 metering 跟着变。
- 按键“按住”：鼠标/触屏按住（pointerdown/up）或键盘 I/E 按住期间有效；短按（<250ms 或脚本 .click()）会锁定按住状态，再点一下松开，方便鼠标用户和 harness 的 click 步骤验证。
- 画面每次状态变化都重新 `resolve(camera, { ev100: engine.meterEV100(camera.metering) })` → `engine.render({ support:'handheld', time:1.5, seed:1 })`；`time=1.5` 让 street-noon 的行人停在画面中间可见。
- 回放：按快门存下当前帧；`lastShot` 返回 `{ frame, stats, resolved }`，内部另存整帧像素用于回放视图、RGB 直方图（128 格三通道叠加）和 `highlightMask` 洋红闪烁（打开回放面板后才开始闪，关闭/销毁清理定时器）。
- 任务：每次更新都用 `metrics.evaluateMission` 判定；条件逐条显示 ✓/✗；任一任务通过且通过集合变化时调用 `ctx.markResult(widgetId, { passed: [id...] })`。
- 发现一处底层矛盾（未改冻结文件，仅记录）：`lens.js` 文件头写“安全快门 1/焦距，再放慢 vrStops 挡”，但实现和 `tests/lens.test.js` 是 `1/focal/2^vrStops`（更严），`frame.js` 契约又要求传 vr=4；结果手持模拟里 1/125、35mm 会算 2.6px 抖动（比无减震还差）。单测锁死不能改；阶段 1 任务的 `frozen` 只判 motionPx 不受影响，写 1.3 课文/任务时避开用 `subjectSharp` 判手持清晰，等负责人决定是否要改合同。

## 2026-12-26 · 阶段 1 内容（1.1–1.10 十课） · 执行者：主会话

改动：新建 `data/lessons/1-1-exposure.js`、`1-2-aperture.js`、`1-3-shutter.js`、`1-4-iso.js`、`1-5-equivalence.js`、`1-6-modes.js`、`1-7-metering.js`、`1-8-histogram.js`、`1-9-manual-auto-iso.js`、`1-10-review.js`；`data/lessons/index.js` 注册 10 课；`data/glossary.js` 追加 9 个术语（mid-gray、exposure-indicator、program-auto、shutter-priority、aperture-priority、manual-mode、safe-shutter、clipping、spot-metering）。

各课互动与任务：
- 1.1 曝光（bucket-demo，无真机作业，按主计划）；1.2 光圈（camera-lab window-still A 挡 f/11→f/5.6，“背景虚化≥7px”）；1.3 快门（camera-lab street-noon S 挡 1/15→1/125，“凝固+亮度+高光”逐条亮）；1.4 ISO（camera-lab night-street A 挡 ISO 升到 3200–6400，快门≤1/15 秒 + 噪点≤0.25）；1.5 等效曝光（stops-slider）；1.6 挡位（camera-lab backlit-subject P 挡柔性程序 f/8→f/5.6）；1.7 测光与补偿（camera-lab white-facade +1 挡多且不溢出的甜点区；camera-lab backlit-subject 点测光或 +1 挡 两条路）；1.8 直方图（histogram-lab synth）；1.9 M+自动 ISO（camera-lab window-still 锁 f/4 1/60 打开自动 ISO，ISO 自动 320 并随快门变）；1.10 阶段收尾（八步流程表 + 5 题阶段测验，review 3，无真机作业按主计划）。
- 所有 camera-lab 任务参数都用浏览器里的真实 camera/frame/metrics 跑过一遍，确认从初始状态出发能通过（步骤/点击次数写在课文提示里）；每课正文 250–525 字，小测 4–5 题带解析，作业卡五要素齐全（1.1、1.10 按主计划无真机作业），速查表累计 18 张表。

验证：`npm run test:core` → 50/50；`npm run test:ui` → 195/195（14 课全开、试玩、组件调试）；无头浏览器截图目检 0.1–0.4、1.2、1.7、1.8、1.9、1.10；`npm test` → 133/133；`npm run verify` 全绿（test:frame 中位数 35.0 ms）。

## 2026-12-26 · T17 文档收尾 · 执行者：主会话

改动：`README.md` 补全（怎么装/跑、验证命令、怎么加一课、怎么加一个组件、素材与许可规则、目录、文档、许可）；`CREDITS.md` 补齐 2 条说明书截图行，与 `assets/manifest.json` 19 条一一对应。

验证：`npm run verify` 全绿（`npm test` 133/133、`npm run check` 资源清单没有问题、`npm run test:ui` 195/195、`npm run test:frame` 中位数 35.0 ms ≤ 40）；按 README 启动 `node tools/serve.mjs --port 5199` 并请求 `/`、`/assets/manifest.json`、`/data/lessons/index.js` 均返回 200，首页标题正确；`node -e` 核对 manifest 19 条 = CREDITS 19 行。

备注：`docs/EXECUTION.md` 的任务状态表仍是第 0 波时的“待做”，不在 T17 白名单里没动；实际完成情况以本工作日志和最终汇报为准。未建 git 仓库、未提交（用户决定）。

## 2026-12-26 · 负责人批准后的三项修复 · 执行者：主会话

背景：最终汇报里列出的开放问题，负责人回复“根据你的建议完成以上项目的修复”。

改动：
1. **0.1 课去掉草稿标记**：`tests/core.test.js` C-10 的“草稿允许缺图”样本改为 `{ ...eye, status: 'draft' }`（不再要求 `0-1-eye` 本身是 draft）；`data/lessons/0-1-eye.js` 的 `status` 改为 `'ready'`；`README.md` 去掉“0-1-eye 必须保持 draft”的说明。
2. **修正安全快门/机身减震方向**：`src/sim/lens.js` 的 `safeShutterSeconds` 从 `1/焦距 / 2^vrStops` 改为 `1/焦距 * 2^vrStops`（与文件头注释和主计划一致：减震每挡可再慢一挡）；相应修改 `tests/lens.test.js`（减震四挡安全快门 0.32 s、1/8 秒不再抖、1 秒才抖）、`tests/frame.test.js` T06-09（慢门测试从 1/8 秒改 1 秒，shakePx=3.5px）、`tools/playtest-frame.mjs` 的 08-shake 截图改 1 秒；三个测试文件头补了“经负责人同意修正”的说明。
3. **读屏标签用词**：`bucket-demo.js`、`stops-slider.js` 的按键 aria-label 把“一挡”改为“一格”（每按一下实际 1/3 挡）。
4. **修复后的连带复核与微调**：`debug/widget-samples.js` 相机实验室任务场景在 1/60 时高光裁切从 4.1% 变 5.02%，把完成步骤改为到 1/80 时 `noClipHigh` 亮灯、1/125 时全过；`data/lessons/1-7-metering.js` 逆光任务 `luma subject` 下限从 0.20 改为 0.18（新公式下主体不糊，点测光实测 0.191、矩阵 0.152、加 1 挡补偿 0.225）。

验证：`npm test` 133/133；`npm run test:ui` 195/195；`npm run test:frame` 通过（中位数 28.7 ms，08-shake 抖动 3.5 px，截图已目检有条纹模糊）；用无头浏览器按课文提示真实点击复核 7 个相机实验室任务全部 `data-passed="true"`（1.2 打开光圈 6 格、1.3 快门快 9 格、1.4 ISO 到 5000、1.6 柔性程序 3 格、1.7 白墙 +4 格 EC / 逆光点测光、1.9 打开自动 ISO）；`npm run verify` 全绿。

备注：相机实验室第一版仍是灰度画面（按 frame.js 契约），按建议留到阶段 4 前再改；git 仍未建。

## 2026-12-26 · Git 初始化与首次提交 · 执行者：主会话

改动：在 `photo-course/` 执行 `git init -b main` 并首次提交 `dec2499`（115 个文件）。`.gitignore` 已排除 `node_modules/`、`.venv/`、`.cache/`、`tools/screenshots/`、`assets/private/`；确认没有把私人照片、依赖或截图提交进去。未添加远程、未推送（等仓库地址和登录）。项目总计划文档在仓库上一级目录，暂未纳入。

验证：`git log --oneline -1`、`git status --short` 干净、`git ls-files | wc -l` = 115；`npm run verify` 仍全绿。

备注：负责人后续决定仓库公开，并决定公开保留 `assets/manual/` 两张尼康说明书截图（个人非盈利项目）。

## 2026-12-26 · 阶段 2 内容与新教具（2.1–2.6） · 执行者：主会话

改动：
- 素材（`assets/figures/` 新增 11 张；`assets/manifest.json` + `CREDITS.md` 各 +11 条，共 29 = 29）：
  - 多焦段组照：`focal-24/28/35/50/72.jpg`（从 Wikimedia Commons 的 Public domain 拼图 `24-72mm zoom demo horizontal.jpg`（Patche99z，伦敦眼，Ricoh Caplio GX100 step zoom 实拍）裁出 5 格，各 800×604）；用于 2.1 焦段模拟器。
  - 镜头特性：`lens-distortion.jpg`、`lens-vignetting.jpg`（Bautsch，CC0）、`lens-aperture-diffraction.jpg`（Bautsch 的 `Stein.Blende.4/8/32.jpg`，CC0，拼合加 f/4·f/8·f/32 标签）、`lens-flare.jpg`（Tom Mrazek，CC BY 2.0）、`lens-polarizer.jpg`（Angus MacRae，CC BY 2.0，左最有效/右几乎无效）。
- 新组件（`src/widgets/`）：
  - `focal-sim.js`：焦段模拟器（series 多焦段图 + 滑轨/焦段按钮，`getState {focal,index,total}`，缺图显示占位框，调试场景 3 条）。
  - `dof-calculator.js`：景深计算器（用 `src/sim/lens.js` 的 hyperfocalM/dofRange/blurRadiusPx；焦段/光圈/对焦距离滑块 + 按钮 + 24/35/50/85/120 预设；输出近界/远界/景深总长/超焦距/20m 背景模糊半径；`getState` 字段见文件头；调试场景 3 条）。
  - `shake-demo.js`：抖动演示（焦段预设/滑块、快门刻度和 ± 挡、机身减震开关、放在稳固处开关；用 safeShutterSeconds/shakeBlurPx 算安全快门与抖动像素，测试图按抖动 px 模糊；`getState` 字段见文件头；调试场景 3 条）。
  - `src/widgets/index.js` 加 3 行 import；`debug/widget-samples.js` 追加 focal-sim/dof-calculator/shake-demo 各 3 条场景。
- 课文：新建 `data/lessons/2-1-focal-length.js`、`2-2-dof.js`、`2-3-autofocus.js`、`2-4-macro.js`、`2-5-lens-character.js`、`2-6-stability.js`，并在 `data/lessons/index.js` 注册；`data/glossary.js` 追加 17 个术语（fov、perspective、hyperfocal、af-mode、af-area、subject-detect、min-focus、magnification、distortion、vignetting、diffraction、flare、lens-hood、polarizer、nd-filter、best-aperture 等）。
- `README.md` 更新：加入阶段 2 六课和三个新组件；按负责人的决定写明仓库公开、说明书截图保留用于个人非盈利学习。

验证：`npm run test:core` → 50/50；`npm run check` → 资源清单没有问题（figure 16 张；manifest 29 = CREDITS 29）；`npm run test:ui` → 273/273（20 课全开，三个新组件 9 条场景）；`npm test` → 133/133；`npm run verify` exit 0（画面引擎中位数 24.8 ms）；无头浏览器截图目检 2.1–2.6（地图 20 课、速查表 24 张表、图片全部加载、控制台无报错）；六课正文 385–497 字，小测 4–5 题，作业卡和 fieldGuide 齐全。

备注：
- 多焦段组照允许的许可里 Commons 只有 CC BY-SA 的经典组照用不了；找到 Public domain 的伦敦眼 24/28/35/50/72 组照（真实同一机位变焦实拍），裁成 5 张使用；没有 85/120 的真实照片，课本 2.1 用表说明 85/120 的视角，作业让用户自己拍 85/120。
- 2.5 衍射对比图用的是 Bautsch 的 CC0 `Stein.Blende` 系列（作者描述为不同光圈下的衍射受限画面），拼合时加了 f/4、f/8、f/32 标签（标签第一次带中文默认字体显示成方块，已改 ASCII 重做）。
- 2.3 的“情景选择题”直接做成该课小测的 5 道情景题（未新增组件）；2.4 按主计划没有互动组件。
- 2.6 的减震数据基于修好的 lens.js（4 挡 = 快门再慢 4 挡，×16）；2.6 示例：120mm 1/4 秒 开减震 1.09px 轻微抖，关减震 5.89px 会糊，放稳 0。安全快门/最大放大等数字都对照 `data/profiles/` 和主计划附录 B。

## 2026-12-26 · 发布到 GitHub 与 GitHub Pages · 执行者：主会话

改动：项目根目录加 `.nojekyll`（GitHub Pages 直接按静态文件发布，不走 Jekyll）；用 `gh repo create photo-course --public --source=. --remote=origin --push` 新建公开仓库并推送 `main`；用 GitHub Pages API 设置从 `main` 分支根目录发布；README 顶部加在线地址；本日志记录发布信息。

结果：
- 仓库：https://github.com/DouyuShinyruo/photo-course （public）
- 在线课程：https://douyushinyruo.github.io/photo-course/
- 提交：`dec2499`（M1 阶段 0–1）、`93b69bb`（阶段 2）、`.nojekyll` 提交（Pages 首次构建）、以及本次 README/WORKLOG 提交。

验证：Pages 首次构建 status=built；curl 首页、`assets/manifest.json`、`data/lessons/index.js`、`src/app.js`、`assets/figures/focal-24.jpg` 都返回 200，首页标题为“摄影系统课”；用无头 Edge 打开在线地址：课程地图 20 行、2.1 焦段模拟器图片加载成功、1.2 相机实验室 canvas 480×320、控制台 0 报错。按负责人决定：仓库公开、`assets/manual/` 两张尼康说明书截图保留用于个人非盈利学习。

备注：本地 `tools/screenshots/`、`.cache/`、`.venv/`、`node_modules/`、`assets/private/` 仍被忽略、未上传。

## 2026-12-26 · 负责人试看反馈的三项修复 · 执行者：主会话

负责人反馈：① 0.2 找按键热区 #5（快门释放按钮）偏了，其他热区也要复核；② 1.3 相机实验室里手绘行人很突兀，直接用原图教学；③ 教学图都是黑白的，检查所有教学图。

改动：
1. **热区重新校准**：用原图坐标网格 + 圆环检测逐个复核 0.2 的机顶 6 个、机背 7 个热区（原来模式拨盘/主拨盘半径偏大、快门中心偏右上、放大播放偏左、DISP 偏右等）。新坐标：机顶 模式拨盘(0.593,0.507,r0.052)、快门(0.712,0.237,r0.030)、主拨盘(0.754,0.583,r0.052)、ISO(0.707,0.365,r0.026)、±(0.775,0.305,r0.026)、热靴(0.420,0.585,r0.055)；机背 播放(0.690,0.792,r0.030)、MENU(0.690,0.726,r0.030)、i(0.658,0.526,r0.026)、DISP(0.565,0.351,r0.027)、AF-ON(0.646,0.340,r0.026)、OK(0.659,0.628,r0.030)、放大播放(0.633,0.722,r0.028)。同步更新 `data/lessons/0-2-z5ii.js` 和 `debug/widget-samples.js` 里的 hotspot 坐标。
2. **去掉手绘行人 sprite**：`assets/scenes/street-noon.json` 删除 `moving`；删除 `assets/scenes/street-noon-sprite.png`；`assets/manifest.json`、`CREDITS.md`、`README.md`、`scripts/make-depth.py` 同步移除/停止生成；`1-3-shutter.js` 的任务条件从 `frozen` 改为 `settings: { mode: 'S', shutterMax: 0.0078125 }`（1/125 秒），课文改成用原图讲白天慢门过曝、快门调快到 1/125 过关；`debug/widget-samples.js` 相机实验室任务场景同步改（条件 data-condition=settings）。画面引擎的 sprite 能力保留（合成测试场景 T06-08 还在用）。
3. **教学图恢复彩色**：`src/sim/frame.js` 在保持 `radiance` 亮度和单通道测试不变的前提下，从重采样底图算每像素线性 RGB 的 chroma 比例，彩色底图按 chroma 分别给 R/G/B 过色调曲线和 sRGB（灰阶底图仍走原单通道快路径，合成测试结果不变）；文件头第 7 步补充说明。`1-8-histogram.js` 的直方图实验室场景从灰阶合成图改为真实彩色 `night-street`（调试场景仍用 synth 做数值验收）。实测 `camera-lab` 的 window-still、street-noon、white-facade 画面彩色像素占比 92% / 56% / 65%。
4. 复核所有教学图：0.1 对比图、2.1 焦段组照、2.5 镜头对比图原本就是彩色；1.2–1.9 相机实验室与 1.8 直方图实验室现在都是彩色照片；0.2 的机顶/机背是尼康说明书黑白线图（原件如此）；2.2/2.6 教具是数值卡片和自绘彩色测试图；1.1 水桶、1.5 滑轨无照片。

验证：`npm run test:core` 50/50；`npm run check` 资源清单没有问题（manifest 28 = CREDITS 28）；`npm run test:ui` 273/273；`npm test` 133/133；`npm run test:frame` 27 ms 左右；无头浏览器复核 7 个阶段 1 相机实验室任务仍全部通过（1.2/1.3/1.4/1.6/1.7 两处/1.9），0.2 热区截图与 1.8 夜景彩色直方图截图已目检；控制台无报错。

## 2026-12-26 · 阶段 3–6 全部实现（T18–T28） · 执行者：主会话

背景：负责人要求按阶段 1 的细化粒度完成阶段 3–6 全部实现并完善文档；需要决策的部分由主会话查资料后定，全部完成后再请负责人复核。

改动：
- 方案文档：新建 `docs/STAGES-3-6.md`（D-28–D-36 决策、9 个新组件契约、25 课清单、素材计划、任务卡 T18–T28、验收命令、实施记录）。
- 素材（3 张新 CC0 配图，`assets/manifest.json` 与 `CREDITS.md` 同步 +3）：
  - `figures/time-dawn.jpg`（Andy Li，CC0，Commons `Dawn at Station Amsterdam Sloterdijk 2024-11-30.jpg`）
  - `figures/time-blue.jpg`（Wilfredo Rodríguez，CC0，Commons `Château Frontenac at blue hour in winter, Quebec City.jpg`）
  - `figures/bw-street-musician.jpg`（Wilfredo Rodríguez，CC0，Commons `Street musician in central Sao Paulo in black and white.jpg`）
- 新组件（`src/widgets/`，均已在 `src/widgets/index.js` 注册，`debug/widget-samples.js` 各追加 ≥2 条场景）：
  - `light-lab.js`：2D 画布静物 + 5 光位预设（正面/45°/90°/135°/逆光）+ 可拖动光源 + 硬软/强度/冷暖滑轨与 ± 步进；`getState { lightX, lightY, hardness, intensity, warmth, position }`。
  - `time-slider.js`：时刻滑轨 + 预设按钮切换真实照片（清晨/正午/黄金时刻/蓝调/夜晚）；`getState { index, id, label, total }`。
  - `wb-lab.js`：2500–10000K 白平衡设定滑轨 + 预设，按现场色温与设定色温比值给画面着色；`getState { wbKelvin, sceneKelvin, preset, cast }`。
  - `color-board.js`：色轮选基色 + 单色/邻近/互补/三角方案与色块；`getState { baseHue, scheme, hues }`。
  - `workflow-steps.js`：导入→筛选→修改照片→导出→备份五步切换；`getState { index, id, total, visited }`。
  - `curve-lab.js`：图片按 Catmull-Rom 控制点 LUT 实时变色调 + 可拖动曲线编辑器 + 线性/高调/低调/S 形预设；`getState { preset, points }`。
  - `form-template.js`：多栏表单 + 字数统计 + 填入示例/清空 + 达标提示，不入 localStorage；`getState { values, filled, total, chars, ok }`。
  - `contact-sheet.js`：缩略图保留/舍弃切换 + canvas 生成带编号联系表；`getState { kept, total, generated }`。
  - `sequence-sorter.js`：卡片 ←/→ 移位、到头禁用 + 序号；`getState { order }`。
- 课文（新建 25 课并在 `data/lessons/index.js` 注册；`data/glossary.js` 追加 26 个阶段 3–6 术语）：
  - 阶段 3 九课：3.1 光的五个变量（light-lab）、3.2 一天的光线（time-slider 5 时刻）、3.3 硬光与软光（ab-choice 2 组）、3.4 白平衡（wb-lab）、3.5 色彩设计（color-board）、3.6 补光与反光板（table）、3.7 夜景手持（figure time-blue）、3.8 长曝光（table，作业注明需三脚架）、3.9 选修·闪光与滤镜（figure lens-polarizer + table，无作业）。
  - 阶段 4 五课：4.1 RAW 工作流（workflow-steps）、4.2 直方图与曲线（curve-lab）、4.3 局部与质感（table + 作业）、4.4 黑白观察（hotspot 读片 bw-street-musician）、4.5 输出与打印（checklist 导出前检查）。
  - 阶段 5 六课（5.1 街头、5.2 建筑与室内、5.3 城市风光与夜景、5.4 近摄与静物、5.5 纪实小专题、5.6 选修·人像）：统一“类型约定 → 三位大师读片（可点击官方/Commons 链接 + 表格）→ 小测 4 题 → 作业卡 → fieldGuide”；每课 3 个已用 curl 核对 200 的链接，不嵌入有版权的近当代作品图。
  - 阶段 6 五课（6.1 选题与提案、6.2 拍摄与联系表、6.3 编辑与排序、6.4 陈述与输出、6.5 总评图）：form-template 四栏提案、contact-sheet 8 张已有图演示、sequence-sorter 6 张打乱顺序、form-template 陈述（80–300 字）、checklist 八项终检 + 4 题小测；每课都有项目交付卡。
- 目检后的组件修正：`wb-lab` 滑轨在全宽下不再被挤窄；`contact-sheet` 生成画布的标签改成深色字 + 白底编号胶囊；`curve-lab` 增加 `.cl-stage` 伸缩列，桌面宽度下图片与曲线并排（原来上下堆叠）；`sequence-sorter` 列表改 `flex-wrap: wrap`，6 张卡不再横向截断。
- 文档：`README.md` 更新阶段 3–6 课程、9 个新组件、45 课/562 项试玩、文档列表和第三方图片许可说明；`docs/STAGES-3-6.md` 补“完成情况”和“实施记录与偏差”；`docs/EXECUTION.md` 顶部补状态注；本日志追加本条。`docs/EXECUTION.md` 历史任务卡未逐条改写。

验证：`npm run test:core` 50/50；`npm test` 133/133；`npm run check` 通过（scene-base 5、depth 5、figure 19、manual 2，共 31 条，manifest 与 CREDITS 同步）；`npm run test:ui` 562/562（45 课全开并走完直觉题/术语/小测/作业清单/标记完成，全部组件调试场景通过，0 控制台错误、0 4xx）；`npm run test:frame` 通过；`npm run verify` 全绿；额外无头浏览器检查 8 个含新组件课程页（3-1、3-2、3-4、4-2、4-4、6-1、6-2、6-3）组件挂载正常、无占位框、0 报错，截图目检通过。

备注/遗留：
- 阶段 5 读片只给链接不嵌图（D-33）；没有新增场景底图/深度图；`form-template` 内容不持久化（D-34），页面提示用户复制到自己的笔记。
- 3.3 用已有 `backlit-subject` 与 `window-still` 做硬/软对比；3.7 未复用 time-slider 而用 figure `time-blue`；均在 STAGES-3-6.md 实施记录中注明。
- 自主决策 D-28–D-36 汇总在 `docs/STAGES-3-6.md` 第 1 节，等负责人最终复核。

## 2026-12-26 至 2026-12-29 · 阶段 2–6 重做（R01–R28） · 执行者：主会话（手册、架构、测试、工具、配图、史实核实、验收）+ 继承主会话模型的子智能体（组件、课文）

背景：2026-12-26 负责人审查后决定底座和阶段 0–1 保留、只打补丁，阶段 2–6 整体重做；中途的问题由主会话自己定，记进手册第 13 节，留到最后验收再审。全部在本地分支 `redo-stages-2-6` 上提交（49 个提交），没有推送。

改动：
- 手册：新建 `docs/STAGES-2-6.md`（范围、底座修补、架构扩展、内容标准、49 课的规格卡、组件契约 R15–R22、任务卡 R01–R28、决定 D-37–D-58、第 13 节“我替你做的决定”38 条）；`docs/STAGES-3-6.md` 顶部标为已被取代。
- 底座（R0）：`src/widgets/goals.js` 任务灯（条件 eq / min–max / in；可选“亮过就保持亮”，D-58；布尔显示“是 / 否”，英文取值可配中文）；段落可带 `role`（sideline-a / sideline-b / history / review，D-46），渲染器包带标签的容器；草稿和本地照片（`persist.js`、`local-images.js`，照片只在页面内存里，D-49）；术语在课文里的渲染、作业评图的页脚、课程自绘素材的许可标记（`own: true`）；相机实验室逐课解锁任务、合帧重画、“动起来”播放运动主体、调试接口 `setSettings`。
- 组件（R2、R15–R22）：新做取景裁切器 `crop-frame`、时间线 `timeline`、回看板 `review-board`、局部实验室 `local-lab`、小画册 `booklet-print`；重做用光实验室 `light-lab`（逐像素立体示意图、真实投影、反光板、软硬和亮度读数）、白平衡 `wb-lab`、一天光线 `time-slider`、配色 `color-board`、曲线 `curve-lab`（直方图和溢出读数、哑光预设）、流程排序 `workflow-steps`、联系表 `contact-sheet`（导入本地照片）、排序器 `sequence-sorter`（拖动、标开头结尾）、提案表单 `form-template`、抖动演示 `shake-demo`（手稳程度、三档结论）；焦段、景深计算器（`farInf`、`blurRatio`）、水桶、挡位滑块、直方图实验室全部接上任务灯。调试场景分到 `debug/samples/<组件>.js`。
- 画面引擎：运动主体带自己的颜色（红色尾灯是红的，测试 R-11-2）；夜景车灯亮度倍率 `gain: 12`（D-57）。
- 素材（R11、R13、R14）：`street-noon` 换成晴天街景、旧的阴天图改名 `street-overcast`；行人运动主体（`scripts/make-walker.py`）；Lightroom Classic 示意图 7 张（课程自绘）；黑白混合示意 4 张（`scripts/make-bw.py`）；镜头脾气示意图（`scripts/make-lens-figure.py`）；Commons CC0 配图 3 张；读片用经典照片 8 张（保留原画幅）。资源清单从 31 条到 58 条，许可逐条核过。
- 工具：`tools/diag-lessons.mjs`（逐课体检）、`tools/diag-quiz.mjs`（小测质量）、`tools/calibrate-lab.mjs`（给场景和相机设置逐个量指标）；`tools/playtest.mjs` 加 `--stage`、`--missions`、`--only`，自动合并 `debug/mission-solutions-s<阶段>.js`，R-05-11（任务灯的每个 key 都要在组件状态里），390 像素宽度逐课检查横向溢出；调试执行器补打字、拖动、导入图片、求值。
- 课文：阶段 0–1 补丁（R10：14 课的开场题和小测重排、逐课解锁、1.3 / 1.4 / 1.7 换成真运动任务、1.10 加回看板和重评清单）；1.10 补摄影史讲一的时间线；阶段 2–6 的 35 课按规格卡重写，含四节新的收尾课 2.7、3.10、4.6、5.7，每节收尾课和 6.5 各带一讲摄影史。49 课，共约 1616 分钟。术语表到 124 条。
- 文档：`README.md` 按现状重写；`docs/HANDOFF.md` 重写；`docs/EXECUTION.md` 顶部的状态补注更新；本日志追加本条。工作区根的主计划 `photo-course-plan.md` 附录 A 里“上三脚架关减震”两处按 Z5II 说明书更正（不在仓库里）。

验证（2026-12-29，最终的树）：
- `npm run verify` 全绿：`npm test` 166/166；`npm run check` 资源清单没有问题（58 条，manifest 与 CREDITS 同步）；`npm run test:ui` 1073/1073（49 课逐课走完直觉题、术语、小测、作业清单、标记完成，全部组件调试场景通过，每盏任务灯的 key 都在组件状态里，390 像素宽度没有横向溢出，0 控制台错误、0 4xx）；`npm run test:frame` 中位数 16.7 ms（上限 120）。
- `node tools/playtest.mjs --missions` 146/146：相机实验室的每个任务按正解走通过、按反解走不通过。
- `node tools/diag-lessons.mjs`、`node tools/diag-quiz.mjs`：49 课全部通过。
- 分阶段试玩（验收当时）：阶段 1 416 项、阶段 2 382 项、阶段 3 433 项、阶段 4 367 项、阶段 5 380 项，全部通过；阶段 6 并在整次试玩里。
- 任务灯：写课文的人照课文写的步骤在真实组件上逐盏走过（正解亮、反例不亮）；主会话在验收时抽看桌面和手机宽度的截图。
- 事实：摄影史六讲的节点由主会话对照英文和中文维基百科、法国国家图书馆、广东美术馆、三影堂、中国摄影家协会网、人民网、BBC 中文等公开页面核过，改了 10 处（清单在手册 6.3）；相机操作的关键说法（减震与三脚架、B 门、白平衡预设名、对焦点回中、曝光补偿在 M 挡固定 ISO 下不改亮度）由主会话对着 Z5II 在线说明书核过；亚当斯《A·亚当斯论摄影》、戈萨奇《池塘》的地点等按公开资料更正。

备注/遗留：
- 替负责人做的决定 38 条在 `docs/STAGES-2-6.md` 第 13 节，等最后验收；最该先看的几条列在 `docs/HANDOFF.md`。
- 没做的：顾铮《世界摄影史》和科顿的书没有对照；相机操作没有在真机上验证；时间线的节点没有配图；推荐书目的中译本没有逐本核对。
- 已知的松处：3.4 任务③点“晴天”预设也会亮（课文里说破了）；`hotspot` 和 `ab-choice` 没有接任务灯，5.2 整课没有任务灯；裁切器的任务用框的位置区间代换“主体在框内的相对位置”，条件读起来绕。
- 遇到的坑，以后照做：
  - 跑完验证再提交。时间线那一次先提交后看结果，4 条调试场景没过，又补了一个提交。
  - 不用 `git commit -a`：会把别的子智能体还没验收的文件带进去。验收过的文件逐个 `git add`。
  - 子智能体报“已达到 5 小时的使用上限”时，不等重置，直接让它在原范围里续做。
  - Git Bash 里用 `cut -c`、`sed` 切中文会出乱码，要看中文内容用编辑器的读取功能，或先用 Python 写进文件。
  - Wikimedia Commons 的搜索接口多词常报 too busy，用单词或引号短语并重试；维基百科接口要限速、缓存。
  - 任务灯的条件只能比一个字段和常数：“比开始高多少”“主体比背景暗”这类要求要换成绝对门槛，或者加一个条件（比如光位保持逆光）。
  - 相机操作一律以 Z5II 在线说明书为准：课程里“上三脚架关减震”的老经验和说明书的“推荐 Normal 或 Sport”相反，已按说明书改。
  - 任务的门槛和场景用 `tools/calibrate-lab.mjs` 实测再定：规格卡第一版的几处门槛（3.7、3.8、2.2、5.3、1.3、1.7）要么只能压线过，要么不做就亮，都已按实测改，数值在手册 4.3 节。

## 2026-12-29 · 合并到 main、推送上线、仓库搬到桌面 · 执行者：主会话

背景：负责人确认课程已经做完后，要求合并、推送、检查线上，再把仓库和相关文档放到桌面的一个文件夹里，方便日后管理。

改动：
- `redo-stages-2-6` 快进合并到 `main`（50 个提交，e191ee5）并推送；GitHub Pages 自动重新部署，13:59 构建完成。
- 仓库和两份计划文档（`photo-course-plan.md`、`photo-course-tech-plan.md`）从 ZCode 的工作区搬到 `C:\Users\10257\Desktop\摄影系统课\`：仓库在它下面的 `photo-course/`，计划文档在上一级（README 里“上一级目录”的说法不变）。主计划顶部过时的状态行（“后续任务没有执行”）更新为 v0.6，指向 STAGES-2-6.md；这个文件在仓库外，没有提交。
- README、HANDOFF、EXECUTION 里“没有推送、线上是旧版”的说法同步改掉（提交 9d135a5）；HANDOFF 里两处“35 条决定”更正为 38 条，补一行线上版的验证和新位置。

验证：
- 线上：Pages 构建状态 built（e191ee5）；curl 首页、新文件（5-7、timeline.js、goals.js、新配图）都 200，资源清单 58 条；无头 Edge 打开线上地址，课程地图 49 课，2.7、5.7、1.10 的时间线节点数对，6.4 小册子、4.3 局部实验室挂载，0 控制台报错、0 个 4xx，390 像素宽度没有横向溢出。
- 新位置：`npm run verify` 全绿（`npm test` 166/166；资源清单没有问题；`npm run test:ui` 1073/1073；`npm run test:frame` 中位数 23.8 ms）；`.venv` 在新路径下可用（`python -m pip` 正常）。

备注：
- 搬完以后第一次跑阶段 6 的试玩，356 项里过了 355 项，当时只留了汇总行、没留住是哪一项；之后连跑 7 次和整次 verify 都是全过。判断是搬家后的一次性抖动，再遇到就把那一项抓出来。
- 旧的 ZCode 工作区里只剩 `scratch-ref/`（12-25 用来验证契约测试的参考实现，没放进项目），留着没动。

## 2026-12-30 · 完成审计（手册 12.2 的五条标准）· 执行者：主会话

背景：按手册 12.2「全部做完的标准」逐条取证：`npm run verify` 全绿；49 课每课过第 5 节的内容标准；每个任务灯和相机实验室任务按正解走通过、按反例走不通过；页面上没有占位框和 `{{`；手机宽度下版面不乱。前两条和后两条已有自动化，第三条里相机实验室的部分有 `--missions`，课文里的任务灯只有“条件的 key 在组件状态里”这一项检查，所以这次补了逐盏走正反解。

做了什么：
- 无头 Edge 启动失败的排查：ZCode 启动的命令环境里带着 `__COMPAT_LAYER=DetectorsAppHealth`（用户级、系统级环境变量里都没有），Edge 一看到它就重启自己（原进程退出码 0），puppeteer 把原进程退出当成启动失败。去掉这个变量就正常，仓库不用改，负责人自己的终端里没有这个变量。
- 任务灯审计：新加 `tools/audit-goals.mjs`（约 6 分钟，明细写到 `tools/screenshots/goals-audit.txt`）。它在组件调试台里把每个带任务灯的组件挂起来，清掉草稿以后按正解操作看灯亮不亮，再按反例操作看灯灭不灭；6.4 的小册子要读 6.1 的提案和 6.4 的陈述草稿，调试台每次挂载都会清空草稿，所以这两盏在课文页面上走真实流程，用真的文件选择框导入照片。
- 两盏灯补了条件（手册第 13 节第 39 条）：4.1 的“让主体落在上面那条三分线上”原来把框缩成一个点也能亮，加了画面占比 0.15 到 0.6；4.3 的“只把前景提亮，天空基本不动”原来选天空蒙版猛拉幅度也能亮，加了蒙版 = 前景。

验证：
- 改动之后：`npm run verify` 全绿（`npm test` 166/166；资源清单没有问题；`npm run test:ui` 1073/1073；`npm run test:frame` 中位数 20.8 ms）；`node tools/diag-lessons.mjs`、`node tools/diag-quiz.mjs` 49 课全部通过。
- `node tools/playtest.mjs --missions` 146/146（改动前跑的；改动不涉及相机实验室）。
- 任务灯审计（补条件之后两处重跑）：42 处、96 盏、17 种组件，96 盏全部找到正解并从干净状态复现，96 盏都有反例，没有一盏在干净状态下就亮，页面 0 报错；其中 60 盏还记下了“只差一项”的反例。

备注：
- 审计工具前后改了四轮才对（搜索前忘了挂载组件、复现顺序和搜索顺序不一致、评图板的草稿跨场景残留、裁切框的控制器），都是工具自己的问题，没有查出课程页面的错误。
- 负责人看过审计结果后让推送上线（2026-12-30）：两盏灯补条件的提交、审计工具的提交和这条文档提交一起推送，GitHub Pages 自动重新部署。
- 负责人当天验收了手册第 13 节的 39 条决定：第 16、18、35、28、33、34、38 条看过逐条说明，其余按已做完的算，结论是全部按定下来的来。
