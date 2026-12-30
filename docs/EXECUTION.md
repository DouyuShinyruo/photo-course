# 执行手册

这份手册让另一个会话（可以是 Flash 模型）在没有我在场的情况下，把这个项目从头做完。
读它的顺序：主会话读全文；执行单个任务的子智能体读第 1 节、第 5 节里自己的任务卡、以及任务卡指向的文件头注释。

项目是什么、为什么这么做，在上一级目录的两份文档里：`photo-course-plan.md`（课程与产品）和 `photo-course-tech-plan.md`（技术方案）。
两者和这份手册冲突时：**代码文件的文件头注释 > 这份手册 > 技术方案 > 主计划**，并且请在汇报里指出冲突。

> **状态补注（2026-12-29）**：本文件是第 0 波（打地基）时期的执行手册。第 0 节“现在在哪”和第 5 节任务总览保留的是 2026-12-26 之前的快照，T01–T17 早已全部完成，这两节不再更新。当前状态：底座和阶段 0–1 保留、只打补丁，阶段 2–6 按 `docs/STAGES-2-6.md` 整体重做完成（在分支 `redo-stages-2-6` 上做完，2026-12-29 合并到 `main` 并推送），共 49 课。重做的任务卡、组件契约、课文规格卡、决定 D-37–D-58，以及“我替你做的决定”（39 条，2026-12-30 已验收），都在 `docs/STAGES-2-6.md`；`docs/STAGES-3-6.md` 已被它取代。日常怎么跑、怎么验证看 `README.md`；每一步改了什么、怎么验证的，看 `docs/WORKLOG.md`。
>
> 本文件里现在还有用的部分：第 1 节硬规则、第 3 节接口在哪里看、第 7 节内容工作流（写一课的固定节奏）、第 8 节验收与汇报的格式、四个附录（命令速查、组件配置格式、相机实验室 DOM 契约、第一批场景）。

---

## 0. 现在在哪

第 0 波已经做完，仓库处于这个状态：

| 项 | 状态 |
|---|---|
| 曝光数学、镜头数学（`exposure.js`、`lens.js`） | 完整实现，26 条测试通过 |
| 相机与镜头档案、场景亮度表、术语表、课程阶段 | 完成 |
| 五个模拟模块（`camera.js`、`scene-model.js`、`histogram.js`、`metrics.js`、`frame.js`） | 只有文件头（契约）和会抛错的桩，**待实现** |
| 应用外壳（路由、进度、课文渲染、术语弹窗、课程地图、速查表） | 完成，不许改 |
| 小测组件 `quiz` | 完成，是所有组件的参考实现 |
| 测试 | 共 133 条；52 条通过，81 条因 `NOT_IMPLEMENTED` 失败（全部属于上面五个模块） |
| 工具 | 本地服务器、无头浏览器试玩、画面引擎检查、素材校验、两个调试页，都能跑 |
| 图片素材 | 一张都没有，清单是空的 |
| 课文 | 只有第 0.1 课，草稿状态，用作数据格式的范本 |

判断“做完了”只有一种办法：跑验收命令。`npm test` 里某个契约文件全绿，且对应源文件里 `grep -c NOT_IMPLEMENTED` 的结果是 0。

**注意两条假通过**：`T02-30` 和 `T05-15` 只断言“抛错”或只读常量，桩阶段也会通过。不要看到对勾就以为做完了。

**契约测试已经验证过是能被满足的。** 第 0 波收尾时，在项目外的 `../scratch-ref/` 里按契约写了一份参考实现，133 条测试全部通过（那份实现只用来验证，没有放进项目）。所以 T02–T06 做不出来时，问题在实现而不是判题标准。那份参考实现是否直接拿来用，由项目负责人决定；决定用的话 T02–T06 就跳过。

---

## 1. 硬规则

违反任何一条，产出都不予验收。

1. **先读契约再动手。** 每个要实现的文件，文件头注释就是契约。契约没写的行为不要自己发明。
2. **不许改的文件：**
   - `tests/` 下的一切。
   - `src/sim/exposure.js`、`lens.js`、`profiles.js`。
   - 五个契约文件（`camera.js` 等）的**文件头注释**。只把函数体里的 `throw new Error(TODO)` 换成实现，并删掉 `const TODO` 那一行。
   - `src/core/` 全部、`src/app.js`、`index.html`、`css/app.css`。
   - `src/widgets/registry.js`、`quiz.js`、`style.js`。`src/widgets/index.js` 只允许加 import 行。
   - `tools/` 全部、`debug/harness.js`、`debug/frame.html`、`debug/widgets.html`。
   - `package.json`、`package-lock.json`。
   - `data/profiles/`、`data/ev-table.js`、`data/course.js`。`data/glossary.js` 只允许追加术语，`data/lessons/index.js` 只允许加 import 和注册行。
   - `debug/widget-samples.js` 只允许追加新组件的场景，不许改已有场景。
   - `assets/private/` 完全不碰。
