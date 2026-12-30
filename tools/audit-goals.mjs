// 任务灯审计：课文里每一盏任务灯（相机实验室以外），从干净状态按“能过的解”操作一遍要亮，再按反例操作一遍要不亮。
// 试玩（tools/playtest.mjs）只检查每盏灯的 key 在组件状态里；相机实验室的任务有 --missions；这里补的是其余组件的正反解。
// 用法：node tools/audit-goals.mjs                 全部跑一遍，约 6 分钟
//       node tools/audit-goals.mjs --only=4-1-raw-workflow/recrop,4-3-local-texture/local-lab    只跑指定的几处（课文 id/组件 id）
// 明细写到 tools/screenshots/goals-audit.txt（这个目录不进 git）；有一盏灯找不到正解、找不到反例、干净状态就亮，或者页面报错，退出码是 1。
// 前提：npm install（装 puppeteer-core），电脑上有 Edge 或 Chrome。
// 怎么走的：在组件调试台（debug/widgets.html）里把带任务灯的组件挂起来，先清掉 localStorage 里的草稿，再用组件自己的控件操作：
//   滑杆、勾选框、预设按钮用网格搜索找一组取值；裁切框用鼠标拖手柄、方向键微调，主体落三分线的题按主体坐标直接解出框的位置和大小；
//   评图板、时间线、联系表、流程步骤、排序器、表单按课文写的步骤操作。6.4 的小册子要读 6.1 的提案和 6.4 的陈述草稿，
//   调试台每次挂载都会清空草稿，所以这两盏在课文页面上走真实流程，用真的文件选择框导入照片。
// 改了课文里的任务灯（加条件、改门槛）以后跑一次；改了组件的控件（data-role）以后，这里对应的控件定义也要跟着改。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, listen } from './serve.mjs';
import { findBrowser } from './browser.mjs';
import { LESSONS } from '../data/lessons/index.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(HERE, 'screenshots');
const OUT_JSON = path.join(OUT_DIR, 'goals-audit.json');
const OUT_TXT = path.join(OUT_DIR, 'goals-audit.txt');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

// ── 页面里的工具 ────────────────────────────────────────────────────────────
const INSTALL = () => {
  const A = (window.__audit = {
    scope() { return document.getElementById('mount') || document; },
    q(sel, nth = 0) { return this.scope().querySelectorAll(sel)[nth] || null; },
    count(sel) { return this.scope().querySelectorAll(sel).length; },
    click(sel, nth = 0) { const n = this.q(sel, nth); if (!n) return false; n.click(); return true; },
    setRange(sel, nth, value) {
      const n = this.q(sel, nth); if (!n) return false;
      n.value = String(value);
      n.dispatchEvent(new Event('input', { bubbles: true }));
      n.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    setCheck(sel, nth, value) {
      const n = this.q(sel, nth); if (!n) return false;
      n.checked = !!value;
      n.dispatchEvent(new Event('input', { bubbles: true }));
      n.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    type(sel, nth, text) {
      const n = this.q(sel, nth); if (!n) return false;
      n.focus(); n.value = '';
      for (const ch of String(text)) { n.value += ch; n.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' })); }
      n.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    state() { try { return window.__widget ? window.__widget.getState() : null; } catch { return null; } },
    goals() {
      const out = {};
      for (const li of this.scope().querySelectorAll('[data-role="goal-list"] > li[data-goal]')) {
        out[li.dataset.goal] = {
          passed: li.dataset.passed === 'true',
          held: li.dataset.held === 'true',
          checks: [...li.querySelectorAll('.goal-checks > li[data-check]')].map((c) => ({ key: c.dataset.check, passed: c.dataset.passed === 'true', text: c.textContent.trim() })),
        };
      }
      return out;
    },
    evalCheck(c, s) {
      const v = s ? s[c.key] : undefined;
      if (typeof v === 'number' && Number.isNaN(v)) return false;
      if (c.eq !== undefined) return v === c.eq;
      if (c.in !== undefined) return Array.isArray(c.in) && c.in.includes(v);
      let ok = true;
      if (c.min !== undefined) ok = ok && typeof v === 'number' && v >= c.min;
      if (c.max !== undefined) ok = ok && typeof v === 'number' && v <= c.max;
      return ok;
    },
    evalGoal(goal, s) { return goal.checks.every((c) => this.evalCheck(c, s)); },
    apply(c, v) {
      if (c.kind === 'range') return this.setRange(c.sel, c.nth || 0, v);
      if (c.kind === 'check') return this.setCheck(c.sel, c.nth || 0, v);
      if (c.kind === 'click') return this.click(c.sel, v);
      return false;
    },
    // 从当前状态出发由近到远枚举各控件的取值组合，找到第一组让这盏灯通过的取值
    grid(goal, controls, cap = 30000, prune = false, budgetMs = 90000) {
      const S = () => this.state();
      const started = Date.now();
      const base = S();
      const keys = new Set(goal.checks.map((c) => c.key));
      const history = [];   // 按实际发生的顺序记下每次设置，复现时照这个顺序再来一遍
      const set = (c, v) => { this.apply(c, v); history.push({ c, v }); };
      const ordered = [];
      for (const c of controls) {
        let values = c.values.slice();
        if (c.kind === 'range') {
          const n = this.q(c.sel, c.nth || 0); if (!n) continue;
          const cur = parseFloat(n.value);
          values.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur));
        } else if (c.kind === 'check') {
          const n = this.q(c.sel, c.nth || 0); if (!n) continue;
          values = [n.checked, !n.checked];
        } else if (c.kind === 'click' && !this.q(c.sel, 0)) continue;
        if (prune && c.kind !== 'click') {
          const changed = () => Object.keys({ ...base, ...S() }).filter((k) => JSON.stringify(base[k]) !== JSON.stringify(S()[k]));
          this.apply(c, values[values.length - 1]);
          const changedKeys = changed();
          this.apply(c, values[0]);
          if (!changedKeys.some((k) => keys.has(k))) continue;
        }
        ordered.push({ c, values });
      }
      const idx = ordered.map(() => 0);
      ordered.forEach((o) => set(o.c, o.values[0]));
      let n = 0;
      while (n++ < cap) {
        if (this.evalGoal(goal, S())) return { history, combos: n };
        if (Date.now() - started > budgetMs) return { timeout: true, history, combos: n };
        let i = 0;
        for (; i < ordered.length; i++) {
          idx[i] += 1;
          if (idx[i] < ordered[i].values.length) { set(ordered[i].c, ordered[i].values[idx[i]]); break; }
          idx[i] = 0; set(ordered[i].c, ordered[i].values[0]);
        }
        if (i === ordered.length) break;
      }
      return null;
    },
  });
  return true;
};

// ── Node 这边 ───────────────────────────────────────────────────────────────
const server = await listen(createServer(), 0);
const base = `http://127.0.0.1:${server.address().port}/`;
const puppeteer = (await import('puppeteer-core')).default;
// 和 tools/browser.mjs 一样的启动参数，只是把单次调用协议的超时放宽（网格搜索会在页面里跑一阵）
const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true, protocolTimeout: 600000, args: ['--no-first-run', '--disable-extensions', '--force-device-scale-factor=1', '--allow-file-access-from-files'] });
const report = [];
const problems = [];

