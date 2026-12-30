# 摄影系统课（互动版）

在线版：<https://douyushinyruo.github.io/photo-course/>（GitHub Pages，从 `main` 分支的根目录发布；2026-12-29 起是重做后的 49 课版。）

自用的互动式摄影课程加实拍作业：在浏览器里学曝光、景深、用光，在相机实验室里做任务，出门拍作业。
器材按尼康 Z5II 加 NIKKOR Z 24-120mm f/4 S 建模。给纯新手、每周只有几小时的人用。

## 怎么装、怎么跑

需要 Node.js 22 或更新版本；自动试玩需要本机装有 Edge 或 Chrome（找不到时设置环境变量 `BROWSER_PATH` 指向浏览器 exe）。

```bash
npm install        # 只装一个开发依赖（puppeteer-core，用于自动化试玩）
npm start          # 本地服务器，打开 http://127.0.0.1:5173/
```

没有构建步骤，原生 ES 模块，改了文件刷新页面就能看到。页面完全离线可用（图片、课文、模拟器都在本机），不需要联网。

## 现在包含什么

49 课，按顺序解锁（`prereq` 都完成才开下一课）。四个阶段各有一节收尾课，收尾课里有一讲摄影史，一共六讲。

- 阶段 0 四课：0.1 眼力、0.2 认识 Z5II、0.3 一次做好的设置、0.4 文件与备份。
- 阶段 1 十课：1.1 曝光是什么 … 1.9 M 挡 + 自动 ISO、1.10 曝光八步（收尾，含摄影史讲一“发明与肖像”）。
- 阶段 2 七课：2.1 焦段与视角、2.2 景深三要素与超焦距、2.3 对焦模式与区域、2.4 最近对焦与准微距、2.5 镜头的脾气、2.6 稳定、2.7 阶段 2 收尾（摄影史讲二“纪实与新闻”）。
- 阶段 3 十课：3.1 光的五个变量、3.2 一天中的光、3.3 硬光与软光、3.4 色温与白平衡、3.5 色彩设计、3.6 现场光与补光、3.7 夜景手持、3.8 长曝光、3.9 选修·闪光与滤镜、3.10 阶段 3 收尾（摄影史讲三“作为艺术”）。
- 阶段 4 六课：4.1 从 RAW 到成片、4.2 直方图与曲线、4.3 局部与质感、4.4 黑白观察、4.5 输出与打印、4.6 阶段 4 收尾（摄影史讲四“社会改革与 FSA”）。
- 阶段 5 七课：5.1 街头、5.2 建筑与室内、5.3 城市风光与夜景、5.4 近摄与静物、5.5 纪实小专题、5.6 选修·人像、5.7 阶段 5 收尾（摄影史讲五“现代与后现代”）。
- 阶段 6 五课：6.1 选题与提案、6.2 拍摄与联系表、6.3 编辑与排序、6.4 陈述与输出、6.5 总评图（完整项目：8–12 张成片 + 联系表 + 陈述 + 自评，含摄影史讲六“中国摄影脉络”）。

选修课（3.9、5.6）不做也能进下一课和收尾课，收尾课的回看板也不列它们。

每一课的固定节奏：开场直觉题 → 讲解（主线 + “构图一小段”和“读片”两条副线）→ 带任务灯的互动组件 → 要点 → 小测（本课题 + 从前面各课抽的复习题）→ 实拍作业卡 → 现场速查卡。阶段 2–6 每一课的内容标准在 `docs/STAGES-2-6.md` 第 5 节。

互动组件 25 个：

- 基础：`quiz` 小测、`ab-choice` 对比选择器、`hotspot` 找按键 / 读片、`checklist` 设置与导出清单、`bucket-demo` 水桶演示、`stops-slider` 等效曝光滑轨、`histogram-lab` 直方图实验室、`camera-lab` 相机实验室（机身、取景、曝光指示、回放、任务）、`focal-sim` 焦段模拟器、`dof-calculator` 景深计算器、`shake-demo` 抖动演示。
- 用光与后期：`light-lab` 用光实验室、`time-slider` 一天光线滑轨、`wb-lab` 白平衡实验室、`color-board` 配色转盘、`workflow-steps` 工作流步骤、`curve-lab` 曲线实验室、`local-lab` 局部实验室、`crop-frame` 取景裁切器。
- 项目：`form-template` 提案 / 陈述模板、`contact-sheet` 联系表生成、`sequence-sorter` 组照排序器、`booklet-print` 小画册、`timeline` 时间线画廊（摄影史）、`review-board` 回看板（收尾课）。