3. **测试不许改。** 如果你认为某条测试和契约矛盾，或者期望值算错了：停下，在汇报里写明测试编号、契约原文、你的推算过程。由主会话处理。
4. **不装新的 npm 依赖。** 依赖只有 `puppeteer-core`。Python 依赖只能装在项目里的 `.venv/`（已被忽略），只用于素材预处理。
5. **不引入框架、打包器、TypeScript。** 原生 ES 模块，浏览器直接打开。
6. **随机数只用 `exposure.createRng`。** 网页运行时不访问网络（本地服务器上的文件除外）。
7. **图片许可。** 只收 CC0、公有领域、CC BY、CC BY-NC。带 SA 或 ND 的、来源说不清的，一律不收。拿不准就停下报告。唯一的例外是相机说明书的截图：可以进仓库，放 `assets/manual/`，清单里 `kind` 写 `manual`（做法见 T09）。
8. **私人材料。** 用户自己的照片只放 `assets/private/`，不登记、不提交、不被课文引用。不从盗版库下载任何东西。
9. **遇到以下情况立刻停下，在汇报里提问，不要猜：** 契约之间矛盾；必须改不许改的文件才能继续；需要一个新的数值或规则而第 4 节的账本里没有；需要用户本人的照片或决定；素材许可存疑。
10. **代码风格。** 和周围代码保持一致：2 空格缩进、分号、单引号、中文注释。注释说“为什么”，不复述代码。不留下 `console.log`、注释掉的代码、`TODO`。
11. **不碰 git。** 不提交、不推送、不建分支。提交由主会话在验收之后做。
12. **写工作日志。** 每做完一个任务，在 `docs/WORKLOG.md` 末尾追加一段（格式见 8.2）。

---

## 2. 项目地图

```
photo-course/
├─ index.html            入口页（只有外壳和两个挂载点）
├─ css/app.css           公共样式：设计约定、颜色、课文版式
├─ src/
│  ├─ app.js             启动：读资源清单、建进度存储、按地址显示页面
│  ├─ core/              外壳：路由、进度存储、解锁、复习抽题、课文校验、资源许可、
│  │                     术语弹窗、各页面渲染器、DOM 帮手、图片缓冲转换
│  ├─ sim/               模拟内核：纯计算，不依赖 DOM，Node 里能跑
│  │  ├─ exposure.js     曝光数学、色调曲线、噪点、sRGB、随机数   ← 不许改
│  │  ├─ lens.js         景深与模糊半径、手持抖动                ← 不许改
│  │  ├─ profiles.js     机身和镜头档案的入口                    ← 不许改
│  │  ├─ camera.js       相机状态机            ← T02
│  │  ├─ scene-model.js  场景数据、测光、深度   ← T03
│  │  ├─ histogram.js    直方图与画面统计       ← T04
│  │  ├─ metrics.js      任务条件判定           ← T05
│  │  └─ frame.js        画面引擎               ← T06
│  └─ widgets/           互动组件，每个组件一个文件
│     ├─ registry.js     注册表和统一契约（文件头必读）
│     ├─ quiz.js         参考实现
│     ├─ style.js        组件样式注入
│     └─ index.js        总入口：新组件在这里加一行 import
├─ data/
│  ├─ course.js          课程阶段
│  ├─ ev-table.js        场景亮度表（决策账本 D-11）
│  ├─ glossary.js        术语表
│  ├─ profiles/          尼康 Z5II、NIKKOR Z 24-120mm f/4 S 的刻度
│  └─ lessons/           课文，一课一个文件；index.js 是注册表
├─ assets/
│  ├─ manifest.json      每张图的来源和许可
│  ├─ scenes/            相机实验室的场景：底图、深度图、<id>.json
│  ├─ figures/           课文配图
│  ├─ manual/            相机说明书的截图（可以进仓库；用到它的教具必须图可替换）
│  └─ private/           用户自己的照片，只在本机用，不进 git
├─ tests/                node --test 跑的测试                   ← 不许改
├─ tools/                服务器、试玩、检查、调试用的脚本         ← 不许改
├─ scripts/              素材预处理脚本（只有 T07 会用到，可以新建）
├─ debug/                调试页：frame.html（画面引擎）、widgets.html（组件调试台）
└─ docs/                 这份手册、交接文件、工作日志
```

分层只有一条纪律：**`src/sim` 不 import 任何碰 DOM 的东西**（不许 import `src/core/dom.js`、`image-buffer.js` 和 `src/widgets`）。

---

## 3. 接口在哪里看

每个接口的权威版本是源文件的文件头注释，这里只给索引：

| 想知道 | 看 |
|---|---|
| 曝光符号约定、三个核心量、色调曲线、噪点 | `src/sim/exposure.js` 文件头 |
| 模糊半径、手持抖动的换算 | `src/sim/lens.js` 文件头 |
| 机身刻度、拨轮分工、默认设定 | `data/profiles/nikon-z5ii.js` |
| 相机状态、拨盘规则、resolve 算法、越界判定 | `src/sim/camera.js` 文件头 |
| 场景清单格式、深度图约定、测光权重 | `src/sim/scene-model.js` 文件头 |
| 直方图、曝光统计、清晰度、噪点水平的定义 | `src/sim/histogram.js` 文件头 |
| 14 种任务条件的字段和默认值 | `src/sim/metrics.js` 文件头 |
| 画面引擎的输入输出和每帧八步 | `src/sim/frame.js` 文件头 |
| 组件的统一契约和 `ctx` 的字段 | `src/widgets/registry.js` 文件头 |
| 课文数据格式（八种段落） | `src/core/schema.js`，范本是 `data/lessons/0-1-eye.js` |
| 资源清单字段和许可规则 | `src/core/assets.js` 文件头 |
| 进度存储的形状 | `src/core/store.js` 文件头 |
| 复习抽题规则 | `src/core/review.js` |
| 合成测试场景（不需要图片） | `tools/synth-scene.js` |
| 调试场景的步骤写法 | `debug/harness.js` 文件头 |

---

## 4. 决策账本

