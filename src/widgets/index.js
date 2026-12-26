// 组件总入口。新组件在这里加一行 import（组件文件会自己登记）。
import './quiz.js';
import './ab-choice.js';
import './checklist.js';
import './hotspot.js';
import './stops-slider.js';
import './bucket-demo.js';
import './histogram-lab.js';
import './camera-lab/index.js';
import './focal-sim.js';
import './dof-calculator.js';
import './shake-demo.js';

export * from './registry.js';
export { buildQuizQuestions, createQuizModel } from './quiz.js';
