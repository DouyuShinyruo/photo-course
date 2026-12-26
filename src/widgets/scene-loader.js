// 场景加载器（T14 新建，T15、T16 共用）。
// loadScene(sceneId) → Promise<{ scene, assets }>
//   sceneId 是 'synth' 时用 tools/synth-scene.js 的合成场景（480×320，横向渐变，曝光变化看得清楚）；
//   否则读 assets/scenes/<sceneId>.json、底图、深度图（scenes/<sceneId>.depth.png）和运动主体
//   （scene.moving.sprite，缺省 <sceneId>-sprite.png）。
// assets 的形状和 src/sim/frame.js 文件头一致：{ image, depth, sprite }，没有的为 null。
import { bufferFromImage, depthBufferFromImage, loadImage } from '../core/image-buffer.js';
import { makeSynth } from '../../tools/synth-scene.js';

/** 不管页面在根目录还是 debug/ 下，都指向项目的 assets/。 */
const assetUrl = (rel) => new URL('../../assets/' + rel, import.meta.url).href;

export async function loadScene(sceneId) {
  if (sceneId === 'synth') {
    return makeSynth({ width: 480, height: 320, pattern: 'gradient' });
  }

  const res = await fetch(assetUrl(`scenes/${sceneId}.json`));
  if (!res.ok) throw new Error(`场景清单加载失败：${sceneId}（${res.status}）`);
  const scene = await res.json();

  const image = bufferFromImage(await loadImage(assetUrl(`scenes/${scene.base}`)));

  // 深度图按约定叫 <id>.depth.png；没有也不报错（画面引擎按全画面清晰处理）。
  let depth = null;
  try {
    depth = depthBufferFromImage(await loadImage(assetUrl(`scenes/${sceneId}.depth.png`)));
  } catch {
    depth = null;
  }

  let sprite = null;
  if (scene.moving) {
    const spriteFile = scene.moving.sprite || `${sceneId}-sprite.png`;
    try {
      sprite = bufferFromImage(await loadImage(assetUrl(`scenes/${spriteFile}`)));
    } catch {
      sprite = null;
    }
  }

  return { scene, assets: { image, depth, sprite } };
}