这些数值和规则是定下来的。实现时照用，不要在各处另编数字。需要新条目时先停下提问。

| 编号 | 决定 | 为什么 |
|---|---|---|
| D-01 | 一挡 = 两倍。**挡为正 = 更亮。** 曝光指示为正 = 过曝 | 全项目统一的符号约定，早期推演时在符号上出过错 |
| D-02 | 进光量 `lightStops = ev100Scene − evOfSetting(N, t)`，与 ISO 无关；亮度 `brightnessStops = lightStops + log2(iso/100)` | “进光”和“亮度”分开，是课程讲曝光的核心比喻（像素是水桶） |
| D-03 | 色调曲线：中灰以上 1.5 挡是拐点、2.5 挡到纯白；中灰以下 5.5 挡到纯黑（ISO 100），ISO 每升一挡黑点上移 0.55 挡，最多到 1.5 挡。逐像素渲染必须用 `buildToneLut` | 高光压缩和“ISO 越高暗部越脏”是新手最先遇到的两个现象 |
| D-04 | 噪点：光子数代理 = 4096 × 场景亮度 × 2^进光量；读出噪声底 0.003，ISO 每升一挡乘 √2。效果是 ISO 100 正确曝光时中灰噪点约 1.6%，ISO 6400 约 12.7% | 读出噪声底原来是 0.01，会让 ISO 100 的阴影就出现颗粒，第 0 波验证时调低 |
| D-05 | 全画幅 36×24 mm，弥散圆 0.03 mm；模糊半径 = (弥散圆 ÷ 0.03 − 1) × 0.6 × (画面宽 ÷ 480)，最大 32 像素；手持抖动每慢一挡 1.2 像素；机身减震按 4 挡算 | 4 挡是课程用的估计值，不是官方数字 |
| D-06 | 快门刻度：显示的是标称值，数值是**精确的 1/3 挡**（显示 1/60 的那格是 1/64 秒）。ISO 和光圈用标称值 | 标称值之间最多差 0.21 挡（1/15 到 1/13），会让曝光计算落在半个格子上 |
| D-07 | P 挡程序线（按目标 EV）：≤ 9 → f/4；≤ 11.33 → f/5.6；≤ 13.33 → f/8；否则 f/11 | 让暗处先开光圈、亮处先提快门，符合相机程序线的一般形状 |
| D-08 | 自动 ISO 只在“光不够”时才往高抬；P、A 挡保证快门不慢于最小快门速度；M 挡需要的增益 = evOfSetting − ev100 **+** ec/3 | 光太多时抬 ISO 是荒谬的；M 挡公式早期把 ec 的符号写反了 |
| D-09 | M 挡的曝光补偿只影响曝光指示（照说明书）。`meterStops` 不钳范围，界面上显示时才钳在 ±5 | 任务判定需要看到 −14 这种数 |
| D-10 | 越界：需要的精确值超出最近刻度半步（1/6 挡）才算 | 避免 0.04 挡的舍入误差被当成“光圈不够用” |
| D-11 | 场景亮度用 `data/ev-table.js` 的七类（晴天正午 15 … 夜景街头 4）。课程里所有“这个场景多亮”以它为准 | 传统估算，够用；集中一处避免各课各编一套 |
| D-12 | 照片 → 场景亮度：sRGB 解码到线性，再 `toneCurveInverse`。中灰 = 1 | 一张曝光正常的照片，进模拟器按 0 补偿拍出来就和原片一致；雪景会被“拍成中灰” |
| D-13 | 深度图：8 位灰度，**0 = 最远，255 = 最近**，中间按几何级数插值。切片的首尾两段锚在 0 和 255 上 | 段中间值代表整段会让最近处的主体被多算模糊，毁掉“主体清晰背景虚化”的演示 |
| D-14 | 画面引擎内部分辨率 480×320；性能目标每帧 40 毫秒，上限 120 毫秒 | 参考实现是 60 毫秒。每像素的 `Math.pow`、`Math.log` 很慢，sRGB 编码和噪点可以查表 |
| D-15 | 没有深度图的场景，全画面按对焦距离处理（不模糊） | 单张照片没有距离信息，宁可不清空也不乱糊 |
| D-16 | 运动主体只有 `linear-x`：从左边缘外匀速向右，采样次数 = clamp(ceil(motionPx / 1.5), 1, 32) | 够讲清“快门越慢拖影越长” |
| D-17 | 任务条件共 14 种，字段以 `metrics.js` 文件头为准。技术方案 §3.4 示例里的 `minRatio`、`min` **已作废** | 实现时字段改成了按像素计的 `minPx`、`maxBlurPx` |
| D-18 | 课文八种段落：question、prose、figure、widget、keyidea、assignment、quiz、table。`status` 为 ready 的课文，引用的图片必须存在 | 课文可以先于图片和组件写好（草稿） |
| D-19 | 进度存在浏览器 localStorage，键 `photo-course.v1`，形状 `{ v: 1, completed: [], checks: {}, quiz: {} }`。没有账号 | 自用工具，不做同步 |
| D-20 | 解锁是软的：没解锁的课照样能打开，只是标出来 | 自学工具没必要把门锁死 |
| D-21 | 复习抽题：只从本课之前的课里抽，先抽上次答错的，再抽做过次数少的，同样条件保持课程顺序 | 间隔复习，错题优先，结果可重复 |
| D-22 | 组件只从 `config` 和 `ctx` 拿内容，组件代码里不许写课文内容 | 内容和交互分离，课文改了不用动组件 |
| D-23 | 颜色固定：光圈 `#b97600`、快门 `#147f99`、ISO `#7452c8`、曝光补偿 `#24885a`、测光 `#b23a48`。类名 `.c-aperture` 等 | 每个控制一种颜色，出现即认识 |
| D-24 | 相机实验室的 DOM 契约见附录 C，自动化测试靠它找元素 | 界面怎么画可以变，这些钩子不能变 |
| D-25 | 资源清单和许可规则见 `src/core/assets.js` 文件头。图片命名：小写字母、数字、连字符。相机说明书的截图可以进仓库，放 `assets/manual/`，清单里 `kind` 写 `manual`；用到它的教具必须做成图可替换 | 用户 2026-12-26 决定：仓库是私有的，本机直接用最准确的官方图；做成可替换是为了以后转公开时只换图、不改代码 |
| D-26 | 第一版**不模拟**：白平衡、色彩空间、镜头畸变、暗角、衍射、闪光、滤镜、三脚架长曝光、变焦（焦段按场景固定）、raw 显影、Lightroom 集成 | 每个都另开一个大坑；课程目标是练判断 |
| D-27 | 许可：代码 PolyForm Noncommercial 1.0.0；课程文字和自己画的图 CC BY-NC-SA 4.0；仓库私有 | 用户要求禁止商用 |