async function main() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 900 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('页面异常：' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('控制台报错：' + m.text()));

  const mount = async (lesson, section) => {
    await page.evaluate((type, config, id, widgetId) => window.__mountConfig(type, config, id, widgetId), section.widget, section.config, lesson.id, section.id);
    await sleep(120);
  };
  const snap = () => page.evaluate(() => ({ state: window.__audit.state(), goals: window.__audit.goals() }));
  const sectionOf = (lessonId, sectionId) => {
    const lesson = LESSONS[lessonId];
    const section = lesson.sections.find((s) => s.id === sectionId);
    return { lesson, section };
  };

  // 一个场景：从干净的组件出发（先清掉 localStorage 里的草稿），按 steps 走，再看这盏灯亮不亮。expect: 'pass' | 'fail'
  const scenario = async (ref, goal, label, steps, expect, extra = {}) => {
    const { lesson, section } = ref;
    errors.length = 0;
    await page.evaluate(() => localStorage.clear());
    await mount(lesson, section);
    if (extra.setup) await extra.setup();
    const initial = await snap();
    try {
      await steps();
    } catch (e) {
      problems.push(`${lesson.id}/${section.id} ${goal.id} 「${label}」步骤出错：${e.message}`);
      return { label, ok: false, error: e.message };
    }
    await sleep(extra.wait ?? 60);
    const s = await snap();
    const g = s.goals[goal.id];
    if (!g) { problems.push(`${lesson.id}/${section.id} ${goal.id}「${label}」面板上找不到这盏灯`); return { label, ok: false, error: '面板上找不到这盏灯' }; }
    const lit = !!g.passed;
    const ok = expect === 'pass' ? lit && !(initial.goals[goal.id] && initial.goals[goal.id].passed) : !lit;
    const failedChecks = g.checks.filter((c) => !c.passed).map((c) => c.text);
    const nearMiss = expect === 'fail' && g && failedChecks.length === 1 ? failedChecks[0] : null;
    if (errors.length) problems.push(`${lesson.id}/${section.id} ${goal.id} 「${label}」页面报错：${errors.join(' | ')}`);
    return { label, ok, lit, nearMiss, initialLit: !!(initial.goals[goal.id] && initial.goals[goal.id].passed), state: s.state };
  };

  // 网格式搜索（滑杆、勾选框、按钮组合），找到解后从干净状态复现，再做一个反例
  const gridDriver = async (ref, rawControls, opt = {}) => {
    const { lesson, section } = ref;
    // 每个控件带上序号：经过页面传输后对象身份会变，去重要靠序号
    const controls = rawControls.map((c, i) => ({ ...c, id: i }));
    const replayHistory = async (history) => { for (const h of history) await page.evaluate((c, v) => window.__audit.apply(c, v), h.c, h.v); };
    for (const goal of section.config.goals) {
      const entry = { lesson: lesson.id, section: section.id, widget: section.widget, goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      await page.evaluate(() => localStorage.clear());
      await mount(lesson, section);
      const found = await page.evaluate((g, cs, cap, prune, budget) => window.__audit.grid(g, cs, cap, prune, budget), goal, controls, opt.cap ?? 30000, !!opt.prune, opt.budget ?? 90000);
      if (!found || found.timeout) { entry.note = found && found.timeout ? '网格搜索超时，没找到解' : '网格搜索没找到解'; continue; }
      // 复现时只保留每个控件的最后一次设置（按原来出现的先后）
      const minimal = [];
      for (const h of found.history) {
        const at = minimal.findIndex((m) => m.c.id === h.c.id);
        if (at >= 0) minimal.splice(at, 1);
        minimal.push({ c: controls[h.c.id], v: h.v });
      }
      const label = '设为 ' + minimal.map((h) => `${(h.c.sel.split('"')[1] || h.c.sel)}${h.c.nth ? '#' + h.c.nth : ''}=${h.c.kind === 'click' ? '第' + (h.v + 1) + '个' : h.v}`).join('，');
      entry.solutions.push(await scenario(ref, goal, label, () => replayHistory(minimal), 'pass', { wait: 80 }));
      // 反例：逐个把控件换成别的取值，找到第一组让灯不亮的
      let counter = null;
      for (const m of minimal) {
        const c = m.c;
        if (c.kind === 'check') continue;
        const alt = c.values.slice().filter((v) => v !== m.v).sort((a, b) => Math.abs(b - m.v) - Math.abs(a - m.v))[0];
        if (alt === undefined) continue;
        const hist = minimal.map((x) => (x.c === c ? { c, v: alt } : x));
        const r = await scenario(ref, goal, `${c.sel.split('"')[1] || c.sel}${c.nth ? '#' + c.nth : ''} 改成 ${c.kind === 'click' ? '第' + (alt + 1) + '个' : alt}（反例）`, () => replayHistory(hist), 'fail', { wait: 80 });
        entry.counters.push(r);
        if (r.ok) { counter = r; break; }
      }
      if (!counter) entry.note = '没找到只改一个控件的反例';
    }
  };
  const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-9; v += step) out.push(Math.round(v * 100) / 100); return out; };
  const clickCtl = (sel, n) => ({ kind: 'click', sel, values: Array.from({ length: n }, (_, i) => i) });
  const R = (role) => `[data-role="${role}"]`;

  // ── 取景裁切器：方向键移动、+/− 缩放、拖手柄只改一边 ───────────────────────
  const cropBox = () => page.evaluate(() => { const s = document.querySelector('[data-role="crop-stage"]'); s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const px = (v, lo, hi) => Math.min(Math.max(v, lo + 1), hi - 1);
  // 起点夹在舞台里（手柄可能正好在边上），终点可以拖出舞台：框会被裁切器自己夹到图边
  const drag = async (box, from, to) => {
    await page.mouse.move(px(box.x + from[0] * box.w, box.x, box.x + box.w), px(box.y + from[1] * box.h, box.y, box.y + box.h));
    await page.mouse.down();
    await page.mouse.move(box.x + to[0] * box.w, box.y + to[1] * box.h, { steps: 8 });
    await page.mouse.up();
    await sleep(20);
  };
  const st = () => page.evaluate(() => window.__audit.state());
  const moveFrame = async (dx, dy) => { const s = await st(); const box = await cropBox(); await drag(box, [s.x + s.w / 2, s.y + s.h / 2], [s.x + s.w / 2 + dx, s.y + s.h / 2 + dy]); };
  const dragEdge = async (handle, dx, dy) => {
    const s = await st(); const box = await cropBox();
    const at = { e: [s.x + s.w, s.y + s.h / 2], s: [s.x + s.w / 2, s.y + s.h], se: [s.x + s.w, s.y + s.h] }[handle];
    await drag(box, at, [at[0] + dx, at[1] + dy]);
  };
  // 范围的中间；只有一边时往里让一点（span 是这个方向上框的尺寸，用来不越界）
  const inR = (v, c) => !!c && (c.min === undefined || v >= c.min) && (c.max === undefined || v <= c.max);
  const hasR = (c) => !!c && (c.min !== undefined || c.max !== undefined);
  const targetOf = (c, cur, span) => {
    if (!hasR(c)) return null;
    if (c.min !== undefined && c.max !== undefined) return (c.min + c.max) / 2;
    if (c.min !== undefined) return Math.min(1 - span, c.min + Math.max(0.015, (1 - span - c.min) * 0.3));
    return Math.max(0, c.max - Math.max(0.015, c.max * 0.3));
  };
  const moveToAbs = async (tx, ty) => {
    for (let i = 0; i < 2; i++) {
      const s = await st();
      const dx = tx - s.x, dy = ty - s.y;
      if (Math.abs(dx) < 0.004 && Math.abs(dy) < 0.004) break;
      await moveFrame(dx, dy);
    }
  };
  const marginIn = (v, c) => (hasR(c) ? Math.min(c.max === undefined ? 9 : c.max - v, c.min === undefined ? 9 : v - c.min) : 9);
  // 把框拖到指定的宽高（锁了比例时拖右下角等比缩放），拖完再修正一两轮
  const setSize = async (w, h, lock) => {
    for (let i = 0; i < 3; i++) {
      const s = await st();
      if (Math.abs(w - s.w) < 0.006 && Math.abs(h - s.h) < 0.006) break;
      if (lock) await dragEdge('se', (w - s.w + (h - s.h)) / 2, (w - s.w + (h - s.h)) / 2);
      else {
        if (Math.abs(w - s.w) > 0.006) await dragEdge('e', w - s.w, 0);
        const t = await st();
        if (Math.abs(h - t.h) > 0.006) await dragEdge('s', 0, h - t.h);
      }
    }
  };
  // 尺寸：宽、高各自拖到范围的中间，再拖右下角整体缩放校正“占画面比例”
  const fitSize = async (ck) => {
    for (let round = 0; round < 3; round++) {
      let s = await st();
      const tw = targetOf(ck.w, s.w, 0), th = targetOf(ck.h, s.h, 0);
      if (tw !== null && Math.abs(tw - s.w) > 0.006) await dragEdge('e', tw - s.w, 0);
      s = await st();
      if (th !== null && Math.abs(th - s.h) > 0.006) await dragEdge('s', 0, th - s.h);
      if (hasR(ck.fillRatio)) {
        for (let i = 0; i < 6; i++) {
          s = await st();
          if (inR(s.fillRatio, ck.fillRatio) && inR(s.w, ck.w) && inR(s.h, ck.h)) break;
          const want = targetOf(ck.fillRatio, s.fillRatio, 0) ?? s.fillRatio;
          const d = (want - s.fillRatio) / Math.max(0.1, s.w + s.h);
          await dragEdge('se', d, d);
        }
      }
      s = await st();
      if (inR(s.w, ck.w) && inR(s.h, ck.h) && inR(s.fillRatio, ck.fillRatio)) break;
    }
  };
  // 主体落三分线：量出离最近交点差多少，再挪过去（最多三轮）
  const thirdsRefine = async (ck, subject, evalNow) => {
    const near = (v) => (Math.abs(v - 1 / 3) < Math.abs(v - 2 / 3) ? 1 / 3 : 2 / 3);
    for (let i = 0; i < 3 && !(await evalNow()); i++) {
      const s = await st();
      const rx = (subject.x - s.x) / s.w, ry = (subject.y - s.y) / s.h;
      let nx = s.x + (rx - near(rx)) * s.w, ny = s.y + (ry - near(ry)) * s.h;
      if (hasR(ck.x)) nx = Math.min(Math.max(nx, ck.x.min ?? 0), ck.x.max ?? 1);
      if (hasR(ck.y)) ny = Math.min(Math.max(ny, ck.y.min ?? 0), ck.y.max ?? 1);
      await moveToAbs(nx, ny);
    }
  };
  // 主体要落三分线交点的题：按主体坐标直接解出所有可行的 (x, y, w, h)，离各范围边界越远越靠前
  const thirdCandidates = (ck, subject, lock) => {
    const out = [];
    const grid = range(0.06, 1, 0.02);
    for (const kx of [1 / 3, 2 / 3]) {
      for (const ky of [1 / 3, 2 / 3]) {
        for (const w of grid) {
          for (const h of lock ? [w / lock] : grid) {
            const x = subject.x - kx * w, y = subject.y - ky * h;
            if (x < -1e-9 || y < -1e-9 || x + w > 1 + 1e-9 || y + h > 1 + 1e-9 || h > 1) continue;
            if (![inR(x, ck.x), inR(y, ck.y), inR(w, ck.w), inR(h, ck.h), inR(w * h, ck.fillRatio)].every((ok, i2) => ok || !hasR([ck.x, ck.y, ck.w, ck.h, ck.fillRatio][i2]))) continue;
            const margin = Math.min(marginIn(x, ck.x), marginIn(y, ck.y), marginIn(w, ck.w), marginIn(h, ck.h), marginIn(w * h, ck.fillRatio));
            out.push({ x, y, w, h, margin });
          }
        }
      }
    }
    out.sort((a, b) => b.margin - a.margin);
    // 取前几个，位置彼此拉开一点，别都是同一处的小变体
    const picked = [];
    for (const c of out) {
      if (picked.every((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) + Math.abs(p.w - c.w) + Math.abs(p.h - c.h) > 0.12)) picked.push(c);
      if (picked.length >= 14) break;
    }
    return picked;
  };
  const cropSolve = async (ref, goal, trace) => {
    const ck = Object.fromEntries(goal.checks.map((c) => [c.key, c]));
    const config = ref.section.config;
    const subject = config.subject;
    const evalNow = () => page.evaluate((g) => window.__audit.evalGoal(g, window.__audit.state()), goal);
    const log = async (m) => { if (trace) trace.push(m + ' ' + JSON.stringify(await st())); };
    // 1. 比例预设
    let lock = false;
    if (ck.aspect && ck.aspect.eq !== undefined && (config.presets || []).length) {
      let best = -1; let err = 1e9;
      config.presets.forEach((p, i) => { const e = Math.abs(p.rect.w / p.rect.h - ck.aspect.eq); if (e < err) { err = e; best = i; } });
      if (best >= 0) await page.evaluate((n) => window.__audit.click('[data-role="crop-preset"]', n), best);
      await sleep(30);
      lock = true;
    } else if (config.aspect) lock = true;
    await log('start');
    // 2. 主体落三分线：直接解
    if (subject && ck.subjectOnThird && ck.subjectOnThird.eq === true) {
      for (const c of thirdCandidates(ck, subject, lock)) {
        await setSize(c.w, c.h, lock);
        await moveToAbs(c.x, c.y);
        await log('third-candidate');
        if (await evalNow()) return;
        await thirdsRefine(ck, subject, evalNow);
        await log('third-refine');
        if (await evalNow()) return;
      }
    }
    // 3. 其余的题：位置候选 = 范围的中间 / 主体居中 / 把主体关在框外，越界的夹到边上；有尺寸要求却没有位置要求时先去四个角
    const cands = (axis, s) => {
      const span = axis === 'x' ? s.w : s.h, sub = axis === 'x' ? subject?.x : subject?.y, cur = axis === 'x' ? s.x : s.y;
      const c = ck[axis], list = [];
      const rangeT = targetOf(c, cur, span);
      if (rangeT !== null) list.push(rangeT);
      if (subject && ck.subjectInFrame && ck.subjectInFrame.eq === true) list.push(sub - span / 2);
      if (subject && ck.subjectInFrame && ck.subjectInFrame.eq === false) list.push(sub + span / 2 + 0.06, sub - span / 2 - 0.06);
      const fit = (v) => Math.min(Math.max(v, c && c.min !== undefined ? c.min : 0), Math.min(1 - span, c && c.max !== undefined ? c.max : 1 - span));
      const good = [...new Set(list.map((v) => Math.round(fit(v) * 1000) / 1000))];
      return good.length ? good : [cur];
    };
    const s0 = await st();
    const xs = cands('x', s0), ys = cands('y', s0);
    const corners = (hasR(ck.w) || hasR(ck.h) || hasR(ck.fillRatio)) && !hasR(ck.x) && !hasR(ck.y) ? [[0, 0], [1 - s0.w, 0], [0, 1 - s0.h], [1 - s0.w, 1 - s0.h]] : [];
    const positions = [...corners, ...ys.flatMap((ty) => xs.map((tx) => [tx, ty]))];
    for (const [tx, ty] of positions) {
      await moveToAbs(tx, ty);
      await fitSize(ck);
      await log('pos+size');
      if (await evalNow()) return;
      // 尺寸没到位、框又顶到了图边：先往另一边让，再放大（最多两回）
      for (let i = 0; i < 2 && !(await evalNow()); i++) {
        const s = await st();
        const needH = hasR(ck.h) && !inR(s.h, ck.h) && s.y + s.h > 0.995;
        const needW = hasR(ck.w) && !inR(s.w, ck.w) && s.x + s.w > 0.995;
        if (!needH && !needW) break;
        const th = needH ? targetOf(ck.h, s.h, 0) : s.h, tw = needW ? targetOf(ck.w, s.w, 0) : s.w;
        await moveToAbs(needW ? Math.max(ck.x?.min ?? 0, 1 - tw) : s.x, needH ? Math.max(ck.y?.min ?? 0, 1 - th) : s.y);
        await fitSize(ck);
        await log('make-room');
        if (await evalNow()) return;
      }
      if (subject && ck.subjectInFrame && ck.subjectInFrame.eq === true) {
        const s = await st();
        const txs = cands('x', s), tys = cands('y', s);
        for (const y2 of tys) { for (const x2 of txs) { await moveToAbs(x2, y2); if (await evalNow()) return; } }
        await log('center');
        if (await evalNow()) return;
      }
    }
    await log('end');
  };
  // 反例：按解的约束，把框挪到范围外最远的一边，或者把尺寸拉出范围
  const cropBreak = async (ref, goal) => {
    const ck = Object.fromEntries(goal.checks.map((c) => [c.key, c]));
    if (ck.aspect && ck.aspect.eq !== undefined) { await page.evaluate(() => window.__audit.click('[data-role="crop-reset"]')); return; }
    const s = await st();
    const far = (c, cur, span) => {
      if (!hasR(c)) return null;
      if (c.max !== undefined && c.max < 1 - span - 0.05) return 1 - span;
      if (c.min !== undefined && c.min > 0.05) return 0;
      return null;
    };
    const bx = far(ck.x, s.x, s.w), by = far(ck.y, s.y, s.h);
    if (bx !== null || by !== null) { await moveToAbs(bx ?? s.x, by ?? s.y); return; }
    if (ck.h && ck.h.min !== undefined) { await dragEdge('s', 0, 0.2 - s.h); return; }
    if (ck.w && ck.w.min !== undefined) { await dragEdge('e', 0.2 - s.w, 0); return; }
    if (ck.h && ck.h.max !== undefined) { await dragEdge('s', 0, 1 - s.y - s.h + 0.05); return; }
    if (ck.w && ck.w.max !== undefined) { await dragEdge('e', 1 - s.x - s.w + 0.05, 0); return; }
    if (hasR(ck.fillRatio)) { const d = ck.fillRatio.max !== undefined ? 0.3 : -0.3; await dragEdge('se', d, d); return; }
    await moveFrame(0.3, 0.3);
  };
  const cropDriver = async (ref) => {
    const hold = !!ref.section.config.holdGoals || ref.section.config.goals.some((g) => g.hold);
    for (const goal of ref.section.config.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'crop-frame', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      const trace = [];
      const sol = await scenario(ref, goal, '拖动裁切框到解', () => cropSolve(ref, goal, trace), 'pass', { wait: 80 });
      entry.solutions.push(sol);
      if (!sol.ok) { entry.note = '控制器没走到解（可能是搜索不够，也可能这盏灯走不到）'; entry.trace = trace; }
      // 亮过就保持的灯，反例只能从干净状态走；不保持的灯，走到解再偏出去也要灭
      entry.counters.push(await scenario(ref, goal, hold ? '干净状态直接把框挪到范围外（反例）' : '走到解以后再故意偏出去（反例）', hold ? () => cropBreak(ref, goal) : async () => { await cropSolve(ref, goal); await cropBreak(ref, goal); }, 'fail', { wait: 80 }));
      entry.counters.push(await scenario(ref, goal, '只把框往右下挪（反例）', () => moveFrame(0.15, 0.15), 'fail', { wait: 80 }));
    }
  };
  const rate = (n) => page.evaluate((n) => { const groups = [...new Set([...document.querySelectorAll('[data-role="rb-rate"]')].map((b) => b.dataset.lesson))]; for (const id of groups.slice(0, n)) { const b = document.querySelectorAll(`[data-role="rb-rate"][data-lesson="${id}"]`)[2]; if (b) b.click(); } }, n);
  const note = (n, text) => page.evaluate((n, text) => { const inputs = document.querySelectorAll('[data-role="rb-note"]'); for (const el of [...inputs].slice(0, n)) { el.focus(); el.value = text; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } }, n, text);
  const totalGroups = () => page.evaluate(() => new Set([...document.querySelectorAll('[data-role="rb-rate"]')].map((b) => b.dataset.lesson)).size);
  const reviewDriver = async (ref) => {
    const total = await (async () => { await mount(ref.lesson, ref.section); return totalGroups(); })();
    const TEXT = '现在会把主体放到三分线交点，曝光减半档。';
    for (const goal of ref.section.config.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'review-board', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      const needAll = goal.checks.some((c) => c.key === 'done');
      const needNotes = goal.checks.some((c) => c.key === 'notes');
      const needRated = goal.checks.some((c) => c.key === 'rated');
      const run = (k, notes) => async () => { await rate(k); if (notes) await note(notes, TEXT); };
      if (needAll) {
        entry.solutions.push(await scenario(ref, goal, `全部 ${total} 项都打分`, run(total, needNotes ? 3 : 0), 'pass'));
        entry.counters.push(await scenario(ref, goal, `只给 ${total - 1} 项打分（反例）`, run(total - 1, needNotes ? 3 : 0), 'fail'));
      } else {
        const k = needRated ? Math.max(3, ...(goal.checks.filter((c) => c.key === 'rated').map((c) => c.min || 0))) : 0;
        entry.solutions.push(await scenario(ref, goal, `给 ${k} 项打分、写 ${Math.max(3, ...(goal.checks.filter((c) => c.key === 'notes').map((c) => c.min || 0)))} 条评语`, run(k, Math.max(3, ...(goal.checks.filter((c) => c.key === 'notes').map((c) => c.min || 0)))), 'pass'));
        entry.counters.push(await scenario(ref, goal, '少一项打分、少一条评语（反例）', run(k - 1, needNotes ? 2 : 0), 'fail'));
      }
      if (!needNotes && needRated) entry.counters.push(await scenario(ref, goal, `只给 ${total - 1} 项打分（反例）`, run(total - 1, 0), 'fail'));
    }
  };

  // ── 时间线 ────────────────────────────────────────────────────────────────
  const visitNodes = (from, to) => page.evaluate(([a, b]) => { const ns = document.querySelectorAll('[data-role="timeline-node"]'); for (let i = a; i <= b && i < ns.length; i++) ns[i].click(); }, [from, to]);
  const timelineDriver = async (ref) => {
    const total = await (async () => { await mount(ref.lesson, ref.section); return page.evaluate(() => document.querySelectorAll('[data-role="timeline-node"]').length); })();
    for (const goal of ref.section.config.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'timeline', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      const ck = Object.fromEntries(goal.checks.map((c) => [c.key, c]));
      const needAll = ck.done && ck.done.eq === true;
      const minVisit = Math.max(1, ck.visitedCount ? ck.visitedCount.min || 0 : 0);
      const targetIdx = ck.index ? (ck.index.eq !== undefined ? ck.index.eq : ck.index.min || 0) : null;
      if (needAll && targetIdx === null) {
        entry.solutions.push(await scenario(ref, goal, `把 ${total} 个节点从头看到尾`, () => visitNodes(0, total - 1), 'pass'));
        entry.counters.push(await scenario(ref, goal, `只看 ${Math.max(1, total - 1)} 个节点（反例）`, () => visitNodes(0, total - 2), 'fail'));
      } else if (needAll && targetIdx !== null) {
        entry.solutions.push(await scenario(ref, goal, `全部看完，再回到第 ${targetIdx + 1} 格`, async () => { await visitNodes(0, total - 1); await visitNodes(targetIdx, targetIdx); }, 'pass'));
        entry.counters.push(await scenario(ref, goal, `回到第 ${targetIdx + 1} 格但只看过 ${minVisit - 1} 个节点（反例）`, async () => { await visitNodes(0, Math.max(0, minVisit - 2)); await visitNodes(targetIdx, targetIdx); }, 'fail'));
      } else if (targetIdx !== null) {
        const visitTo = Math.max(minVisit - 1, targetIdx);
        entry.solutions.push(await scenario(ref, goal, `从头看到第 ${visitTo + 1} 格，再回到第 ${targetIdx + 1} 格`, async () => { await visitNodes(0, visitTo); await visitNodes(targetIdx, targetIdx); }, 'pass'));
        entry.counters.push(await scenario(ref, goal, `回到第 ${targetIdx + 1} 格，但看过的节点不够（反例）`, async () => { const upto = Math.max(0, minVisit - 2); await visitNodes(0, upto); if (targetIdx <= upto) await visitNodes(targetIdx, targetIdx); }, 'fail'));
      } else {
        entry.solutions.push(await scenario(ref, goal, `从头看 ${minVisit} 个节点`, () => visitNodes(0, minVisit - 1), 'pass'));
        entry.counters.push(await scenario(ref, goal, `只看 ${minVisit - 1} 个节点（反例）`, () => visitNodes(0, Math.max(0, minVisit - 2)), 'fail'));
      }
    }
  };

  // ── 联系表：导入 → 保留几张 → 生成 ───────────────────────────────────────
  const importFiles = (n, then) => page.evaluate(([names, then]) => window.__step({ files: { names, then } }), [Array.from({ length: n }, (_, i) => `p${String(i + 1).padStart(2, '0')}.jpg`), then]);
  const keepExactly = (k) => page.evaluate((k) => { const items = [...document.querySelectorAll('[data-role="cs-item"]')]; const kept = items.filter((it) => it.dataset.kept === 'true').length; const on = [...document.querySelectorAll('[data-role="cs-toggle"]')]; let cur = kept; for (const b of on) { if (cur === k) break; const isKept = b.dataset.kept === 'true'; if (!isKept && cur < k) { b.click(); cur += 1; } else if (isKept && cur > k) { b.click(); cur -= 1; } } }, k);
  const contactDriver = async (ref) => {
    const imp = ref.section.config.goals.find((g) => g.checks.some((c) => c.key === 'imported'));
    const keep = ref.section.config.goals.find((g) => g.checks.some((c) => c.key === 'keptCount'));
    const gen = ref.section.config.goals.find((g) => g.checks.some((c) => c.key === 'generated'));
    const impMin = imp ? Math.max(...imp.checks.filter((c) => c.key === 'imported').map((c) => c.min || 0)) : 1;
    const [kMin, kMax] = keep ? [Math.max(...keep.checks.filter((c) => c.key === 'keptCount').map((c) => c.min || 0)), Math.min(...keep.checks.filter((c) => c.key === 'keptCount').map((c) => c.max ?? 99))] : [0, 99];
    const K = Math.ceil((kMin + kMax) / 2);
    const N = impMin + 2;
    const flow = (n, k, generate) => async () => { await importFiles(n, '[data-role="cs-import"]'); await sleep(500); if (k !== null) await keepExactly(k); if (generate) await page.evaluate(() => window.__audit.click('[data-role="cs-generate"]')); await sleep(150); };
    for (const goal of ref.section.config.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'contact-sheet', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      entry.solutions.push(await scenario(ref, goal, `导入 ${N} 张、留 ${K} 张、生成联系表`, flow(N, K, true), 'pass', { wait: 200 }));
      if (goal === imp) entry.counters.push(await scenario(ref, goal, `只导入 ${impMin - 1} 张（反例）`, flow(impMin - 1, null, false), 'fail', { wait: 200 }));
      if (goal === keep) entry.counters.push(await scenario(ref, goal, `导入 ${N} 张但留 ${kMax + 1} 张（反例）`, flow(N, kMax + 1, true), 'fail', { wait: 200 }));
      if (goal === gen) entry.counters.push(await scenario(ref, goal, `导入并挑片，但不点生成（反例）`, flow(N, K, false), 'fail', { wait: 200 }));
      if (!entry.counters.length) entry.counters.push(await scenario(ref, goal, `导入 ${impMin - 1} 张（反例）`, flow(impMin - 1, null, false), 'fail', { wait: 200 }));
    }
  };

  // ── 流程步骤：先把顺序排对，再把五步都点开 ───────────────────────────────
  const sortWorkflow = (target) => page.evaluate((target) => {
    for (let p = 0; p < target.length; p++) {
      for (let guard = 0; guard < 12; guard++) {
        const order = window.__widget.getState().order;
        const i = order.indexOf(target[p]);
        if (i === p) break;
        const row = document.querySelectorAll('[data-role="step"]')[i];
        if (!row) break;
        row.click();
        const btn = document.querySelector(i > p ? '[data-role="step-up"]' : '[data-role="step-down"]');
        if (btn) btn.click();
      }
    }
  }, target);
  const openSteps = (n) => page.evaluate((n) => { const bs = document.querySelectorAll('[data-role="step-btn"]'); for (let i = 0; i < n && i < bs.length; i++) bs[i].click(); }, n);
  const workflowDriver = async (ref) => {
    const target = ref.section.config.steps.map((s) => s.id);
    for (const goal of ref.section.config.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'workflow-steps', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      const needOrder = goal.checks.some((c) => c.key === 'orderCorrect');
      if (needOrder) {
        entry.solutions.push(await scenario(ref, goal, '把五步排回正确顺序', () => sortWorkflow(target), 'pass'));
        // 排对的那一下就进入逐步讲解，顺序不能再改，所以反例用还没排对的初始状态
        entry.counters.push(await scenario(ref, goal, '不动，保持打乱的顺序（反例）', () => {}, 'fail'));
      } else {
        entry.solutions.push(await scenario(ref, goal, '排对顺序，再把五步从头点到尾', async () => { await sortWorkflow(target); await openSteps(5); }, 'pass'));
        entry.counters.push(await scenario(ref, goal, '排对顺序，只点开四步（反例）', async () => { await sortWorkflow(target); await openSteps(4); }, 'fail'));
      }
    }
  };

  // ── 排序器 ────────────────────────────────────────────────────────────────
  const sortSequence = (fixed) => page.evaluate((fixed) => {
    for (let p = 0; p < fixed.length; p++) {
      for (let guard = 0; guard < 12; guard++) {
        const order = window.__widget.getState().order;
        const i = order.indexOf(fixed[p]);
        if (i <= p) break;
        const item = document.querySelector(`[data-role="seq-item"][data-id="${fixed[p]}"]`);
        const btn = item && item.querySelector('[data-role="seq-left"]');
        if (!btn || btn.disabled) break;
        btn.click();
      }
    }
  }, fixed);
  const sequenceDriver = async (ref) => {
    const cfg = ref.section.config;
    for (const goal of cfg.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'sequence-sorter', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      const ck = Object.fromEntries(goal.checks.map((c) => [c.key, c]));
      if (ck.orderCorrect) {
        entry.solutions.push(await scenario(ref, goal, '用“向左移”把六张排成故事顺序', () => sortSequence(cfg.fixedOrder), 'pass'));
        entry.counters.push(await scenario(ref, goal, '排对以后把排头往右挪一格（反例）', async () => { await sortSequence(cfg.fixedOrder); await page.evaluate(() => document.querySelector('[data-role="seq-item"] [data-role="seq-right"]').click()); }, 'fail'));
      } else if (ck.first || ck.last) {
        entry.solutions.push(await scenario(ref, goal, '排头标成开头、排尾标成结尾', async () => { await sortSequence(cfg.fixedOrder); await page.evaluate(() => document.querySelector('[data-role="seq-item"] [data-role="seq-first"]').click()); await page.evaluate(() => { const items = document.querySelectorAll('[data-role="seq-item"]'); items[items.length - 1].querySelector('[data-role="seq-last"]').click(); }); }, 'pass'));
        entry.counters.push(await scenario(ref, goal, '只标开头（反例）', async () => { await sortSequence(cfg.fixedOrder); await page.evaluate(() => document.querySelector('[data-role="seq-item"] [data-role="seq-first"]').click()); }, 'fail'));
      } else if (ck.count) {
        const [cMin, cMax] = [ck.count.min ?? 0, ck.count.max ?? 99];
        const N = Math.ceil((cMin + cMax) / 2);
        entry.solutions.push(await scenario(ref, goal, `导入 ${N} 张`, async () => { await importFiles(N, '[data-role="seq-import"]'); await sleep(500); }, 'pass', { wait: 150 }));
        entry.counters.push(await scenario(ref, goal, `导入 ${cMax + 1} 张（反例）`, async () => { await importFiles(cMax + 1, '[data-role="seq-import"]'); await sleep(500); }, 'fail', { wait: 150 }));
      } else if (ck.exported) {
        entry.solutions.push(await scenario(ref, goal, '导入 10 张、挪一下、导出', async () => { await importFiles(10, '[data-role="seq-import"]'); await sleep(500); await page.evaluate(() => document.querySelector('[data-role="seq-item"] [data-role="seq-right"]').click()); await page.evaluate(() => window.__step({ clipboard: 'stub' })); await page.evaluate(() => window.__audit.click('[data-role="seq-export"]')); await sleep(100); }, 'pass', { wait: 150 }));
        entry.counters.push(await scenario(ref, goal, '挪了但没导出（反例）', async () => { await importFiles(10, '[data-role="seq-import"]'); await sleep(500); await page.evaluate(() => document.querySelector('[data-role="seq-item"] [data-role="seq-right"]').click()); }, 'fail', { wait: 150 }));
      }
    }
  };

  // ── 表单模板：填示例 → 复制 ──────────────────────────────────────────────
  const formDriver = async (ref) => {
    const fields = await (async () => { await mount(ref.lesson, ref.section); return page.evaluate(() => document.querySelectorAll('[data-role="form-field"]').length); })();
    const TEXT = '把画面里的路留给走进来的人，店面的灯是唯一的暖色，等他在门口停下来的那一下。';
    for (const goal of ref.section.config.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'form-template', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      const ck = Object.fromEntries(goal.checks.map((c) => [c.key, c]));
      const example = () => page.evaluate(() => window.__audit.click('[data-role="form-example"]'));
      const copy = async () => { await page.evaluate(() => window.__step({ clipboard: 'stub' })); await page.evaluate(() => window.__audit.click('[data-role="form-copy"]')); await sleep(80); };
      if (ck.copied) {
        entry.solutions.push(await scenario(ref, goal, '填入示例，再复制', async () => { await example(); await copy(); }, 'pass', { wait: 120 }));
        entry.counters.push(await scenario(ref, goal, '填了但没点复制（反例）', example, 'fail', { wait: 120 }));
      } else if (ck.filled) {
        entry.solutions.push(await scenario(ref, goal, '四栏都写满', async () => { for (let i = 0; i < fields; i++) await page.evaluate((i, t) => window.__audit.type('[data-role="form-field"]', i, t), i, TEXT + TEXT); }, 'pass', { wait: 120 }));
        entry.counters.push(await scenario(ref, goal, '只写两栏（反例）', async () => { for (let i = 0; i < 2; i++) await page.evaluate((i, t) => window.__audit.type('[data-role="form-field"]', i, t), i, TEXT + TEXT); }, 'fail', { wait: 120 }));
      } else if (ck.ok) {
        entry.solutions.push(await scenario(ref, goal, '填入示例', example, 'pass', { wait: 120 }));
        entry.counters.push(await scenario(ref, goal, '写一句太短的话（反例）', () => page.evaluate((t) => window.__audit.type('[data-role="form-field"]', 0, t), TEXT), 'fail', { wait: 120 }));
      }
    }
  };

  // ── 色轮：点一下选中色相 ─────────────────────────────────────────────────
  const wheelDriver = async (ref) => {
    for (const goal of ref.section.config.goals) {
      const entry = report.find((e) => e.lesson === ref.lesson.id && e.section === ref.section.id && e.goal === goal.id);
      const ck = Object.fromEntries(goal.checks.map((c) => [c.key, c]));
      if (!ck.baseHue || ck.baseHue.min === undefined || entry.solutions.some((s) => s.ok)) continue;
      const schemeIdx = ck.scheme ? ['mono', 'analogous', 'complementary', 'triadic'].indexOf(ck.scheme.eq) : -1;
      let hue = Math.round((ck.baseHue.min + (ck.baseHue.max ?? ck.baseHue.min + 20)) / 2);
      const clickWheel = async (deg) => {
        if (schemeIdx >= 0) await page.evaluate((n) => window.__audit.click('[data-role="scheme-btn"]', n), schemeIdx);
        const box = await page.evaluate(() => { const w = document.querySelector('#mount canvas, #mount .cb-wheel, #mount [data-role*="wheel"]'); if (!w) return null; w.scrollIntoView({ block: 'center' }); const r = w.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
        if (!box) throw new Error('找不到色轮');
        const a = (deg * Math.PI) / 180;
        const rr = Math.min(box.w, box.h) * 0.4;
        await page.mouse.click(box.x + box.w / 2 + rr * Math.cos(a), box.y + box.h / 2 - rr * Math.sin(a));
        await sleep(40);
      };
      const sol = await scenario(ref, goal, `选方案，再在色轮上点 ${hue}°`, () => clickWheel(hue), 'pass', { wait: 80 });
      entry.solutions.push(sol);
      if (sol.ok) entry.note = '';
      const outHue = ck.baseHue.max !== undefined ? ck.baseHue.max + 30 : ck.baseHue.min - 30;
      entry.counters.push(await scenario(ref, goal, `方案对，色相点在 ${outHue}°（反例）`, () => clickWheel(((outHue % 360) + 360) % 360), 'fail', { wait: 80 }));
    }
  };

  // ── 局部实验室：前景蒙版要把椭圆挪到主体上再拉幅度；天空蒙版往下拉 ──────────
  const localDriver = async (ref) => {
    const keys = (sel, key, n) => page.evaluate(([sel, key, n]) => { const el = document.querySelector(sel); if (!el) return; for (let i = 0; i < n; i++) el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); }, [sel, key, n]);
    const setAmount = (v) => page.evaluate((v) => window.__audit.setRange('[data-role="local-slider"]', 0, v), v);
    const subjectLuma = async () => (await st()).subjectLuma;
    const moveEllipse = async () => { await keys('.loc-shape', 'ArrowRight', 15); await keys('.loc-shape', 'ArrowDown', 2); await keys('.loc-grip[data-handle="size"]', 'ArrowRight', 3); };
    for (const goal of ref.section.config.goals) {
      const entry = { lesson: ref.lesson.id, section: ref.section.id, widget: 'local-lab', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
      report.push(entry);
      const ck = Object.fromEntries(goal.checks.map((c) => [c.key, c]));
      if (ck.mask && ck.mask.eq === 'subject') {
        entry.solutions.push(await scenario(ref, goal, '前景蒙版 → 椭圆挪到两个人身上 → 幅度往上拉到够亮', async () => { await page.evaluate(() => window.__audit.click('[data-role="local-mask"]', 0)); await moveEllipse(); for (const v of [0.4, 0.6, 0.8, 1, 1.2, 1.5, 2]) { await setAmount(v); await sleep(80); if ((await subjectLuma()) >= ck.subjectLuma.min) break; } }, 'pass', { wait: 150 }));
        entry.counters.push(await scenario(ref, goal, '原来的绕法：天空蒙版猛拉幅度（反例）', async () => { await page.evaluate(() => window.__audit.click('[data-role="local-mask"]', 1)); await setAmount(0.8); }, 'fail', { wait: 150 }));
        entry.counters.push(await scenario(ref, goal, '前景蒙版、椭圆没挪、幅度也不拉（反例）', async () => { await setAmount(0.3); }, 'fail', { wait: 150 }));
      } else {
        entry.solutions.push(await scenario(ref, goal, '天空蒙版，幅度往下拉', async () => { await page.evaluate(() => window.__audit.click('[data-role="local-mask"]', 1)); await setAmount(-0.2); }, 'pass', { wait: 150 }));
        entry.counters.push(await scenario(ref, goal, '天空蒙版，幅度往上拉（反例）', async () => { await page.evaluate(() => window.__audit.click('[data-role="local-mask"]', 1)); await setAmount(2); }, 'fail', { wait: 150 }));
      }
    }
  };

  // ── 开跑 ──────────────────────────────────────────────────────────────────
  await page.goto(base + 'debug/widgets.html');
  await page.waitForFunction(() => window.__ready === true, { timeout: 10000 });
  await page.evaluate(INSTALL);

  const GRIDS = {
    'focal-sim': () => [clickCtl(R('focal-preset'), 5)],
    'time-slider': () => [clickCtl(R('time-preset'), 6)],
    'curve-lab': () => [clickCtl(R('curve-preset'), 5)],
    'wb-lab': () => [clickCtl(R('wb-preset'), 5), { kind: 'range', sel: R('wb-slider'), values: range(2500, 10000, 100) }],
    'color-board': () => [clickCtl(R('scheme-btn'), 4), clickCtl(R('hue-preset'), 7)],
    'local-lab': () => [clickCtl(R('local-mask'), 2), { kind: 'range', sel: R('local-slider'), values: range(-2, 2, 0.1) }],
    'dof-calculator': () => [
      { kind: 'range', sel: R('focal-slider'), values: [24, 35, 50, 85, 120] },
      { kind: 'range', sel: R('aperture-slider'), values: range(0, 15, 1) },
      { kind: 'range', sel: R('focus-slider'), values: [...range(0.35, 1, 0.05), ...range(1.2, 2, 0.2), 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30] },
    ],
    'shake-demo': () => [
      { kind: 'range', sel: R('focal-slider'), values: [24, 50, 120] },
      { kind: 'range', sel: R('shutter-slider'), values: range(0, 54, 1) },
      clickCtl(R('hand'), 3),
      { kind: 'check', sel: R('vr-toggle'), values: [true, false] },
      { kind: 'check', sel: R('steady-toggle'), values: [true, false] },
    ],
    'light-lab': () => [
      { kind: 'range', sel: R('light-slider'), nth: 0, values: range(0, 360, 10) },
      { kind: 'range', sel: R('light-slider'), nth: 5, values: range(0, 1, 0.2) },
      { kind: 'range', sel: R('light-slider'), nth: 2, values: range(0, 1, 0.1) },
      { kind: 'range', sel: R('light-slider'), nth: 3, values: range(0.4, 1.6, 0.2) },
      { kind: 'range', sel: R('light-slider'), nth: 1, values: [15, 30, 60] },
    ],
  };

  for (const lesson of Object.values(LESSONS)) {
    for (const section of lesson.sections) {
      if (section.type !== 'widget' || !section.config || !Array.isArray(section.config.goals)) continue;
      if (section.widget === 'booklet-print') continue;   // 要跨课读草稿，在课文页面上单独走
      if (ONLY.length && !ONLY.includes(lesson.id + '/' + section.id)) continue;   // --only=…：只跑指定的几处
      const ref = { lesson, section };
      const t0 = Date.now();
      if (section.widget === 'crop-frame') await cropDriver(ref);
      else if (section.widget === 'review-board') await reviewDriver(ref);
      else if (section.widget === 'timeline') await timelineDriver(ref);
      else if (section.widget === 'contact-sheet') await contactDriver(ref);
      else if (section.widget === 'workflow-steps') await workflowDriver(ref);
      else if (section.widget === 'sequence-sorter') await sequenceDriver(ref);
      else if (section.widget === 'form-template') await formDriver(ref);
      else if (section.widget === 'local-lab') await localDriver(ref);
      else await gridDriver(ref, GRIDS[section.widget](), { prune: section.widget === 'light-lab', budget: section.widget === 'light-lab' ? 120000 : 90000 });
      if (section.widget === 'color-board') await wheelDriver(ref);
      console.log(`${lesson.id}/${section.id} 完成，${((Date.now() - t0) / 1000).toFixed(1)} s`);
    }
  }

  // ── 6.4 画册：要读 6.1 的提案和 6.4 的陈述草稿，调试台每次挂载都会清空草稿，所以在课文页面上走真实流程 ──
  if (ONLY.length) { fs.mkdirSync(OUT_DIR, { recursive: true }); fs.writeFileSync(OUT_JSON, JSON.stringify({ report, problems }, null, 1)); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-audit-photos-'));
  const jpeg = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); g.fillStyle = '#4a7fb5'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#fff'; g.font = '28px sans-serif'; g.fillText('pc audit', 90, 128); return c.toDataURL('image/jpeg', 0.85).split(',')[1]; });
  const filesAll = Array.from({ length: 14 }, (_, i) => { const f = path.join(dir, `photo-${String(i + 1).padStart(2, '0')}.jpg`); fs.writeFileSync(f, Buffer.from(jpeg, 'base64')); return f; });
  const lessonGoals = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-role="goal-list"] > li[data-goal]')].map((li) => [li.dataset.goal, { passed: li.dataset.passed === 'true', checks: [...li.querySelectorAll('.goal-checks > li[data-check]')].map((c) => c.textContent.trim()) }])));
  const gotoLesson = async (id) => { await page.goto(base + '#/lesson/' + id); await page.waitForSelector(`.lesson[data-lesson="${id}"]`); await sleep(150); };
  const importViaChooser = async (n) => { const [chooser] = await Promise.all([page.waitForFileChooser(), page.click('[data-role="booklet-import"]')]); await chooser.accept(filesAll.slice(0, n)); await sleep(900); };
  const booklet = sectionOf('6-4-statement-export', 'booklet');
  for (const goal of booklet.section.config.goals) {
    const entry = { lesson: '6-4-statement-export', section: 'booklet', widget: 'booklet-print', goal: goal.id, title: goal.title, solutions: [], counters: [], note: '' };
    report.push(entry);
    const t0 = Date.now();
    errors.length = 0;
    // 课前：6.1 的策展书填入示例（草稿自动保存），6.4 的陈述填入示例
    const prep = async () => {
      await page.evaluate(() => localStorage.clear());
      await gotoLesson('6-1-proposal');
      await page.click('[data-role="form-example"]');
      await sleep(200);
      await gotoLesson('6-4-statement-export');
      await page.click('[data-role="form-example"]');
      await sleep(200);
    };
    await prep();
    const before = await lessonGoals();
    entry.counters.push({ label: '还没导入照片（反例）', ok: before[goal.id] ? !before[goal.id].passed : false, lit: before[goal.id]?.passed });
    await importViaChooser(10);
    let after = await lessonGoals();
    entry.solutions.push({ label: '6.1 填示例 → 6.4 填示例 → 导入 10 张', ok: !!(after[goal.id] && after[goal.id].passed), lit: after[goal.id]?.passed, checks: after[goal.id]?.checks });
    await page.click('[data-role="booklet-clear"]');
    await sleep(200);
    await importViaChooser(5);
    after = await lessonGoals();
    entry.counters.push({ label: '只导入 5 张（反例）', ok: after[goal.id] ? !after[goal.id].passed : false, lit: after[goal.id]?.passed, checks: after[goal.id]?.checks });
    if (errors.length) problems.push(`6-4-statement-export/booklet ${goal.id} 页面报错：${errors.join(' | ')}`);
    console.log(`6-4-statement-export/booklet ${goal.id} 完成，${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  fs.rmSync(dir, { recursive: true, force: true });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify({ report, problems }, null, 1));
}

try {
  await main();
} catch (e) {
  problems.push('脚本中断：' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  fs.writeFileSync(OUT_JSON, JSON.stringify({ report, problems }, null, 1));
  console.error('脚本中断：' + e.message);
} finally {
  await browser.close();
  server.close();
}
const lines = [];
for (const e of report) {
  const sol = e.solutions.map((s) => (s.ok ? '✓' : '✗') + s.label).join('；') || '（无）';
  const ctr = e.counters.map((c) => (c.ok ? '✓' : '✗') + c.label).join('；') || '（无）';
  const firstSol = e.solutions.find((s) => s.ok) || e.solutions[0];
  const near = e.counters.find((c) => c.nearMiss);
  lines.push(`${e.lesson}/${e.section} ${e.goal}「${e.title}」\n    正解：${sol}${firstSol?.state ? '  状态 ' + JSON.stringify(firstSol.state).slice(0, 200) : ''}${firstSol && !firstSol.ok && firstSol.error ? '  出错：' + firstSol.error : ''}\n    反例：${ctr}${near ? '\n    差一点的反例：' + near.nearMiss : ''}${e.solutions.some((s) => s.initialLit) || e.counters.some((c) => c.initialLit) ? '\n    注意：干净状态这盏灯就是亮的' : ''}${e.note ? '\n    备注：' + e.note : ''}`);
}
lines.push('', '问题：', ...problems.map((p) => '  - ' + p));
fs.writeFileSync(OUT_TXT, lines.join('\n') + '\n');
const goalsTotal = report.length;
const solOk = report.filter((e) => e.solutions.some((s) => s.ok)).length;
const ctrOk = report.filter((e) => e.counters.some((c) => c.ok)).length;
const litAtStart = report.filter((e) => [...e.solutions, ...e.counters].some((s) => s.initialLit)).length;
console.log(`任务灯 ${goalsTotal} 盏：找到并复现正解 ${solOk}，有反例 ${ctrOk}，干净状态就亮的 ${litAtStart}，问题 ${problems.length} 条。明细：${path.relative(process.cwd(), OUT_TXT)}`);
const bad = report.filter((e) => !e.solutions.some((s) => s.ok) || !e.counters.some((c) => c.ok));
if (bad.length) { console.error('没过的：'); for (const e of bad) console.error('  - ' + e.lesson + '/' + e.section + ' ' + e.goal + '「' + e.title + '」' + (e.note ? '：' + e.note : '')); }
if (problems.length) { console.error('问题：'); for (const p of problems) console.error('  - ' + p); }
process.exit(bad.length || problems.length || litAtStart ? 1 : 0);
