# 阶段 3–6 细化执行方案

> **已被取代（2026-12-27）**：阶段 2–6 按 `docs/STAGES-2-6.md` 整体重做（49 课，含四节新的阶段收尾课）。本文件只留作第一版的历史记录，里面的任务卡和规格不再执行；第一版决定 D-28 到 D-36 的去留见新手册的 D-56。

2026-12-26 制定。对应主计划第 4 节的阶段 3「光与色彩」、阶段 4「影调与后期」、阶段 5「类型实战」、阶段 6「项目」。
阶段 0–1 的接口与规则见 `docs/EXECUTION.md`；本文件把阶段 3–6 补成同样粒度的任务卡、教具契约和素材/验收要求。
需要负责人拍板的地方由主会话按“查资料 + 对新手最友好 + 不增加第 0 版范围外负担”的原则定下，记录在下面和 `docs/WORKLOG.md`，全部完成后统一请负责人复核。

> **完成情况（2026-12-26）**：T18–T28 已全部实施。45 课（阶段 0–6）全部 `ready` 并注册；9 个新组件均已接入 `src/widgets/index.js`，每个在 `debug/widget-samples.js` 有 ≥2 条调试场景；新增 3 张 CC0 配图并同步 `assets/manifest.json` / `CREDITS.md`；阶段 5 的 18 位摄影师全部用官方或 Wikimedia Commons 链接，未嵌入有版权的作品图。验证结果：`npm test` 133/133、`npm run check` 通过、`npm run test:ui` 562/562、`npm run test:frame` 通过、`npm run verify` 通过；45 课全部由无头试玩打开并交互，另对 8 个含新组件的课程页截图目检并修正了曲线实验室与排序器的桌面布局。实际实施的少量偏差见文末“实施记录与偏差”。

## 0. 总范围

- 新增 25 课：阶段 3 九课（3.1–3.9）、阶段 4 五课（4.1–4.5）、阶段 5 六课（5.1–5.6）、阶段 6 五课（6.1–6.5）。
- 新增教具 9 个：`light-lab`、`time-slider`、`wb-lab`、`color-board`、`workflow-steps`、`curve-lab`、`form-template`、`contact-sheet`、`sequence-sorter`；其余课复用 `quiz`、`ab-choice`、`hotspot`、`checklist`、`table`、`figure`。
- 所有素材仍只收 CC0、公有领域、CC BY、CC BY-NC（说明书截图 `manual` 例外）；阶段 5 的大师作品只放公有领域作品或链接官方/Commons 页面，近当代有版权的作品不嵌入图片。
- 不引入新框架、不装新 npm 依赖、不建后端；进度仍存浏览器 localStorage。
- 真机作业延续“上海、冬天、街头/建筑/城市风光、暂不拍人像、无三脚架”的设定；需要三脚架/闪光的课标清“以后学/选修”。
- 验收命令沿用：`npm run verify`（133+ 单元测试、资源清单、无头试玩、画面引擎检查），新增教具在 `debug/widget-samples.js` 里各有 ≥2 条调试场景；新增图片在 `assets/manifest.json` 与 `CREDITS.md` 同步登记。

## 1. 新增决策（接 EXECUTION.md 决策账本）