---

## 5. 任务总览

| 任务 | 名称 | 前置 | 状态 |
|---|---|---|---|
| T01 | 仓库基线（许可证文件、来源记录、首次提交准备） | — | 待做 |
| T02 | 相机状态机 | — | 待做 |
| T03 | 场景模型 | — | 待做 |
| T04 | 直方图与画面统计 | T03 | 待做 |
| T05 | 任务判定 | — | 待做 |
| T06 | 画面引擎 | T03、T04 | 待做 |
| T07 | 第一批场景素材（五个场景） | — | 待做 |
| T08 | 对比选择器 `ab-choice` | — | 待做 |
| T09 | 找按键 `hotspot` | — | 待做 |
| T10 | 设置清单 `checklist` | — | 待做 |
| T11 | 小测 `quiz` | — | **第 0 波已完成** |
| T12 | 水桶演示 `bucket-demo` | — | 待做 |
| T13 | 等效曝光滑轨 `stops-slider` | — | 待做 |
| T14 | 直方图实验室 `histogram-lab` | T06、T07 | 待做 |
| T15 | 相机实验室：机身与取景 | T02、T03、T06、T07 | 待做 |
| T16 | 相机实验室：回放与任务 | T15 | 待做 |
| T17 | 文档收尾（README、来源记录） | 其余全部 | 待做 |

波次：

- **第一波（全部互不依赖，可以并行）**：T01、T02、T03、T05、T07、T08、T09、T10、T12、T13。
- **第二波**：T04（等 T03）；T06（等 T04）。
- **第三波**：T14、T15（等 T06 和 T07）；T16（等 T15）。
- **收尾**：T17。
- **内容线（和上面并行，由主会话负责）**：按第 7 节写课文。

每个任务的通用流程：

1. 读任务卡 → 读任务卡指定的文件头注释 → 读对应的测试文件（了解期望值是怎么算的）。
2. 实现。
3. 跑任务卡的验收命令，再跑 `npm run verify`。前置任务没做完导致跑不过的项，在汇报里写明是哪一条、为什么。
4. 写工作日志，按 8.1 的格式汇报。

---

## 6. 任务卡

每张卡的“只能改”是白名单。白名单之外的文件一个字都不要动。

### T01 仓库基线

- **只能改**：新建 `LICENSE`、`CREDITS.md`。
- **要做**：
  1. `LICENSE` 写入 PolyForm Noncommercial 1.0.0 的完整原文（从 `polyformproject.org` 取，逐字不动）。
  2. `CREDITS.md` 建好表头：图片 | 作者 | 来源 | 许可 | 用在哪。图片现在还没有，留空表。
- **验收**：`npm run verify:base` 通过。
- **不要做**：不要 `git init`、不要提交（用户决定何时建仓库）。

### T02 相机状态机

- **只能改**：`src/sim/camera.js` 的函数体（文件头不动）。
- **要做**：按文件头实现九个导出。文件头的“拨盘规则”和“resolve 算法”逐条对照实现，不要凭对相机的印象发挥。
- **验收**：`node --test tests/camera.test.js` 32 条全过；`grep -c NOT_IMPLEMENTED src/sim/camera.js` 输出 0。
- **提示**：取最近刻度一律用 `exposure.nearestIndex`；P 挡柔性程序的拨盘范围按文件头公式在**转拨盘时**就钳住。

### T03 场景模型

- **只能改**：`src/sim/scene-model.js` 的函数体。
- **验收**：`node --test tests/scene-model.test.js` 13 条全过；`grep -c NOT_IMPLEMENTED` 为 0。
- **提示**：测光的圆里一个像素都没有时取离圆心最近的像素；`depthSlices` 的 `depth` 是 `Uint8Array`。

### T04 直方图与画面统计

- **前置**：T03。
- **只能改**：`src/sim/histogram.js` 的函数体。
- **验收**：`node --test tests/histogram.test.js` 8 条全过；`grep -c NOT_IMPLEMENTED` 为 0。
- **提示**：`sharpness` 和 `noiseLevel` 会被画面引擎逐帧调用，别在里面为每个像素创建数组。

### T05 任务判定

