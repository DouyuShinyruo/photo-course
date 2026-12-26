// 图片资源的清单和许可规则。清单在 assets/manifest.json，页面启动时读进来（见 app.js）。
// 约定（tools/check-assets.mjs 和 tests/data.test.js 都会查）：
//   manifest 是一个数组，每一项：
//   {
//     file,      // 相对 assets/ 的路径，不带 'assets/' 前缀，用正斜杠，例如 'scenes/street-noon.jpg'
//     kind,      // 'scene-base' | 'depth' | 'sprite' | 'figure' | 'manual'
//     title,     // 图片标题
//     author,    // 作者
//     source,    // 来源页面地址
//     license,   // 许可：CC0、Public domain、CC BY、CC BY-NC（可带版本号）
//     accessed,  // 取用日期，YYYY-MM-DD
//     own        // 可省略。true 表示这张图是课程自己画的：随课程内容授权，license 必须正好是
//                // 'CC BY-NC-SA 4.0'，author 写“课程自绘”（D-47，docs/STAGES-2-6.md 4.6）
//   }
// 只收 CC0、公有领域、CC BY、CC BY-NC 四类。带 ND（禁止演绎）或 SA（相同方式共享）的不要。
// 例外一：课程自己画的图（own: true）按 CC BY-NC-SA 4.0 授权，和课程文字一样。
// 例外二：相机说明书的截图可以进仓库。它们放在 assets/manual/，kind 写 'manual'，
// license 写明版权方（例如 "© Nikon Corporation，个人学习使用"），不按上面的许可规则检查。
// 用到说明书截图的教具必须做成“图片可替换”：图的路径写在课文配置里，以后要公开仓库就换成自己画的图。

let manifest = [];

/** 用读到的清单初始化。只能在程序启动时调一次。 */
export function setManifest(list) {
  manifest = Array.isArray(list) ? list.slice() : [];
}

export function getManifest() {
  return manifest;
}

const normalize = (rel) => String(rel).trim().replace(/^\/+|\/+$/g, '').replace(/^assets\//, '');

/** 资源路径 → 网页里能用的地址。 */
export function assetUrl(rel) {
  return 'assets/' + normalize(rel);
}

/** 在清单里找一项，找不到返回 null。 */
export function findAsset(rel) {
  const file = normalize(rel);
  return manifest.find((e) => e && e.file === file) || null;
}

/** 这个许可能不能用。own 为 true 表示是课程自己画的图：只接受 CC BY-NC-SA 4.0（D-47）。 */
export function isAllowedLicense(license, own = false) {
  const s = String(license || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!s) return false;
  if (own) return s === 'cc by nc sa 4.0';
  if (/noderivs|\bnd\b|sharealike|\bsa\b/.test(s)) return false;
  return /^(cc0|pdm)( \d(\.\d)?)?$/.test(s) || /^public domain( mark)?( \d(\.\d)?)?$/.test(s) || /^cc by( nc)?( \d(\.\d)?)?$/.test(s);
}

/** 图注里的署名文字。 */
export function creditText(entry) {
  if (!entry) return '';
  return [entry.title, entry.author, entry.license].filter(Boolean).join(' · ');
}