| 编号 | 决定 | 为什么 |
|---|---|---|
| D-28 | 阶段 3 的“用光实验室”用自绘静物（球/花瓶/桌子）的 2D 画布演示，不依赖实拍布光组照 | CC0/CC BY 找到同一静物 5 种光位的组照很难；2D 画布可实时拖动光源，直观看方向、硬软、强度、色温 |
| D-29 | “时刻滑块”用 5 张真实照片代表清晨/正午/黄金时刻/蓝调/夜晚，不要求同一场景（清晨、蓝调用新 CC0 图，正午/黄金/夜晚用已有场景图） | 同一场景不同时刻的自由许可组照在 Commons 上极难找；教学目标是辨认各时刻的光线特征，不是证明同一机位 |
| D-30 | 阶段 3 的“白平衡实验室”用一张已有的 CC0 夜景图，用基于色温的通道增益模拟“现场光色温 vs 白平衡设定” | 不引入新依赖；能讲清“白平衡设错会偏暖/偏冷、设对就中性”，与相机预设 2500–10000K 一致 |
| D-31 | 阶段 4 的“曲线实验室”用已有 CC0 场景图，提供线性/高调/低调/S 形四个预设，并支持在曲线上拖动控制点 | 无需外部图片；256 项 LUT 变换即可演示影调，性能与实现成本可控 |
| D-32 | 阶段 4 的黑白观察用一张真实黑白照片 + 复用 `hotspot` 做读片标注（亮部/暗部/纹理/线条） | 免写新组件；`hotspot` 的“点热区答名称”交互正好用于读片标注；找不到 CC0/PD 黑白照片时用已有 CC0 照片转黑白并注明“教学转黑白” |
| D-33 | 阶段 5 的大师读片以“表格（摄影师/看什么/官方或 Commons 链接）+ 尽量配公有领域作品图”呈现；不嵌入有版权的近当代作品 | 主计划 6.10/7.3 的许可要求；链接放官方页面或 Commons 页面 |
| D-34 | 阶段 6 的“提案模板/陈述模板”合并为一个 `form-template` 教具；不写入 localStorage，内容只保存在当前页面 | 不改 core/store 的存储形状（C-02 测试锁定 v1）；满足填写、字数统计、示例填充与自检，需要长期保存时用户复制到自己的文档 |
| D-35 | 阶段 6 的“联系表生成/排序器”用已有 CC0 场景/配图演示，不新增下载 | 联系表与排序练的是选片和节奏，不是素材本身；复用素材避免版权与体积增长 |
| D-36 | 阶段 6 的“评图页”用 `checklist` + 阶段小测呈现，不新增组件 | 评图清单本质是勾选清单；保持组件数量可控 |

## 2. 教具契约（配置 / 行为 / getState）

### `light-lab`（T18，阶段 3.1）
- config：`{ prompt, initial: { lightX, lightY, hardness, intensity, warmth } }`（lightX/lightY 为 0–1 的画布归一化坐标，主体在中心；hardness 0–1，intensity 0.4–1.6，warmth -1–1）。
- 行为：画布自绘桌子/背景/静物（球体+花瓶/方块），灯光位置可用鼠标/触摸拖动，也有 5 个光位预设按钮（正面、45°、90°侧光、135°侧逆光、逆光）；硬软、强度、色温三个滑块（滑块旁带 − / + 步进按钮）；画布实时随光源位置/硬软/强度/暖冷变化；显示当前光位名称与读数。`data-role`：`light-view`、`light-preset`（data-preset）、`hardness-slider`、`hardness-minus` / `hardness-plus`、`intensity-slider`、`intensity-minus` / `intensity-plus`、`warmth-slider`、`warmth-minus` / `warmth-plus`、`light-position`、`light-readout`。
- getState：`{ lightX, lightY, hardness, intensity, warmth, position }`（position 为 `'front' | '45' | '90' | 'back' | 'top' | 'custom'`）。

### `time-slider`（T19，阶段 3.2 / 3.7 可复用）
- config：`{ prompt, stops: [{ id, label, time, src, alt, note }], initial }`（initial 为 id 或下标）。
- 行为：滑轨 + 时刻按钮切换图片；显示当前时刻、时间、说明；图加载不到显示占位框。`data-role`：`time-slider`、`time-preset`（data-id）、`time-image`、`time-label`、`time-note`、`time-placeholder`。
- getState：`{ index, id, label, total }`。

### `wb-lab`（T20，阶段 3.4）
- config：`{ prompt, src, alt, sceneKelvin, initialWbKelvin, presets: [{ id, label, kelvin }] }`。
- 行为：滑轨 2500–10000 K（step 100）与预设按钮调白平衡设定；画布用色温→RGB 近似，按现场色温与设定色温的比值给图像着色（偏暖/中性/偏冷），显示当前 K 值与预设；图加载失败显示占位框。`data-role`：`wb-view`、`wb-slider`、`wb-preset`（data-id）、`wb-value`、`wb-cast`、`wb-placeholder`。
- getState：`{ wbKelvin, sceneKelvin, preset, cast }`（cast 为 `'warm' | 'neutral' | 'cool'`）。