除了相机实验室（有自己的任务面板），组件的任务都写成“任务灯”：课文里给 `goals`，几个条件同时满足灯才亮。

## 怎么验证

```bash
npm run verify:base   # 核心/数据测试 + 素材清单检查 + 无头浏览器试玩
npm test              # 单元和契约测试（node --test）
npm run test:core     # 只跑核心、外壳、数据校验
npm run check         # 素材清单和 CREDITS 的同步、许可、文件是否存在
npm run test:ui       # 无头浏览器试玩：49 课逐课走一遍 + 全部组件调试场景 + 手机宽度检查，截图到 tools/screenshots/
npm run test:frame    # 画面引擎性能检查，导出九张截图到 tools/screenshots/frame/
npm run verify        # 全部跑一遍：单元测试、素材校验、试玩、画面引擎

node tools/diag-lessons.mjs            # 逐课体检：内容标准（段落数、讲解字数、副线、作业张数、真机验证……）；可以只给阶段号，如 2 5
node tools/diag-quiz.mjs               # 小测质量：题数、答案位置分布、解析和干扰项
node tools/playtest.mjs --stage=4      # 只试玩一个阶段；--missions 只跑相机实验室任务的正解和反解；--only=组件名 只跑一个组件的调试场景
node tools/audit-goals.mjs             # 课文里每盏任务灯的正反解（相机实验室以外）：按正解操作要亮、按反例操作要不亮；约 6 分钟，明细在 tools/screenshots/goals-audit.txt
```

任务灯能不能亮，靠三样东西保证：`tools/playtest.mjs` 检查每一盏灯的 `key` 都在组件的 `getState()` 里；相机实验室的每个任务在 `debug/mission-solutions-s<阶段号>.js` 里有一组“能过的解”和“不能过的解”，试玩按它逐一验证；其余组件的每一盏灯由 `tools/audit-goals.mjs` 在无头浏览器里用组件自己的控件按正解、反例各走一遍（改了任务灯的条件以后要跑）。

调试页：`debug/widgets.html?w=组件名&n=场景序号` 看单个组件（场景定义在 `debug/widget-samples.js` 和 `debug/samples/<组件名>.js`）；`debug/frame.html` 看画面引擎。

**从零核对**：新机器上装好 Node 22+ 和 Edge/Chrome 后，按顺序执行 `npm install` → `npm run verify`，最后应看到单元测试全部通过、资源清单没有问题、试玩全部通过、画面引擎中位数 ≤40 ms（上限 120 ms）。第一次跑 `test:frame` 如果超过 120 ms 会报错，重跑一次即可（缓存预热后中位数在 17–35 ms 之间）。

## 怎么加一课

1. 在 `data/lessons/` 新建 `<阶段>-<序号>-<短名>.js`，照 `data/lessons/0-1-eye.js` 的结构写。顶层 `export default { id, stage, order, title, status, durationMin, prereq, sections, questions, fieldGuide }`。
   - `id` 用小写字母、数字、连字符，和文件名一致；`status` 先写 `'draft'`，图和组件齐了再改 `'ready'`（草稿允许引用的图片暂时不存在，ready 的课图片必须齐全）。
   - `sections` 可用八种段落：`question`、`prose`、`figure`、`widget`、`keyidea`、`assignment`、`quiz`、`table`，字段见 `src/core/schema.js`。段落可以带 `role`（`sideline-a` 构图一小段、`sideline-b` 读片、`history`、`review`），带 `role` 的段落会被包进带标签的容器，也是逐课体检的依据。
   - `prose.html` 里的术语第一次出现写成 `{{术语id}}`，id 必须存在于 `data/glossary.js`（可以追加新术语）。组件配置（`config`）里的文字不渲染术语，不要写 `{{}}`。
   - 每道题在 `questions` 里给出 `{ id, prompt, options, answer, explain }`，全局不能重名；`quiz` 段引用本课题号，`review` 是从前面学过的课里抽几道。
   - `assignment.card` 必须有 `goal / constraints / shots / spot / minutes / checklist` 加自评清单，各条约束里的张数加起来要等于 `shots`。
   - `fieldGuide` 自动汇入速查表页。
   - 讲解里的每一句“越……越……”的方向句，对照 `docs/STAGES-2-6.md` 的 D-40 表，别写反。
