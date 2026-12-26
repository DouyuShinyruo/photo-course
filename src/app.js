// 页面入口：读资源清单、建进度存储、按地址栏的 # 路径显示对应页面。
import { GLOSSARY } from '../data/glossary.js';
import { LESSONS } from '../data/lessons/index.js';
import { assetUrl, findAsset, getManifest, setManifest } from './core/assets.js';
import { renderGuide } from './core/guide-renderer.js';
import { renderLesson } from './core/lesson-renderer.js';
import { renderMap } from './core/map-renderer.js';
import { orderedLessons } from './core/progress.js';
import { onRoute, parseHash } from './core/router.js';
import { renderSidebar } from './core/sidebar.js';
import { createStore, defaultStorage } from './core/store.js';
import { BODY, LENS } from './sim/profiles.js';
import './widgets/index.js';

async function loadManifest() {
  try {
    const res = await fetch(assetUrl('manifest.json'));
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

async function main() {
  setManifest(await loadManifest());
  const store = createStore(defaultStorage());
  const list = orderedLessons(LESSONS);
  const main = document.getElementById('main');
  const sidebar = document.getElementById('sidebar');
  const navs = [...document.querySelectorAll('[data-nav]')];
  const results = {};
  let route = parseHash(location.hash);
  let current = null;

  const refreshChrome = () => {
    const navName = route.name === 'lesson' ? 'map' : route.name;
    for (const a of navs) a.classList.toggle('active', a.dataset.nav === navName);
    renderSidebar(sidebar, { list, store, current: route.name === 'lesson' ? route.id : null });
  };

  const view = {
    store,
    list,
    glossary: GLOSSARY,
    assetExists: (rel) => !!findAsset(rel),
    widgetCtx: {
      store,
      list,
      profile: { body: BODY, lens: LENS },
      assetUrl,
      manifest: getManifest(),
      glossary: GLOSSARY,
      markResult: (id, result) => {
        results[id] = result;
      },
      onProgress: refreshChrome,
    },
    onProgress: refreshChrome,
  };

  // 调试和自动化测试用：读进度、读各个组件上报的结果。
  window.__course = { store, results };

  function show(next) {
    route = next;
    if (current) current.destroy();
    const page =
      next.name === 'lesson'
        ? lessonPage(next)
        : next.name === 'guide'
          ? { el: renderGuide({ list }), destroy() {} }
          : { el: renderMap({ list, store }), destroy() {} };
    main.replaceChildren(page.el);
    current = page;
    refreshChrome();
    window.scrollTo(0, 0);
  }

  function lessonPage(r) {
    const lesson = LESSONS[r.id];
    if (!lesson) {
      return {
        el: Object.assign(document.createElement('div'), { className: 'page', textContent: `没有这一课：${r.id}` }),
        destroy() {},
      };
    }
    return renderLesson(lesson, view);
  }

  onRoute(show);
  show(route);
}

main().catch((err) => {
  console.error(err);
  document.getElementById('main').textContent = '页面加载出错：' + err.message;
});