### `color-board`（T21，阶段 3.5）
- config：`{ prompt, initialHue, initialScheme, schemes: [{ id, label, offsets, note }] }`。
- 行为：12 色色轮（点选/拖动选基色）+ 配色方案按钮（单色、邻近、互补、三角，offsets 由 config 给）；显示色块与 hex、方案说明。`data-role`：`color-wheel`、`hue-preset`（data-hue）、`scheme-btn`（data-scheme）、`swatch`、`color-note`。
- getState：`{ baseHue, scheme, hues }`（hues 为度数数组，含取模）。

### `workflow-steps`（T22，阶段 4.1）
- config：`{ steps: [{ id, title, text }], initial }`。
- 行为：步骤按钮/上一步/下一步切换，显示当前步骤详情与访问进度。`data-role`：`step-btn`（data-index）、`step-prev`、`step-next`、`step-title`、`step-text`、`step-progress`。
- getState：`{ index, id, total, visited }`。

### `curve-lab`（T23，阶段 4.2）
- config：`{ prompt, src, alt, presets: [{ id, label, points }], initialPreset }`，points 为 `[x, y]` 归一化数组（从 0 到 1，按 x 排序，首尾可含 0/1）。
- 行为：左边图片（用 LUT 应用曲线），右边曲线画布（拖动控制点、点击空白加/移点不强制；至少支持拖动中间控制点）；预设按钮切换曲线；重置。`data-role`：`curve-view`、`curve-editor`、`curve-preset`（data-preset）、`curve-reset`、`curve-placeholder`。
- getState：`{ preset, points }`（points 复制数组）。

### `form-template`（T24，阶段 6.1 / 6.4）
- config：`{ title, prompt, fields: [{ id, label, placeholder, multiline, rows }], example, minChars, maxChars }`。
- 行为：生成输入框/文本域，实时统计非空白字符与已填项；按钮“填入示例”“清空”；字数满足 minChars（若有 maxChars 则不超过）且所有字段填写时显示“可以了”。`data-role`：`form-field`（data-field）、`form-count`、`form-status`、`form-example`、`form-clear`。
- getState：`{ values, filled, total, chars, ok }`。

### `contact-sheet`（T25，阶段 6.2）
- config：`{ title, images: [{ id, src, alt }], columns }`。
- 行为：缩略图网格，每张可切换“保留/舍弃”（默认都保留？——默认全部保留，点按钮改成舍弃，或默认不选？为了让用户先选片：默认全部保留，可根据提示取消；下方“生成联系表”按钮把保留的图排成带编号的选中表；无保留时显示提示）。`data-role`：`cs-item`（data-id）、`cs-toggle`（data-id）、`cs-generate`、`cs-canvas`、`cs-status`。
- getState：`{ kept: [id...], total, generated }`。

### `sequence-sorter`（T26，阶段 6.3）
- config：`{ prompt, items: [{ id, src, alt }], initialOrder }`。
- 行为：当前顺序的缩略图卡片；“←/→”移动卡片；显示序号。`data-role`：`seq-item`（data-id）、`seq-left`（data-id）、`seq-right`（data-id）、`seq-order`。
- getState：`{ order: [id...] }`。

## 3. 课程清单（25 课）