2. 在 `data/lessons/index.js` 加一行 import 和注册。
3. 配图放进 `assets/figures/`，在 `assets/manifest.json` 登记（见下面“素材与许可”），并把来源抄进 `CREDITS.md`（`node tools/check-assets.mjs` 会打印 `npm run check` 用的清单，两边要一致）。
4. 跑 `node tools/diag-lessons.mjs <阶段>` 和 `node tools/diag-quiz.mjs <阶段>`，再跑 `npm run test:ui`（试玩会走一遍这一课的直觉题、术语弹窗、小测、作业清单，并在 390 像素宽度下检查有没有横向溢出）。有任务灯的课，跑 `node tools/audit-goals.mjs --only=<课文 id>/<组件 id>`（每盏灯按正解走一遍、按反例走一遍），再照课文写的步骤亲手把每盏灯点亮一次。
5. 发布前自检（`docs/EXECUTION.md` 7.4）：`npm run verify` 全绿；没有“还没做好”的占位框；页面看不到 `{{`；手机宽度截图 `tools/screenshots/lesson-mobile.png` 不乱；小测正确选项确实正确。

## 怎么加一个组件

1. 在 `src/widgets/` 新建 `<name>.js`，按 `src/widgets/registry.js` 文件头的契约实现：
   ```js
   import { register } from './registry.js';
   function mount(container, config, ctx) {
     widgetStyle('<name>', `/* CSS，选择器用 .<name> 前缀 */`);
     // 渲染、绑定事件（用 AbortController 统一解绑）
     return {
       destroy() { /* 解绑事件、停定时器/动画帧、清空 container */ },
       getState() { return { /* 能转 JSON 的可测状态 */ }; },
     };
   }
   register('<name>', mount);
   ```
   - 内容只从 `config` 和 `ctx` 拿，组件代码里不写课文内容。
   - 随机数只用 `exposure.createRng`，不用 `Math.random`。
   - 用户操作前不放动画。
   - **`widgetStyle` 必须在 `mount()` 里调用，不能在模块顶层调用**：`tools/playtest.mjs` 会在 Node 里 import `src/widgets/index.js`，顶层碰 `document` 会让 `test:core` 崩溃。
   - 弹窗/按钮/输入给稳定的 `data-role` 钩子，方便调试场景和自动化测试找元素。
   - 任务灯：`config.goals` 交给 `src/widgets/goals.js` 的 `attachGoals(root, config, ctx, getState)`，状态变了调一次它返回的 `refresh()`。条件只能比 `getState()` 的一级字段和常数（`eq` / `min`–`max` / `in`）。几盏灯互相排斥的组件（一个设定只能取一个值）开 `config.holdGoals: true`，亮过的灯保持亮。
2. 在 `src/widgets/index.js` 加一行 `import './<name>.js';`。
3. 调试场景：在 `debug/samples/<name>.js` 里 `export const samples = [...]`（会自动并入调试台；基础场景也可以写在 `debug/widget-samples.js` 的 `SAMPLES` 里）。至少两条（正常流程 + 边界情况），步骤写法见 `debug/harness.js`（支持 `click / key / wheel / wait / expect / expectText / expectCount / eval / screenshot`）。不存在的图片按 `ctx.manifest` 判断并显示占位框，不要产生 404（试玩会把 4xx 记成错误）。预期值写实跑出来的。
4. 跑 `node tools/playtest.mjs --only=<name>`，再跑 `npm run test:ui`，截图在 `tools/screenshots/widgets/`。
5. 相机实验室的新任务：在 `debug/mission-solutions-s<阶段号>.js`（没有就新建，`export const SOLUTIONS = { … }`）里给每个任务写至少一组 `pass` 和 `fail`，数值用 `node tools/calibrate-lab.mjs` 在引擎上量；`node tools/playtest.mjs --missions` 会按它验证。

## 素材与许可