- **只能改**：`src/sim/metrics.js` 的函数体。`CONDITION_DEFAULTS` 已经写好，不要动。
- **验收**：`node --test tests/metrics.test.js` 15 条全过；`grep -c NOT_IMPLEMENTED` 为 0。
- **提示**：缺数据要抛错，不要静默判为不通过。`settings` 类型的 `value` 是一个对象。

### T06 画面引擎

- **前置**：T03、T04。
- **只能改**：`src/sim/frame.js` 的函数体。
- **要做**：按文件头的八步实现。输出是普通对象 `{ data: Uint8ClampedArray, width, height }`，不要用 `ImageData` 构造函数。
- **验收**：
  1. `node --test tests/frame.test.js` 15 条全过。
  2. `npm run test:frame` 通过（每帧中位数不超过 120 毫秒），并打开 `tools/screenshots/frame/` 里的九张图确认：曝光有明有暗、远处比近处模糊、慢门有拖影、手持比稳固糊。
  3. 打开 `debug/frame.html`，改光圈、快门、ISO，画面和直方图跟着变。
- **提示**：
  - 模糊用“滑动窗口”的盒式模糊，别对每个像素重新求和。
  - sRGB 编码可以建一张 4096 项的查找表；高斯随机数用 `createRng(seed).gaussian()`。
  - 每种量化后的模糊半径只算一次并缓存（底图不变）。
  - 深度图要先重采样到内部分辨率，再交给 `depthSlices`。

### T07 第一批场景素材

这是唯一需要联网和判断的任务，也是最容易卡住的。**卡住两次就停下报告**，不要硬闯。

- **只能改**：`assets/scenes/`、`assets/manifest.json`、新建 `scripts/scene-prep.mjs` 或 `scripts/make-depth.py`、`CREDITS.md`（追加来源）、`.venv/` 和 `.cache/`（都已被忽略）。
- **五个场景**（见附录 D）：`street-noon`、`white-facade`、`backlit-subject`、`night-street`、`window-still`。
- **每个场景的步骤**：
  1. 找图。来源优先级：Wikimedia Commons 的 CC0 分类 → 史密森尼开放获取 → 芝加哥艺术博物馆 → Met → Getty。每个场景留两三个候选，把来源页面、作者、许可原文记下来。
  2. 核对许可。打开图片的来源页，确认页面上的许可声明和你在清单里写的一致。看不到明确声明的不收。
  3. 预处理：裁成 3:2，长边缩到 960，存成 JPEG（质量 85 左右），单张不超过 300 KB。
  4. 深度图：在 `.venv` 里装 CPU 版 PyTorch、`transformers`、`pillow`，用 Depth Anything 一类的小模型推理，输出和底图同尺寸的 8 位灰度 PNG，**0 = 最远**。同时导出一张左右并排的预览图（左原图、右深度）供目检。
     装不上或推理失败：换一个模型再试一次。还不行就停下报告，由主会话决定是否改成手工分层。
  5. 目检深度图：主体和背景的远近关系要对。模型把主体和背景判成一样近的图，换候选图。
  6. 写 `assets/scenes/<id>.json`（格式见 `scene-model.js` 文件头）。`ev100` 查 `data/ev-table.js`；`focalLength` 按构图选 24–120；`depthRangeM`、`focusDistanceM` 看深度图估；`slices` 取 4–8；`regions` 至少标出主体。
  7. 登记 `manifest.json`：底图登记为 `scene-base`，深度图登记为 `depth`。
  8. 把来源信息追加到 `CREDITS.md`。
- **验收**：`npm run check` 通过（它会用 `validateScene` 校验每个场景清单，所以这条要等 T03）；五个场景各有底图、深度图、清单；每个场景一张左右并排的预览图，交给主会话目检。
- **不要做**：不要用带 SA、ND 的图；不要用来源不明的图；不要把下载的候选图堆在 `assets/` 里（放 `.cache/`，已被忽略）。

### T08 对比选择器 `ab-choice`

- **只能改**：新建 `src/widgets/ab-choice.js`；`src/widgets/index.js` 加一行 import；`debug/widget-samples.js` 追加场景。
- **行为**：一对一对地出示两张图，让人选“哪一张更好”。选完揭示对错和理由（`why`）。全部做完给出成绩，调用 `ctx.markResult(widgetId, { correct, total })`。
- **必须处理**：图片不存在时显示占位框，不报错（`ctx.manifest` 里找不到就是不存在）。
- **getState**：`{ index, total, answers: [{ index, picked: 'a' | 'b', correct }], done }`。
- **验收**：`npm run test:ui` 通过；`debug/widget-samples.js` 里至少两条场景（正常流程、图片缺失）；截图目检。

### T09 找按键 `hotspot`

- **只能改**：新建 `src/widgets/hotspot.js`；`index.js`；`widget-samples.js`；`assets/manual/` 和 `assets/manifest.json`（只用来登记说明书截图）。
- **配置**（见附录 B）：一张机身示意图加若干热区。点热区先回答“这是什么”，答对高亮并显示说明。
- **图从哪来**：机身俯视图和背面图用 Z5II 在线说明书的截图（`https://onlinemanual.nikonimglib.com/z5II/zh-cn/`）。截图可以进仓库：放 `assets/manual/`，在 `manifest.json` 里登记，`kind` 写 `manual`，`source` 写截图所在的说明书页面地址，`license` 写 `© Nikon Corporation，个人学习使用`。
- **图必须可替换**：图的路径只写在课文配置里，组件代码里不许出现文件名；热区坐标跟着图走。图加载不到时显示占位框，不报错。以后仓库要公开，只换图和配置，不改组件。
- **getState**：`{ found: [热区下标], done }`。
- **验收**：同 T08；场景里要有一条验证“图加载不到时显示占位框”；截图交给主会话目检（部件名称要和说明书一致）。

