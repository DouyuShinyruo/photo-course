// 无头浏览器试玩：用真的浏览器把每一课打开、点一遍，把每个组件的调试场景跑一遍。
// 保证三件事：页面不报错、进度能存下来、组件的行为和调试场景一致。
// 用法：node tools/playtest.mjs        截图存到 tools/screenshots/（这个目录不进 git）
// 前提：npm install（装 puppeteer-core），电脑上有 Edge 或 Chrome。
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, listen } from './serve.mjs';
import { launchBrowser } from './browser.mjs';
import { LESSONS } from '../data/lessons/index.js';
import { SAMPLES } from '../debug/widget-samples.js';
import { widgetTypes } from '../src/widgets/index.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'screenshots');
const failures = [];
let checks = 0;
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

    // 1. 课程地图和速查表
    await page.setViewport({ width: 1280, height: 800 });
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
      const label = `第 ${lesson.id} 课`;
      await page.goto(base + '#/lesson/' + lesson.id);
      await page.waitForSelector(`.lesson[data-lesson="${lesson.id}"]`);
      check((await page.$$('.section')).length === lesson.sections.length, `${label}：页面上的段落数和课文数据不一致`);
      if (i === 0) await page.screenshot({ path: path.join(OUT, 'lesson-desktop.png'), fullPage: true });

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

      // 作业清单和“标记学完”
      if (await page.$('[data-role="assignment-checklist"] input')) {
        await click('[data-role="assignment-checklist"] input');
        check(await page.evaluate((id) => window.__course.store.isChecked(id, 'assign-1'), lesson.id), `${label}：作业清单的勾选没有存下来`);
      }
      await click('[data-role="complete-lesson"]');
      check(await page.evaluate((id) => window.__course.store.isCompleted(id), lesson.id), `${label}：点“标记完成”没有存下来`);
      check(await page.$eval('[data-role="complete-lesson"]', (n) => n.disabled), `${label}：标记完成后按钮应该变灰`);
      await sleep(50);
      if (i === 0) await page.screenshot({ path: path.join(OUT, 'lesson-desktop-done.png'), fullPage: true });
      noErrors(label);
    }

    // 3. 学完以后回到地图，状态要变
    await page.goto(base + '#/');
    await page.waitForSelector('.map');
    for (const lesson of Object.values(LESSONS)) {
      const state = await page.$eval(`.lesson-row[data-lesson="${lesson.id}"] .state`, (n) => n.textContent);
      check(state.includes('已学完'), `课程地图：第 ${lesson.id} 课学完后应该显示“已学完”，实际是「${state}」`);
    }
    noErrors('课程地图（学完之后）');

    // 4. 手机宽度
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.goto(base + '#/');
    await page.waitForSelector('.map');
    await page.screenshot({ path: path.join(OUT, 'map-mobile.png') });
    await page.goto(base + '#/lesson/' + Object.keys(LESSONS)[0]);
    await page.waitForSelector('.lesson');
    await page.screenshot({ path: path.join(OUT, 'lesson-mobile.png') });
    noErrors('手机宽度');

    // 5. 组件调试台：每个登记过的组件、每条调试场景都跑一遍
    await page.setViewport({ width: 1100, height: 900 });
    for (const type of registered) {
      check((SAMPLES[type] || []).length >= 2, `组件 ${type} 在 debug/widget-samples.js 里至少要有两条调试场景`);
    }
    for (const type of Object.keys(SAMPLES).sort()) {
      await page.goto(base + `debug/widgets.html?w=${encodeURIComponent(type)}`);
      await page.waitForFunction(() => window.__ready === true, { timeout: 10000 });
      const names = await page.evaluate((t) => window.__samples(t), type);
      for (const [n, name] of names.entries()) {
        const label = `组件 ${type} · ${name}`;
        await page.evaluate((t, index) => window.__mount(t, index), type, n);
        for (const step of SAMPLES[type][n].steps) {
          if ('wait' in step) {
            await sleep(step.wait);
            continue;
          }
          if ('screenshot' in step) {
            await page.screenshot({ path: path.join(OUT, 'widgets', `${type}-${step.screenshot}.png`) });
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
    }

    // 6. 画面引擎调试页（引擎没实现时会显示提示，但页面本身不能崩）
    await page.goto(base + 'debug/frame.html');
    await page.waitForSelector('#view');
    await sleep(300);
    noErrors('画面引擎调试页');
  } finally {
    await browser.close();
    server.close();
  }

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