- 只收 **CC0、公有领域、CC BY、CC BY-NC** 四类图片；带 SA 或 ND 的、来源说不清的一律不收。图片从 Wikimedia Commons、博物馆开放获取库等正规来源找，来源页的许可声明必须和清单里写的一致。找图和核许可的脚本：`scripts/fetch-commons.py`（需要项目里的 `.venv`）。
- 课程自己生成的图（示意图、在 CC0 底图上加效果的图）在清单里标 `"own": true`，作者写“课程生成”或“课程自绘”，许可 CC BY-NC-SA 4.0；用了别人的底图要在作者里写明底图的作者和许可。生成脚本：`scripts/make-lens-figure.py`（镜头脾气示意图）、`scripts/make-bw.py`（黑白混合示意）、`scripts/make-walker.py`（行人精灵）。
- 读片用的经典照片保留原画幅，不裁成 3:2。
- 唯一的例外是相机说明书截图：放 `assets/manual/`，`assets/manifest.json` 里 `kind` 写 `manual`，许可写 `© Nikon Corporation，个人学习使用`；用到它的教具必须做成图片可替换（图路径只写在课文配置里）。负责人决定这两张尼康说明书截图保留用于个人非盈利学习；如以后转作其他用途，先换成自己画的示意图。
- `assets/private/` 是用户自己的照片，不进仓库、不登记、不被课文引用。页面里的“导入照片”（联系表、排序器）只把照片放在当前页面的内存里，不上传，刷新即清。不要从盗版库下载任何东西。
- 每张图都要在 `assets/manifest.json` 登记 `file / kind / title / author / source / license / accessed`，并同步抄进 `CREDITS.md`。`npm run check` 会检查：没登记的图、缺字段、许可不合规、文件不存在、清单和 CREDITS 不一致。
- 图片命名用小写字母、数字、连字符。舞台素材（场景）放 `assets/scenes/`，每张底图配同 id 的深度图 `<id>.depth.png`（8 位灰度，0 = 最远，255 = 最近）和一份 `<id>.json` 场景清单；深度图的重建脚本是 `scripts/make-depth.py`（需要项目里的 `.venv`：CPU 版 torch + transformers + pillow，模型 Depth Anything V2 Small，临时文件都在被忽略的 `.cache/` 里）。
- 场景亮度以 `data/ev-table.js` 为准；课程里所有“这个场景多亮”都以它为准。镜头规格只按尼康官方口径（最近对焦 0.35 米、最大放大倍率 0.39×，不分焦段）。
- 相机操作的说明以 Z5II 在线说明书（中文）为准，预设和菜单的名字照说明书（比如白平衡的“晴天”“背阴”）。

## 目录

```
index.html            入口壳
css/app.css           公共样式和四种控制颜色
src/app.js            启动
src/core/             外壳：路由、进度存储、课文校验、资源清单、渲染器
src/sim/              模拟内核（纯计算，不碰 DOM）：exposure、lens、camera、scene-model、histogram、metrics、frame
src/widgets/          互动组件，每个组件一个文件；camera-lab/ 是相机实验室；goals.js 是任务灯
data/                 课文 lessons/、术语表 glossary.js、课程阶段 course.js、亮度表 ev-table.js、机身和镜头档案 profiles/
assets/               scenes 场景（底图、深度图、清单）、figures 配图、manual 说明书截图、private 私人照片（不进仓库）、manifest.json
tests/                node --test 跑的单元和契约测试
tools/                本地服务器、无头试玩（playtest / playtest-frame）、逐课体检和小测质量诊断（diag-lessons / diag-quiz）、任务标定（calibrate-lab）、素材校验
debug/                调试页：widgets.html（组件调试台）、frame.html（画面引擎）；widget-samples.js 和 samples/ 是调试场景；mission-solutions*.js 是相机实验室任务的正解反解
scripts/              素材预处理脚本（fetch-commons.py、make-depth.py、make-bw.py、make-lens-figure.py、make-walker.py、render-page.mjs）
docs/                 STAGES-2-6.md（重做手册，现行）、EXECUTION.md（规则和内容工作流）、HANDOFF.md 交接、WORKLOG.md 工作日志
```

## 文档

- `docs/STAGES-2-6.md`：阶段 2–6 重做的手册，也是现在最准的一份——硬规则、任务卡、组件契约、49 课的规格卡、决定 D-37–D-58、第 13 节“我替你做的决定”（验收时审）。
- `docs/EXECUTION.md`：打地基时期的执行手册。第 1 节硬规则、第 3 节接口索引、第 7 节写一课的固定节奏、第 8 节验收与汇报的格式和四个附录现在还有用；第 0、5、6 节是历史快照。
- `docs/STAGES-3-6.md`：重做之前的阶段 3–6 方案，已被 `STAGES-2-6.md` 取代，留作记录。
- `docs/HANDOFF.md` 交接文件：现在做到哪、还剩什么、哪些事等负责人定。
- `docs/WORKLOG.md` 工作日志：每个任务改了什么、怎么验证的、遇到的坑。
- 上一级目录的 `photo-course-plan.md`（课程与产品）和 `photo-course-tech-plan.md`（技术方案）。

## 许可

- 代码：PolyForm Noncommercial 1.0.0（完整原文见 `LICENSE`）
- 课程文字和自己画的图：CC BY-NC-SA 4.0
- 第三方图片：各自的许可（CC0、公有领域、CC BY 2.0 或说明书截图），逐条记在 `assets/manifest.json` 和 `CREDITS.md`；近当代摄影师的作品只放官方或 Wikimedia Commons 的链接，不嵌入有版权的作品图片

都禁止商用。仓库是公开的；相机说明书截图（`assets/manual/`）仅用于个人非盈利学习，版权归 Nikon Corporation。