### 阶段 3 光与色彩（9 课，注意这一阶段开始大量出现“光”而非曝光参数）
| 课 | id | 互动教具 | 真机作业（上海） |
|---|---|---|---|
| 3.1 光的五个变量 | `3-1-five-variables` | `light-lab` | 🟨 台灯+静物拍 5 种光位 |
| 3.2 一天中的光 | `3-2-time-of-day` | `time-slider` | 上海四个时段（清晨/上午/黄金/蓝调） |
| 3.3 硬光与软光 | `3-3-hard-soft-light` | `ab-choice`（硬/软对比照片） | 窗光静物 |
| 3.4 色温与白平衡 | `3-4-white-balance` | `wb-lab` | 同一场景 5 种白平衡 |
| 3.5 色彩设计 | `3-5-color-design` | `color-board` | 一组“单色”照片 |
| 3.6 现场光与补光 | `3-6-fill-light` | —（表+图） | 逆光静物补光前后 |
| 3.7 夜景手持 | `3-7-night-handheld` | `time-slider`（复用，蓝调/夜晚）或 — | 🟨 黄浦江两岸夜景 |
| 3.8 长曝光 | `3-8-long-exposure` | — | 🟥 需三脚架，买了再学（可先读、先看示例） |
| 3.9 选修：闪光与滤镜 | `3-9-flash-filters` | 复用 `figure/lens-polarizer.jpg` + 表 | 需添置器材，先只学理论 |

### 阶段 4 影调与后期（5 课）
| 课 | id | 互动教具 | 真机作业 |
|---|---|---|---|
| 4.1 从 RAW 到成片 | `4-1-raw-workflow` | `workflow-steps` | 导入并处理第一张 RAW |
| 4.2 直方图与曲线 | `4-2-curves` | `curve-lab` | 阴天的高调、夜景的低调各一张 |
| 4.3 局部与质感 | `4-3-local-texture` | —（表+小测） | 同一 RAW 两种风格 |
| 4.4 黑白观察 | `4-4-black-white` | `hotspot`（读片标注） | 5 张黑白组 |
| 4.5 输出 | `4-5-output` | `checklist`（输出清单） | 打印一张 |

### 阶段 5 类型实战（6 课，统一节奏：类型约定 → 三位大师读片 → 小测 → 作业卡与自评清单）
| 课 | id | 类型 | 读片/参考 |
|---|---|---|---|
| 5.1 街头 | `5-1-street` | 街头摄影 | 三位街头/纪实摄影师（表格 + 链接） |
| 5.2 建筑与室内 | `5-2-architecture` | 建筑与室内 | 三位建筑/空间摄影师（表格 + 链接） |
| 5.3 城市风光与夜景 | `5-3-cityscape-night` | 城市风光与夜景 | 三位风光/城市摄影师（表格 + 链接） |
| 5.4 近摄与静物 | `5-4-closeup-still-life` | 近摄与静物 | 三位静物/近摄摄影师（表格 + 链接） |
| 5.5 纪实小专题 | `5-5-documentary` | 纪实小专题 | 三位纪实摄影师（表格 + 链接） |
| 5.6 选修：人像 | `5-6-portrait` | 人像（选修） | 三位肖像摄影师（表格 + 链接） |

### 阶段 6 项目（5 课）
| 课 | id | 互动教具 | 交付 |
|---|---|---|---|
| 6.1 选题与提案 | `6-1-proposal` | `form-template` | 一页提案 |
| 6.2 拍摄与联系表 | `6-2-contact-sheet` | `contact-sheet` | 第一张联系表 |
| 6.3 编辑与排序 | `6-3-edit-sequence` | `sequence-sorter` | 8–12 张排序 |
| 6.4 陈述与输出 | `6-4-statement-export` | `form-template` | 200 字陈述 + 小册子 |
| 6.5 总评图 | `6-5-review` | `checklist` + `quiz` | 最终自评与复评 |

## 4. 素材计划

- 新增 CC0/CC BY 50 张以内图片，统一放 `assets/figures/`（960 宽以内，JPEG 质量 85），逐条登记 `assets/manifest.json` 与 `CREDITS.md`。
- 3.2 时刻滑块：清晨、蓝调各找 1 张 CC0 实景照片；正午用 `scenes/street-noon.jpg`、黄金时刻用 `scenes/backlit-subject.jpg`、夜晚用 `scenes/night-street.jpg`。
- 3.3 硬光/软光对比：优先用已有场景图（逆光硬光 vs 窗光柔光）；寻找 1 组更适合的 CC0/CC BY 硬/软对比照片，找不到就用已有场景图。
- 4.4 黑白：优先找公有领域/CC0 的真实黑白照片（博物馆/Commons）；找不到则用 `scenes/window-still.jpg` 转黑白并注明。
- 阶段 5：读片以表格 + 链接为主；如找到公有领域作品（早期摄影/FSA/LOC/博物馆 CC0）可作为 1 张/课的读片配图登记，不使用有版权的近当代作品图片。
- 失效或拿不准许可的图一律不用；素材找不到时课文保持 draft 并在汇报里列出。