### T10 设置清单 `checklist`

- **只能改**：新建 `src/widgets/checklist.js`；`index.js`；`widget-samples.js`。
- **行为**：出门拍摄前的检查步骤，逐项勾选。勾选状态存进 `ctx.store.setCheck(lesson.id, item.id, value)`，再次打开要恢复。每项可以带一个 `url`（说明书对应页），显示成“看说明”链接，在新标签页打开。全部勾选后调用 `markResult`。
- **验收**：同 T08；场景里要有一条验证“刷新后勾选还在”（在同一页面重新挂载后状态恢复）。

### T12 水桶演示 `bucket-demo`

- **只能改**：新建 `src/widgets/bucket-demo.js`；`index.js`；`widget-samples.js`。
- **要讲的概念**：像素是水桶。光圈、快门决定进多少水（`lightStops`），ISO 决定水面显示多高（`brightnessStops`）。水超过桶沿（亮度 > 2.5 挡）是溢出，低于桶底是见底；水少时（进光量低）水面抖动大（`noiseSigma`）。
- **界面**：三个控制（光圈、快门、ISO，各用自己的颜色，见 D-23）+ 一只桶的示意（用 DOM 或 canvas 画都行）+ 三个读数：进光量、亮度、噪点。
- **getState**：`{ aperture, shutter, iso, lightStops, brightnessStops, noiseSigma }`。
- **验收**：同 T08；场景里要验证“ISO 翻倍只改亮度不改进光量”。

### T13 等效曝光滑轨 `stops-slider`

- **只能改**：新建 `src/widgets/stops-slider.js`；`index.js`；`widget-samples.js`。
- **行为**：亮度锁定。拖光圈、快门、ISO 中的一个，另外两个自动补偿，使 `brightnessStops` 保持在初始值的 ±1/6 挡内。补偿到刻度尽头就停，并显示“到头了”。
- **getState**：`{ aperture, shutter, iso, brightnessStops, locked: true | false }`。
- **验收**：同 T08；场景里要验证“光圈收一挡，快门慢一挡，亮度不变”和“到头”。

### T14 直方图实验室 `histogram-lab`

- **前置**：T06、T07。
- **只能改**：新建 `src/widgets/histogram-lab.js`、`src/widgets/scene-loader.js`；`index.js`；`widget-samples.js`。
- **`scene-loader.js`（T15、T16 也要用，按这个写）**：
  ```js
  // loadScene(sceneId) → Promise<{ scene, assets }>
  // sceneId 是 'synth' 时用 tools/synth-scene.js 的合成场景（480×320），否则读 assets/scenes/<sceneId>.json 和它的图片。
  ```
- **行为**：画面（canvas）、亮度直方图、高光警告闪烁开关、一个曝光滑轨（−5 到 +5 挡，1/3 挡一步，改的是曝光补偿）。滑轨动，三样一起变。
- **getState**：`{ sceneId, ecSteps, frame, stats }`（`frame` 是 `render()` 返回的 `frame`）。
- **验收**：`npm run test:ui` 通过；场景用 `synth`，验证“+3 挡后高光裁切比例上升、−3 挡后暗部裁切比例上升”；截图目检。

### T15 相机实验室：机身与取景

- **前置**：T02、T03、T06、T07。
- **只能改**：新建 `src/widgets/camera-lab/` 目录（入口 `index.js`，其余文件自定）；`index.js`（总入口）加一行 import；`widget-samples.js`。
- **行为**：严格对应真机（见主计划 8.1 和附录 A）。模式拨盘、主副指令拨盘、ISO 键、± 键、快门键、回放键、取景画面、Z5II 风格的信息叠加、曝光指示。操作全部走 `camera.js` 的函数，画面走 `frame.js`。拨盘时取景实时更新。
- **DOM 契约**：见附录 C，一个都不能少。
- **getState**：`{ camera, resolved, frame, stats, playing: false, lastShot: null }`。
- **验收**：`npm run test:ui` 通过；场景至少三条：S 挡主拨盘改快门且画面亮度变化、A 挡副拨盘改光圈且背景模糊变化、按住 ISO 键转主拨盘改 ISO。截图目检。

### T16 相机实验室：回放与任务

- **前置**：T15。
- **只能改**：`src/widgets/camera-lab/` 内部；`widget-samples.js`。
- **行为**：按快门键拍一张，存下这一帧。回放面板显示这张的 RGB 直方图、亮部闪烁（用 `highlightMask`）。任务面板列出 `config.missions`，每个条件的 `passed` 实时亮灯（用 `metrics.evaluateMission`），全过算过关，并调用 `markResult(widgetId, { passed: [...] })`。
- **getState** 增加：`missions: [{ id, passed, checks }]`、`lastShot: { frame, stats, resolved } | null`、`playing`。
- **验收**：`npm run test:ui` 通过；场景里有一条完整走完一个任务（条件逐条亮灯到全过）。截图目检。

### T17 文档收尾

- **前置**：其余全部完成，`npm run verify` 全绿。
- **只能改**：`README.md`（已有一个最小版本，补全它）；`CREDITS.md`。
- **要做**：README 写清怎么装、怎么跑、怎么加一课、怎么加一个组件、许可。CREDITS.md 从 `assets/manifest.json` 逐条抄齐。
- **验收**：按 README 的步骤从零操作一遍能跑起来。

