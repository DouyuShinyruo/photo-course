// 占位文件。重做任务 R18 小册子 的正式实现会整个替换它（docs/STAGES-2-6.md 第 11 节）。
import { register } from './registry.js';

register('booklet-print', () => ({ destroy() {}, getState() { return {}; } }));
