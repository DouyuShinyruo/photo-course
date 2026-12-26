// 找按键组件。一张机身示意图，图上叠一圈热区；点热区先回答“这是什么”，
// 答对标记为已找到并显示说明，全部找到后算完成。
//
// config: {
//   prompt: '点一点：这些是什么？',
//   image: {
//     src:   'manual/z5ii-back.png',        // 相对 assets/ 的路径。图必须可替换：组件里不出现文件名
//     alt:   'Z5II 机身背面',
//     spots: [ { x, y, r, label, text } ],  // x、y 归一化坐标（原点左上）；r 是热区半径，归一化到图宽
//   }
// }
//
// 行为：
//   点未找到的热区 → 弹出“这是什么？”的选项（按 spots 原顺序列出，不随机）。
//   选对 → 该热区高亮（data-found="true"），图片下方显示 label 和 text；
//   选错 → 提示“不对，再想想”，不标记，可以继续选。
//   已找到的热区再点 → 不再提问，只显示它的说明。
//   全部找到 → 显示完成提示，并调用一次 ctx.markResult(widgetId, { found, total })。
//   图加载不到（清单非空但找不到这张图，或 img error）→ 显示占位框，图上不显示热区。
// getState() → { found: [热区下标...], done }   done = found.length === spots.length

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

function mount(container, config, ctx) {
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  widgetStyle('hotspot', `
    .hotspot { margin: 4px 0; }
    .hotspot-prompt { font-weight: 600; margin: 0 0 10px; }
    .hotspot-stage { position: relative; max-width: 640px; }
    .hotspot-image { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); }
    /* 热区宽度按 r 的两倍占图宽的百分比，aspect-ratio 保持圆形，跟着图一起缩放 */
    .hotspot-spot { position: absolute; transform: translate(-50%, -50%); aspect-ratio: 1; border-radius: 50%;
      border: 2px solid var(--accent); background: rgba(47, 111, 143, 0.25); padding: 0; }
    .hotspot-spot:hover { background: rgba(47, 111, 143, 0.45); }
    .hotspot-spot[data-found] { border-color: var(--c-ec); background: rgba(36, 136, 90, 0.35); }
    .hotspot-question { border: 1px solid var(--line); border-radius: var(--radius); background: #fbfaf7; padding: 12px 16px; margin-top: 12px; }
    .hotspot-question[hidden] { display: none; }
    .hotspot-q { margin: 0 0 8px; font-weight: 600; }
    .hotspot-options { display: flex; flex-wrap: wrap; gap: 8px; }
    .hotspot-options button { border: 1px solid var(--line); background: var(--paper); padding: 6px 14px; border-radius: 999px; }
    .hotspot-options button:hover { border-color: var(--accent); }
    .hotspot-wrong { color: var(--c-meter); font-weight: 600; margin: 8px 0 0; }
    .hotspot-wrong[hidden] { display: none; }
    .hotspot-text { border: 1px solid var(--line); border-left: 4px solid var(--accent); background: #eef4f7;
      border-radius: 0 var(--radius) var(--radius) 0; padding: 10px 14px; margin-top: 12px; }
    .hotspot-text[hidden] { display: none; }
    .hotspot-done { color: var(--c-ec); font-weight: 600; margin: 12px 0 0; }
    .hotspot-done[hidden] { display: none; }
    .hotspot-placeholder { border: 2px dashed var(--line); border-radius: var(--radius); padding: 36px 20px; color: var(--muted); text-align: center;
      background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  `);

  const image = config.image || {};
  const spots = Array.isArray(image.spots) ? image.spots : [];
  const found = [];
  let current = -1;

  const root = el('div', { class: 'hotspot' });
  root.append(el('p', { class: 'hotspot-prompt', text: config.prompt || '' }));

  const stage = el('div', { class: 'hotspot-stage' });
  const wrong = el('p', { class: 'hotspot-wrong', dataset: { role: 'hotspot-wrong' }, hidden: true, text: '不对，再想想。' });
  const options = el('div', { class: 'hotspot-options' });
  spots.forEach((spot, i) => {
    const b = el('button', { type: 'button', dataset: { role: 'spot-option', option: String(i) } }, spot.label || `位置 ${i + 1}`);
    on(b, 'click', () => pick(i));
    options.append(b);
  });
  const question = el('div', { class: 'hotspot-question', dataset: { role: 'hotspot-question' }, hidden: true });
  question.append(el('p', { class: 'hotspot-q', text: '这是什么？' }), options, wrong);
  const textPanel = el('div', { class: 'hotspot-text', dataset: { role: 'hotspot-text' }, hidden: true });
  const doneMsg = el('p', { class: 'hotspot-done', dataset: { role: 'hotspot-done' }, hidden: true, text: '全部都找到了！' });

  root.append(stage, question, textPanel, doneMsg);
  container.replaceChildren(root);

  function showText(i) {
    const spot = spots[i] || {};
    textPanel.textContent = `${spot.label || ''}：${spot.text || ''}`;
    textPanel.hidden = false;
  }

  function closeQuestion() {
    question.hidden = true;
    wrong.hidden = true;
  }

  function clickSpot(i) {
    if (found.includes(i)) {
      closeQuestion();
      showText(i);
    } else {
      current = i;
      wrong.hidden = true;
      textPanel.hidden = true;
      question.hidden = false;
    }
  }

  function pick(i) {
    if (current < 0) return;
    if (i !== current) {
      wrong.hidden = false;
      return;
    }
    found.push(i);
    const btn = stage.querySelector(`[data-spot="${i}"]`);
    if (btn) btn.dataset.found = 'true';
    closeQuestion();
    showText(i);
    if (found.length === spots.length) {
      doneMsg.hidden = false;
      ctx.markResult(ctx.widgetId, { found: found.length, total: spots.length });
    }
  }

  function showPlaceholder() {
    stage.replaceChildren(el('div', {
      class: 'hotspot-placeholder',
      dataset: { role: 'hotspot-placeholder' },
      text: '图片加载不了，这个练习暂时做不了。',
    }));
  }

  const img = el('img', { class: 'hotspot-image', alt: image.alt || '' });
  on(img, 'load', () => {
    // 图真正加载成功才放热区，加载失败时图上什么都不留
    spots.forEach((spot, i) => {
      // 无障碍名称只说“第几个位置”，不写答案：答案要学员自己选
      const b = el('button', {
        class: 'hotspot-spot',
        type: 'button',
        'aria-label': `位置 ${i + 1}`,
        dataset: { spot: String(i) },
        style: `left:${(Number(spot.x) || 0) * 100}%;top:${(Number(spot.y) || 0) * 100}%;width:${(Number(spot.r) || 0) * 200}%;`,
      });
      on(b, 'click', () => clickSpot(i));
      stage.append(b);
    });
  });
  on(img, 'error', showPlaceholder);

  // 清单非空时以清单为准，省掉一次注定失败的请求；调试台传的是空清单，靠 img 的 error 兜底
  const listed = (ctx.manifest || []).some((e) => e && e.file === image.src);
  if (image.src && ((ctx.manifest || []).length === 0 || listed)) {
    stage.append(img);
    img.src = ctx.assetUrl(image.src);
  } else {
    showPlaceholder();
  }

  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return { found: found.slice(), done: found.length === spots.length };
    },
  };
}

register('hotspot', mount);
