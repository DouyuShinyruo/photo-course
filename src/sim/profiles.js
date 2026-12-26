// 模拟内核使用的默认档案。内核只从这里取刻度，不直接读 data/ 目录下的其他文件。

import { Z5II } from '../../data/profiles/nikon-z5ii.js';
import { LENS_24_120_F4 } from '../../data/profiles/nikkor-24-120-f4.js';

export const BODY = Z5II;
export const LENS = LENS_24_120_F4;

/** 按 label 找下标，例如 indexOfLabel(BODY.shutters, '1/60')。找不到抛错。 */
export function indexOfLabel(list, label) {
  const i = list.findIndex((item) => item.label === label);
  if (i < 0) throw new Error('档案里没有这个刻度：' + label);
  return i;
}

/** 只取数值的数组，给 nearestIndex 用。 */
export const values = (list) => list.map((item) => item.v);
