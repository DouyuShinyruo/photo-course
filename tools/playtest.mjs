// 无头浏览器试玩：用真的浏览器把每一课打开、点一遍，把每个组件的调试场景跑一遍。
// 保证三件事：页面不报错、进度能存下来、组件的行为和调试场景一致。
// 用法：node tools/playtest.mjs        截图存到 tools/screenshots/（这个目录不进 git）
// 前提：npm install（装 puppeteer-core），电脑上有 Edge 或 Chrome。
import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, listen } from './serve.mjs';
import { launchBrowser } from './browser.mjs';
import { LESSONS } from '../data/lessons/index.js';
import { SAMPLES } from '../debug/widget-samples.js';
import { MISSION_SOLUTIONS } from '../debug/mission-solutions.js';
// 各阶段的任务正解放在 debug/mission-solutions-s<阶段号>.js（课文任务并行写，各写各的文件），这里合并进来
for (const name of readdirSync(new URL('../debug/', import.meta.url)).filter((f) => /^mission-solutions-s\d+[a-z]?\.js$/.test(f))) {
  Object.assign(MISSION_SOLUTIONS, (await import(`../debug/${name}`)).SOLUTIONS);
}
import { widgetTypes } from '../src/widgets/index.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'screenshots');
const failures = [];
let checks = 0;
// 只跑某几个组件的调试场景：node tools/playtest.mjs --only=crop-frame,timeline（开发某个组件时用）
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
// 只核对相机实验室的任务正解和合帧按键（第 7、8 步）：node tools/playtest.mjs --missions（改任务数值时用）
const missionsOnly = process.argv.includes('--missions');
// 只把某几个阶段的课文打开点一遍（第 2、3 步）：node tools/playtest.mjs --stage=2（写课文的人自检用）
const stageOnly = (process.argv.find((a) => a.startsWith('--stage=')) || '').slice(8).split(',').filter(Boolean).map(Number);
const inStage = (lesson) => !stageOnly.length || stageOnly.includes(lesson.stage);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (cond, message) => {
  checks++;
  if (!cond) failures.push(message);
  return cond;
};