---

## 7. 内容工作流

内容由主会话负责，Flash 不写课文。这一节留给接手的人。

### 7.1 一篇课文的固定节奏

和主计划 3.2 一一对应：

| 步骤 | 课文里的段落 |
|---|---|
| 开场问题（先让你猜） | `question` |
| 讲解 + 互动演示 | `prose` 夹 `widget` |
| 模拟器任务 | `widget`（`camera-lab`，带 `missions`） |
| 真机作业卡 | `assignment` |
| 自评清单 | `assignment.card.checklist` |
| 小测 | `quiz` |
| 速查表 | `fieldGuide`（自动进速查表页） |

### 7.2 写一课的步骤

1. 在 `data/lessons/` 新建 `<阶段>-<序号>-<短名>.js`，照 `0-1-eye.js` 的结构写，`status` 先写 `'draft'`。
2. 在 `data/lessons/index.js` 加一行 import 和注册。
3. 跑 `npm run test:core`。课文写错了会直接报出是哪一项。
4. 用到的术语第一次出现时写成 `{{术语id}}`（术语表里没有的就往 `data/glossary.js` 追加）。
5. 配图放进 `assets/figures/` 并登记 `manifest.json`，流程同 T07 的第 1、2、8 步。说明书截图放 `assets/manual/`，登记时 `kind` 写 `manual`。
6. 图片齐全、组件做好之后，把 `status` 改成 `'ready'`，再跑一次 `npm run test:core`。
7. 交给用户试读，按反馈改。

### 7.3 写作规则

- 一段只讲一件事，先结论再解释。句子短。不堆术语，术语用 `{{}}` 标出来让读者点。
- 每课一个贯穿的比喻，从开头用到结尾。
- 屏幕前 30–40 分钟读完：正文不超过 1500 字，小测 3–5 题且每题有解析。
- 作业卡必须有五要素：目标、约束、张数、建议地点、时长；再加一份自评清单。
- 每个结论都要能在模拟器里动手验证，或者能在真机上验证。写明是哪一种。
- 涉及相机的操作，只写说明书上有的（主计划附录 A）。

### 7.4 发布前自检

- [ ] `npm run verify` 全绿
- [ ] 这一课的每个 `widget` 都已登记（页面上没有“还没做好”的占位框）
- [ ] 没有断掉的术语标记（页面上看不到 `{{`）
- [ ] 手机宽度下版面不乱（看 `tools/screenshots/lesson-mobile.png`）
- [ ] 小测的每道题，正确选项确实是正确的

---

## 8. 验收与汇报

### 8.1 任务汇报的格式

子智能体做完一个任务，按这个格式汇报，不要写别的：

```
任务：Txx 名称
改动的文件：<逐个列出>
没做的部分：<没有就写“无”>
验收命令和结果：<贴命令和最后的统计行，例如 “camera.test.js 31/31 通过”>
npm run verify：<通过 / 未通过，未通过的是哪些、原因是哪个前置任务没做>
偏离任务卡的地方：<没有就写“无”>
需要主会话决定的事：<没有就写“无”>
```

主会话验收时做的事：读改动、自己跑一遍验收命令、打开截图看一眼、跑 `npm run verify`。不合格就把具体问题发回同一个子智能体修；问题出在方案上就自己改方案。

### 8.2 工作日志

`docs/WORKLOG.md`，只追加不改写。每个任务一段：

```
## 2026-12-26 · T02 相机状态机 · 执行者：flash-worker
改动：src/sim/camera.js
验证：node --test tests/camera.test.js → 32/32
备注：<遇到的坑、做过的取舍、留给后面的问题>
```

---

## 9. 常见问题

| 现象 | 原因和处理 |
|---|---|
| 测试报 `NOT_IMPLEMENTED T0x` | 对应模块还是桩。这是预期状态，不是 bug |
| `T02-30`、`T05-15` 在桩阶段就通过 | 这两条只断言抛错或只读常量，不能当作完成 |
| 某条测试怎么都过不了，而你确信实现符合契约 | 停下报告，附上测试编号和推算。不要改测试，也不要为了过测试扭曲实现 |
| `npm run test:ui` 报“没装 puppeteer-core” | 在项目目录运行 `npm install` |
| 报“找不到 Edge 或 Chrome” | 设置环境变量 `BROWSER_PATH` 指向浏览器 exe |
| 端口 5173 被占用 | `node tools/serve.mjs --port 5174` |
| 页面空白、控制台报模块加载失败 | 多半是 import 路径大小写写错，或者在不碰 DOM 的模块里 import 了 `src/core/dom.js` |
| 终端里中文乱码 | Windows 终端编码问题，不影响文件。把输出重定向到文件再看 |
| 组件在课文里显示占位框 | 没在 `src/widgets/index.js` 里 import，或者 `widget` 名字写错 |
| 新加的图片报“没有登记” | 在 `assets/manifest.json` 里加一项，字段见 `src/core/assets.js` 文件头 |
| 报“许可不能用” | 只收 CC0、Public domain、CC BY、CC BY-NC。带 SA、ND 的换一张 |
| 说明书截图登记后报“许可不能用” | `kind` 要写 `manual`，文件要放在 `assets/manual/` 下 |
| 画面太慢 | 看 D-14 的优化提示；仍超过 120 毫秒就停下报告 |

---

## 附录 A · 命令速查

