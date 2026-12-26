// 路由。地址栏的 # 后面就是路径：#/ 是课程地图，#/lesson/<id> 是一课，#/guide 是速查表。
// parseHash 是纯函数，可以在 Node 里测。

export const MAP_PATH = '#/';
export const GUIDE_PATH = '#/guide';
export const lessonPath = (id) => '#/lesson/' + encodeURIComponent(id);

export function parseHash(hash) {
  const parts = String(hash || '')
    .replace(/^#/, '')
    .split('/')
    .filter(Boolean);
  if (parts[0] === 'lesson' && parts[1]) return { name: 'lesson', id: decodeURIComponent(parts[1]) };
  if (parts[0] === 'guide') return { name: 'guide' };
  return { name: 'map' };
}

export function navigate(path) {
  location.hash = path.replace(/^#/, '');
}

/** 地址变化时调用 handler。返回取消监听的函数。 */
export function onRoute(handler) {
  const run = () => handler(parseHash(location.hash));
  window.addEventListener('hashchange', run);
  return () => window.removeEventListener('hashchange', run);
}
