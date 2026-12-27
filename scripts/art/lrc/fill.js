// 给示意图填缩略图，免得每张图手写几十个格子。用法见各页的 data- 属性：
//   data-thumbs="24"                 放几个格子
//   data-skip="2,5"                  这几个是“不要的”（半透明、打叉）
//   data-sel="4,9"                   这几个是选中的
//   data-flags="p,x,-,-,p"           每个格子的旗标：p 留用、x 排除、- 没有
//   data-stars="3,0,5"               每个格子的星级（0 表示没有）
for (const el of document.querySelectorAll('[data-thumbs]')) {
  const n = Number(el.dataset.thumbs) || 0;
  const skip = (el.dataset.skip || '').split(',').filter(Boolean).map(Number);
  const sel = (el.dataset.sel || '').split(',').filter(Boolean).map(Number);
  const flags = (el.dataset.flags || '').split(',');
  const stars = (el.dataset.stars || '').split(',').map(Number);
  for (let i = 0; i < n; i++) {
    const box = document.createElement('div');
    box.className = 'th' + (skip.includes(i) ? ' skip' : '') + (sel.includes(i) ? ' sel' : '');
    const hue = (i * 47) % 360;
    box.style.background = `linear-gradient(135deg, hsl(${hue} 22% 52%), hsl(${(hue + 40) % 360} 28% 30%))`;
    const bits = [];
    if (skip.includes(i)) bits.push('<span class="flag">✕</span>');
    else if (flags[i] === 'p') bits.push('<span class="wflag"></span>');
    else if (flags[i] === 'x') bits.push('<span class="bflag"></span>');
    if (stars[i]) bits.push(`<span class="stars">${'★'.repeat(stars[i])}</span>`);
    box.innerHTML = bits.join('');
    el.append(box);
  }
}
window.__ready = true;