## 5. 任务卡

### T18 `light-lab` 用光实验室
- 只能改：新建 `src/widgets/light-lab.js`；`src/widgets/index.js` 加 import；`debug/widget-samples.js` 追加 ≥2 条场景。
- 验收：`npm run test:ui` 通过；截图目检光源拖动/预设与明暗变化；`getState` 字段见上。

### T19 `time-slider` 时刻滑块
- 只能改：新建 `src/widgets/time-slider.js`；`src/widgets/index.js`；`debug/widget-samples.js`；`assets/figures/` + `manifest.json` + `CREDITS.md`（新素材）。
- 验收：同 T18；缺图占位场景。

### T20 `wb-lab` 白平衡实验室
- 只能改：新建 `src/widgets/wb-lab.js`；`src/widgets/index.js`；`debug/widget-samples.js`。
- 验收：同 T18；验证预设切换后 `wbKelvin` 与 `cast` 变化。

### T21 `color-board` 色彩板
- 只能改：新建 `src/widgets/color-board.js`；`src/widgets/index.js`；`debug/widget-samples.js`。
- 验收：同 T18；验证切换配色方案后 `hues` 长度变化。

### T22 `workflow-steps` 流程步骤
- 只能改：新建 `src/widgets/workflow-steps.js`；`src/widgets/index.js`；`debug/widget-samples.js`。
- 验收：同 T18；验证首尾边界。

### T23 `curve-lab` 曲线实验室
- 只能改：新建 `src/widgets/curve-lab.js`；`src/widgets/index.js`；`debug/widget-samples.js`。
- 验收：同 T18；验证预设切换与曲线重置；截图目检图片明暗变化。

### T24 `form-template` 表单模板
- 只能改：新建 `src/widgets/form-template.js`；`src/widgets/index.js`；`debug/widget-samples.js`。
- 验收：同 T18；验证填入示例、清空、字数达标/不达标。

### T25 `contact-sheet` 联系表
- 只能改：新建 `src/widgets/contact-sheet.js`；`src/widgets/index.js`；`debug/widget-samples.js`。
- 验收：同 T18；验证保留/舍弃切换、生成联系表、空选择边界。

### T26 `sequence-sorter` 排序器
- 只能改：新建 `src/widgets/sequence-sorter.js`；`src/widgets/index.js`；`debug/widget-samples.js`。
- 验收：同 T18；验证左右移动、边界到头不动。

### T27 阶段 3–6 课文与数据
- 只能改：`data/lessons/3-*.js`、`4-*.js`、`5-*.js`、`6-*.js`、`data/lessons/index.js`、`data/glossary.js`（追加术语）、`assets/figures/` + `manifest.json` + `CREDITS.md`（素材登记）。
- 验收：`npm run test:core` 50/50；`npm run check` 通过；`npm run test:ui` 全部通过；`npm run verify` 全绿；14 张以上新课页面截图目检（手机/桌面宽度不乱）。

### T28 文档收尾与发布
- 只能改：`README.md`、`docs/STAGES-3-6.md`（如实施中需修订）、`docs/WORKLOG.md`、`docs/EXECUTION.md`（状态表补注）、`CREDITS.md`。
- 验收：`npm run verify` 全绿；`git status` 干净；提交并推送到 GitHub，等 GitHub Pages 构建完成后用无头浏览器打开在线版核对新课程、新教具和资源加载 0 报错。

## 6. 验收命令

