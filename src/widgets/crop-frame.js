// 占位文件。重做任务 R15 取景裁切器 的正式实现会整个替换它（docs/STAGES-2-6.md 第 11 节）。
import { register } from './registry.js';

register('crop-frame', () => ({ destroy() {}, getState() { return {}; } }));