| 命令 | 做什么 |
|---|---|
| `npm install` | 装依赖（只有 puppeteer-core），只做一次 |
| `npm start` | 本地服务器，打开 `http://127.0.0.1:5173/` |
| `npm test` | 全部测试。第 0 波之后是 133 条 |
| `npm run test:core` | 只跑外壳和数据校验（50 条），不受五个模块影响 |
| `npm run test:ui` | 无头浏览器试玩：打开每一课、点一遍、跑所有组件调试场景，截图到 `tools/screenshots/` |
| `npm run test:frame` | 画面引擎的性能检查和截图导出 |
| `npm run check` | 图片和场景清单的校验 |
| `npm run verify` | 上面全部。T02–T06 做完之后应当全绿 |
| `npm run verify:base` | 不含五个模块和画面检查，第 0 波起就是绿的 |
| `debug/widgets.html?w=quiz&n=0` | 组件调试台：某个组件的第几条场景 |
| `debug/frame.html` | 画面引擎调试页 |

## 附录 B · 组件配置格式

课文里 `widget` 段的 `config`。新组件按这个写，要改先停下报告。

```js
// ab-choice（T08）
{ prompt: '哪一张更好？', pairs: [ { a: { src, alt }, b: { src, alt }, better: 'a' | 'b', why: '理由' } ] }

// hotspot（T09）。图放在 assets/manual/（说明书截图），路径只写在这里，方便以后替换。
{ prompt: '点一点：这些是什么？', image: { src: 'manual/z5ii-back.jpg', alt: 'Z5II 机身背面', spots: [ { x, y, r, label: '名称', text: '说明' } ] } }   // x、y、r 归一化，原点左上

// checklist（T10）
{ title: '出门前', items: [ { id: 'battery', text: '电池充满', url: 'https://…' } ] }                        // url 可省略

// bucket-demo（T12）
{ initial: { apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100 } }

// stops-slider（T13）
{ initial: { apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100 }, controls: ['aperture', 'shutter', 'iso'] }

// histogram-lab（T14）
{ sceneId: 'synth', initialEcSteps: 0 }

// camera-lab（T15、T16）
{ sceneId: 'street-noon', initial: { mode: 'P', apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
  missions: [ { id: 'blur-bg', title: '把背景拍虚', conditions: [ /* 见 src/sim/metrics.js 文件头 */ ], hint: '试试 f/4' } ] }
```

## 附录 C · 相机实验室 DOM 契约

自动化测试靠这些属性找元素。名字不能改，属性值的意义不能变。

| 元素 | 钩子 |
|---|---|
| 组件根（可聚焦，接收键盘） | `[data-widget="camera-lab"]`，带 `tabindex="0"` |
| 模式拨盘 | `[data-role="mode-dial"]`，里面四个 `[data-mode="P"｜"S"｜"A"｜"M"]`，当前挡位带 `data-current="true"` |
| 主指令拨盘、副指令拨盘 | `[data-role="dial-main"]`、`[data-role="dial-sub"]`（点击 = 加一档；`data-dir="-1"` 的子元素点击 = 减一档） |
| ISO 键、± 键 | `[data-role="btn-iso"]`、`[data-role="btn-ec"]`；按住期间带 `data-held="true"` |
| 快门键、回放键 | `[data-role="shutter"]`、`[data-role="playback"]` |
| 取景画面 | `[data-role="liveview"]`，里面一个 `<canvas>` |
| 信息叠加 | `[data-role="readout"]`，子元素 `[data-value="mode｜aperture｜shutter｜iso｜iso-auto｜ec｜metering"]` |
| 曝光指示 | `[data-role="exposure-indicator"]`，`data-stops` 是取到 1/3 的挡数，已钳在 ±5 |
| 回放面板 | `[data-role="playback-panel"]`（用 `hidden` 属性切换），里面 `[data-role="playback-view"]`、`[data-role="playback-histogram"]` |
| 任务面板 | `[data-role="mission-panel"]`；每个任务 `[data-mission="<id>"]` 带 `data-passed`；每个条件 `[data-condition="<type>"]` 带 `data-passed` |

键盘和滚轮（在组件根上监听）：`Space` = 快门；`I` = 按住 ISO 键；`E` = 按住 ± 键；滚轮 = 主指令拨盘（`deltaY` 为正是 +1）；`Shift` + 滚轮 = 副指令拨盘。

## 附录 D · 第一批场景

| id | 画面 | 用在 | 要求 | ev100 |
|---|---|---|---|---|
| `street-noon` | 正午街头，有人走过 | 快门、运动模糊、基础曝光 | 光线均匀，背景有层次 | 15 |
| `white-facade` | 白色建筑立面 | 测光被“骗”、曝光补偿 | 大面积白色 | 15 |
| `backlit-subject` | 逆光的主体 | 动态范围、点测光 | 亮背景、暗主体 | 12（主体按暗部另算） |
| `night-street` | 夜景街边 | ISO、噪点 | 有路灯或店铺灯 | 4 |
| `window-still` | 室内窗光静物 | 景深、用光 | 窗侧光，主体近 | 8 |

场景清单（`assets/scenes/<id>.json`）的完整字段见 `src/sim/scene-model.js` 文件头。`moving` 只在 `street-noon` 上有，需要另做一张带透明通道的运动主体小图（`sprite`）。

最后一个场景的 `ev100` 以画面实际明暗为准，上表只是起点：进模拟器按 0 补偿拍出来，应该和原片亮度接近；差得多就调这个数。