```bash
npm run test:core      # 50 条核心/数据测试
npm run check          # 素材清单 + 场景清单
npm run test:ui        # 全部课文 + 所有组件调试场景 + 截图
npm test               # 133 条单元/契约测试
npm run test:frame     # 画面引擎性能与截图
npm run verify         # 全部
```

新增的 25 课每课至少包含：开场问题、讲解、互动或读片、要点、作业卡（阶段 6 为项目交付卡）、小测 4–5 题、fieldGuide（至少 1 个主题）；正文不超过 1500 字。

## 7. 实施记录与偏差

- **素材（3 张新 CC0 配图）**：
  - `figures/time-dawn.jpg`（3.2 清晨；Andy Li，CC0，Commons `Dawn at Station Amsterdam Sloterdijk 2024-11-30.jpg`）
  - `figures/time-blue.jpg`（3.2 蓝调、3.7 夜景；Wilfredo Rodríguez / Wilfredor，CC0，Commons `Château Frontenac at blue hour in winter, Quebec City.jpg`）
  - `figures/bw-street-musician.jpg`（4.4 黑白读片；Wilfredo Rodríguez，CC0，Commons `Street musician in central Sao Paulo in black and white.jpg`）
  - 3.3 硬/软光对比未另找新图，用 `scenes/backlit-subject.jpg` 与 `scenes/window-still.jpg` 组成两组 `ab-choice` 对比；阶段 5 未下载大师作品，只用 18 个官方/Commons 链接。
- **课文**：
  - 3.7 未复用 `time-slider`，改用 `figure` 展示 `figures/time-blue.jpg`（避免与 3.2 重复过大）；3.6 用 `table` 速查，无图。
  - 3.8 长曝光、3.9 闪光与滤镜按计划标为“需三脚架 / 选修理论”，3.8 作业卡注明“需三脚架，现在先读，买了再做”。
  - 阶段 5 六课统一结构：类型约定 → 三位大师读片（正文内可点击链接 + 表格“去哪里看”）→ 小测 4 题 → 作业卡 → fieldGuide；5.6 人像明确标为选修。
  - 阶段 6 五课用项目交付卡代替普通实拍卡：6.1 `form-template` 四栏提案；6.2 `contact-sheet` 用 8 张已有图演示（全部保留为初始状态）；6.3 `sequence-sorter` 用 6 张已有图、初始顺序打乱；6.4 `form-template` 标题 + 约 200 字陈述（80–300 字限制）；6.5 `checklist` 八项终检 + 4 题小测。
- **组件布局修正（目检后）**：
  - `wb-lab` 滑轨在桌面宽度下不再被挤成窄条。
  - `contact-sheet` 生成画布的标签改为深色字 + 白底编号胶囊（原白字在白底上不可见）。
  - `curve-lab` 的图片外包 `.cl-stage` 设为可伸缩列，桌面宽度下图片与曲线图并排而不是上下堆叠。
  - `sequence-sorter` 列表改为 `flex-wrap: wrap`，6 张卡片在桌面下分两行全部可见，不再横向截断第 6 张。
- **验证**：
  - `npm run test:core` 50/50；`npm test` 133/133；`npm run check` 通过（scene-base 5、depth 5、figure 19、manual 2；manifest 与 CREDITS 对齐）。
  - `npm run test:ui`：45 课全部打开并走完直觉题/术语/小测/作业清单/标记完成，562 项检查全部通过，0 控制台错误、0 4xx。
  - `npm run test:frame` 通过；`npm run verify` 全绿。
  - 额外用无头浏览器检查 `3-1`、`3-2`、`3-4`、`4-2`、`4-4`、`6-1`、`6-2`、`6-3` 八个真实课程页：组件都正常挂载、无占位框、无控制台错误，截图目检通过（截图在本地 `tools/screenshots/new-lessons/`，不入库）。
- **未做/留给负责人复核**：阶段 5 的大师读片只给链接、没嵌入图片（按 D-33）；没有新增场景底图/深度图（新组件均复用已有场景或配图）；`form-template` 不持久化（按 D-34）。
