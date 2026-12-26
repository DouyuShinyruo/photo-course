// 尼克尔 Z 24-120mm f/4 S 镜头档案。数值取自尼康官网规格页（2026-12-25 读取）。
// https://imaging.nikon.com/imaging/lineup/lens/z-mount/z_24-120mmf4s/

const apertureValues = [4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11, 13, 14, 16, 18, 20, 22];

export const LENS_24_120_F4 = Object.freeze({
  id: 'nikkor-z-24-120mm-f4s',
  model: 'NIKKOR Z 24-120mm f/4 S',
  focalMinMm: 24,
  focalMaxMm: 120,
  // 恒定最大光圈 f/4，最小 f/22。1/3 EV 步长。
  apertures: Object.freeze(apertureValues.map((v) => Object.freeze({ v, label: 'f/' + v }))),
  minFocusM: 0.35,
  maxMagnification: 0.39,
  filterMm: 77,
  // 这支镜头自身没有减震，防抖全靠机身。
  hasVr: false,
  source: '尼康官网 NIKKOR Z 24-120mm f/4 S 规格页',
});

export const APERTURES = LENS_24_120_F4.apertures;