async function main() {
  mkdirSync(path.join(OUT, 'widgets'), { recursive: true });
  const server = await listen(createServer(), 0);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push('控制台报错：' + m.text()));
    page.on('pageerror', (e) => errors.push('页面异常：' + e.message));
    page.on('requestfailed', (r) => errors.push(`请求失败：${r.url()} ${r.failure()?.errorText || ''}`));
    page.on('response', (r) => r.status() >= 400 && errors.push(`请求返回 ${r.status()}：${r.url()}`));
    const noErrors = (label) => {
      if (!errors.length) return check(true);
      check(false, `${label}：\n    ${errors.join('\n    ')}`);
      errors.length = 0;
    };
    const click = (selector) => page.$eval(selector, (node) => node.click());

    // 用真的鼠标拖：坐标是元素里的比例位置（0 到 1），target 省略时是组件根节点
    const drag = async (spec) => {
      const box = await page.evaluate((sel) => {
        const node = (sel && document.querySelector('#mount').querySelector(sel)) || document.querySelector('#mount').firstElementChild;
        if (!node) return null;
        node.scrollIntoView({ block: 'center' });
        const r = node.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      }, spec.target || null);
      if (!box || !box.w || !box.h) return { ok: false, message: `找不到可以拖动的元素 ${spec.target || '（组件根节点）'}` };
      const at = ([fx, fy]) => [box.x + box.w * fx, box.y + box.h * fy];
      const from = at(spec.from);
      const to = at(spec.to);
      const steps = spec.steps || 8;
      await page.mouse.move(...from);
      await page.mouse.down();
      for (let i = 1; i <= steps; i++) {
        await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps);
      }
      await page.mouse.up();
      return { ok: true };
    };

    // 一个组件的全部调试场景：每条从干净的草稿开始，按步骤走，途中不许报错
    const runSamples = async (type) => {
      await page.goto(base + `debug/widgets.html?w=${encodeURIComponent(type)}`);
      await page.waitForFunction(() => window.__ready === true, { timeout: 10000 });
      const names = await page.evaluate((t) => window.__samples(t), type);
      check(names.length >= 2, `组件 ${type} 的调试场景（debug/widget-samples.js 和 debug/samples/）至少要有两条`);
      for (const [n, name] of names.entries()) {
        const label = `组件 ${type} · ${name}`;
        await page.evaluate(() => localStorage.clear());
        await page.evaluate((t, index) => window.__mount(t, index), type, n);
        for (const step of SAMPLES[type][n].steps) {
          if ('wait' in step) { await sleep(step.wait); continue; }
          if ('screenshot' in step) { await page.screenshot({ path: path.join(OUT, 'widgets', `${type}-${step.screenshot}.png`) }); continue; }
          if ('remount' in step) { await page.evaluate((t, index) => window.__mount(t, index), type, n); continue; }
          if ('drag' in step) {
            const result = await drag(step.drag);
            if (!result.ok) {
              check(false, `${label}：拖动 ${JSON.stringify(step.drag)}\n    ${result.message}`);
              break;
            }
            continue;
          }
          const result = await page.evaluate((s) => window.__step(s), step);
          if (!result.ok) {
            check(false, `${label}：步骤 ${JSON.stringify(step)}\n    ${result.message}`);
            break;
          }
        }
        noErrors(label);
      }
    };

    // 1. 课程地图和速查表
    if (!missionsOnly) {
      await page.setViewport({ width: 1280, height: 800 });
      if (only.length) {
        // 只跑指定组件的调试场景（第 5 步），其余全跳过
        for (const type of only) await runSamples(type);
        finish();
        return;
      }
      await page.goto(base + '#/');
      await page.waitForSelector('.map');
      check((await page.$$('.lesson-row[data-lesson]')).length === Object.keys(LESSONS).length, '课程地图上的课数不对');
      await page.screenshot({ path: path.join(OUT, 'map.png') });
      noErrors('课程地图');

      await page.goto(base + '#/guide');
      await page.waitForSelector('.guide');
      check((await page.$$('table.data')).length >= 2, '速查表里应该至少有两张表');
      await page.screenshot({ path: path.join(OUT, 'guide.png') });
      noErrors('速查表');

      // 2. 每一课都打开、点一遍
      const registered = widgetTypes();
      for (const [i, lesson] of Object.values(LESSONS).entries()) {
        if (!inStage(lesson)) continue;
        const label = `第 ${lesson.id} 课`;
        await page.goto(base + '#/lesson/' + lesson.id);
        await page.waitForSelector(`.lesson[data-lesson="${lesson.id}"]`);
        check((await page.$$('.section')).length === lesson.sections.length, `${label}：页面上的段落数和课文数据不一致`);
        if (i === 0 && !stageOnly.length) await page.screenshot({ path: path.join(OUT, 'lesson-desktop.png'), fullPage: true });

        // 还没做的组件应该显示占位框，而不是报错
        const pending = lesson.sections.filter((s) => s.type === 'widget' && !registered.includes(s.widget)).length;
        check((await page.$$('[data-widget-missing]')).length === pending, `${label}：没做的组件应该显示 ${pending} 个占位框`);

        // 开头的直觉题
        if (await page.$('[data-role="opener"]')) {
          await click('[data-role="opener"] .options button');
          check(await page.$eval('[data-role="opener"] .reveal', (n) => !n.hidden), `${label}：直觉题选完没有显示解释`);
        }

        // 术语弹窗
        if (await page.$('.term')) {
          await page.click('.term');
          check(await page.$eval('#glossary-modal', (n) => !n.hidden), `${label}：点术语没有弹出解释`);
          await page.keyboard.press('Escape');
          check(await page.$eval('#glossary-modal', (n) => n.hidden), `${label}：按 Esc 没有关掉术语弹窗`);
        }

        // 小测：每题都选第一个选项，一直走到成绩页
        for (let guard = 0; guard < 30 && (await page.$('[data-role="quiz-question"]')); guard++) {
          await click('[data-role="quiz-question"] .options button');
          await sleep(30);
          await click('[data-role="quiz-next"]');
          await sleep(30);
        }
        check(!!(await page.$('[data-role="quiz-summary"]')), `${label}：小测走到底没有出现成绩`);
        if (await page.$('[data-role="quiz-summary"]')) {
          await click('[data-role="quiz-retry"]').catch(() => {});
        }
        // R-02-1：直觉题和小测的解析都渲染过了，页面上不该再有没替换的 {{术语}}
        check(
          !(await page.evaluate(() => document.body.innerText.includes('{{'))),
          `${label}：页面上出现了没渲染的 {{`,
        );
        // R-03-2：每个作业卡都带评图的页脚（声明了 review: false 的交付卡除外）
        const reviewExpected = lesson.sections.some((s) => s.type === 'assignment' && s.card.review !== false);
        const reviewOff = lesson.sections.some((s) => s.type === 'assignment' && s.card.review === false);
        check(
          !!(await page.$('[data-role="assignment-review"]')) === reviewExpected,
          `${label}：作业卡${reviewExpected ? '缺' : '不该有'}评图页脚`,
        );
        if (reviewOff && reviewExpected === false) check(true);

        // 作业清单和“标记学完”
        if (await page.$('[data-role="assignment-checklist"] input')) {
          await click('[data-role="assignment-checklist"] input');
          check(await page.evaluate((id) => window.__course.store.isChecked(id, 'assign-1'), lesson.id), `${label}：作业清单的勾选没有存下来`);
        }
        await click('[data-role="complete-lesson"]');
        check(await page.evaluate((id) => window.__course.store.isCompleted(id), lesson.id), `${label}：点“标记完成”没有存下来`);
        check(await page.$eval('[data-role="complete-lesson"]', (n) => n.disabled), `${label}：标记完成后按钮应该变灰`);
        await sleep(50);
        if (i === 0 && !stageOnly.length) await page.screenshot({ path: path.join(OUT, 'lesson-desktop-done.png'), fullPage: true });
        noErrors(label);
      }

      // 3. 学完以后回到地图，状态要变
      await page.goto(base + '#/');
      await page.waitForSelector('.map');
      for (const lesson of Object.values(LESSONS).filter(inStage)) {
        const state = await page.$eval(`.lesson-row[data-lesson="${lesson.id}"] .state`, (n) => n.textContent);
        check(state.includes('已学完'), `课程地图：第 ${lesson.id} 课学完后应该显示“已学完”，实际是「${state}」`);
      }
      noErrors('课程地图（学完之后）');

      // 4. 手机宽度：地图不溢出；每一课在 390 宽下都不能横向溢出（图、表格、组件的画布都可能撑破版面）
      await page.setViewport({ width: 390, height: 844, isMobile: true });
      await page.goto(base + '#/');
      await page.waitForSelector('.map');
      await page.screenshot({ path: path.join(OUT, 'map-mobile.png') });
      for (const lesson of Object.values(LESSONS).filter(inStage)) {
        await page.goto(base + '#/lesson/' + lesson.id);
        await page.waitForSelector(`.lesson[data-lesson="${lesson.id}"]`);
        await sleep(300);
        const over = await page.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          const wide = [...document.querySelectorAll('.lesson *')]
            .filter((n) => n.getBoundingClientRect().right > vw + 1 && getComputedStyle(n).position !== 'fixed')
            .map((n) => `${n.tagName.toLowerCase()}${n.getAttribute('data-role') ? `[${n.getAttribute('data-role')}]` : n.className && typeof n.className === 'string' ? `.${n.className.split(' ')[0]}` : ''}`);
          return { scroll: document.documentElement.scrollWidth, vw, wide: [...new Set(wide)].slice(0, 4) };
        });
        check(over.scroll <= over.vw + 1, `第 ${lesson.id} 课在手机宽度下横向溢出（页面宽 ${over.scroll}，视口 ${over.vw}）：${over.wide.join('、')}`);
        noErrors(`手机宽度：第 ${lesson.id} 课`);
      }
      await page.goto(base + '#/lesson/' + Object.keys(LESSONS)[0]);
      await page.waitForSelector('.lesson');
      await page.screenshot({ path: path.join(OUT, 'lesson-mobile.png') });

      // 5. 组件调试台：每个登记过的组件、每条调试场景都跑一遍
      await page.setViewport({ width: 1100, height: 900 });
      for (const type of registered) {
        check((SAMPLES[type] || []).length >= 2, `组件 ${type} 的调试场景（debug/widget-samples.js 和 debug/samples/）至少要有两条`);
      }
      for (const type of Object.keys(SAMPLES).sort()) await runSamples(type);

      // 6. 画面引擎调试页（引擎没实现时会显示提示，但页面本身不能崩）
      await page.goto(base + 'debug/frame.html');
      await page.waitForSelector('#view');
      await sleep(300);
    noErrors('画面引擎调试页');
    }

    // 7. 相机实验室的任务：按正解设置要通过，按反解设置要不通过（R-07-03）
    await page.goto(base + 'debug/widgets.html');
    await page.waitForFunction(() => window.__ready === true);
    const mountLab = async (lessonId, section) => {
      await page.evaluate(
        (type, config, id, widgetId) => window.__mountConfig(type, config, id, widgetId),
        section.widget,
        section.config,
        lessonId,
        section.widget,
      );
      await page.waitForFunction(() => {
        const s = window.__widget && window.__widget.getState();
        return !!(s && s.frame);
      }, { timeout: 8000 });
    };
    const runSolution = async (solution, mission) => {
      await page.evaluate((set) => window.__widget.setSettings(set), solution.set);
      if (solution.dial) await page.evaluate(([kind, n]) => window.__dial(kind, n), solution.dial);
      return page.evaluate((id) => {
        const m = window.__widget.getState().missions.find((x) => x.id === id);
        return m ? { passed: m.passed, checks: m.checks.map((c) => `${c.type} ${c.passed ? '✓' : '✗'}`).join(' ') } : null;
      }, mission);
    };
    // 课文还没写到的地方，任务暂时不存在：先记成“待补”，最后合成一项检查，重做完成后必须是 0
    const pendingMissions = [];
    for (const [lessonId, items] of Object.entries(MISSION_SOLUTIONS)) {
      const lesson = LESSONS[lessonId];
      if (!lesson) {
        check(false, `任务正解表里有不存在的课：${lessonId}`);
        continue;
      }
      for (const item of items) {
        const section = lesson.sections.find((s) => s.type === 'widget' && s.id === item.widget);
        if (!section || !(section.config.missions || []).some((m) => m.id === item.mission)) {
          pendingMissions.push(`${lessonId}/${item.mission}`);
          continue;
        }
        await mountLab(lessonId, section);
        const hit = await runSolution(item.pass, item.mission);
        check(hit && hit.passed === true, `任务 ${lessonId}/${item.mission}：按正解没有通过（${hit ? hit.checks : '找不到这个任务'}）`);
        const miss = await runSolution(item.fail, item.mission);
        check(miss && miss.passed === false, `任务 ${lessonId}/${item.mission}：按反解却通过了（${miss ? miss.checks : ''}）`);
      }
      noErrors(`任务 ${lessonId}`);
    }
    check(pendingMissions.length === 0, `还有 ${pendingMissions.length} 个任务没写进课文：${pendingMissions.join('、')}`);

    // 7b. 任务灯的条件读得到（R-05-11）：每个条件的 key 必须是组件 getState() 里的一级字段，否则这盏灯永远亮不了
    for (const lesson of Object.values(LESSONS).filter(inStage)) {
      for (const section of lesson.sections.filter((s) => s.type === 'widget' && s.config && Array.isArray(s.config.goals))) {
        await page.evaluate((type, config, id, widgetId) => window.__mountConfig(type, config, id, widgetId), section.widget, section.config, lesson.id, section.id);
        await sleep(200);
        const missing = await page.evaluate((goals) => {
          const state = (window.__widget && window.__widget.getState()) || {};
          const out = [];
          for (const g of goals) for (const c of g.checks || []) if (!(c.key in state)) out.push(`${g.id} 的 ${c.key}`);
          return out;
        }, section.config.goals);
        check(missing.length === 0, `任务灯 ${lesson.id}/${section.id}：这些条件的 key 组件的 getState() 里没有：${missing.join('、')}`);
        noErrors(`任务灯 ${lesson.id}/${section.id}`);
      }
    }

    // 8. 相机实验室的渲染合帧和按键（R-07-04 到 R-07-06）
    const anyLesson = Object.values(LESSONS).find((l) => l.sections.some((s) => s.widget === 'camera-lab'));
    await mountLab(anyLesson.id, { widget: 'camera-lab', config: { sceneId: 'white-facade', initial: { mode: 'S' } } });
    const lab = () => page.evaluate(() => {
      const root = document.querySelector('.camera-lab');
      return { root: !!root, state: window.__widget.getState() };
    });
    await page.evaluate(() => window.__widget.setSettings({ mode: 'S', shutterLabel: '1/125', iso: 100, isoAuto: false, ecSteps: 0 }));
    const before = (await lab()).state.renders;
    await page.evaluate(() => window.__dial('main', 20));
    await sleep(120);
    const after = (await lab()).state.renders;
    check(after - before <= 10, `R-07-04：连打 20 格滚轮只该重画几次，实际重画了 ${after - before} 次`);
    await page.evaluate(() => {
      const root = document.querySelector('.camera-lab');
      const press = (repeat) => root.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', repeat, bubbles: true, cancelable: true }));
      press(false);
      press(true);
      press(true);
    });
    check((await lab()).state.shots === 1, `R-07-05：按住空格只该拍 1 张，实际拍了 ${(await lab()).state.shots} 张`);
    await page.evaluate(() => {
      const root = document.querySelector('.camera-lab');
      root.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', code: 'KeyI', bubbles: true, cancelable: true }));
    });
    check(await page.$eval('[data-role="btn-iso"]', (n) => n.dataset.held === 'true'), 'R-07-06：按住 I 键时 ISO 键应该处于按住状态');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    check(await page.$eval('[data-role="btn-iso"]', (n) => n.dataset.held !== 'true'), 'R-07-06：窗口失焦以后 ISO 键不该还处于按住状态');
    noErrors('相机实验室（合帧和按键）');
  } finally {
    await browser.close();
    server.close();
  }

  finish();
}

function finish() {
  console.log(`试玩：共 ${checks} 项检查，通过 ${checks - failures.length} 项。截图在 ${path.relative(process.cwd(), OUT)}\\`);
  if (failures.length) {
    console.error('\n没通过的：');
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('全部通过。');
}

main().catch((err) => {
  console.error('试玩没有跑起来：' + err.message);
  process.exit(1);
});
