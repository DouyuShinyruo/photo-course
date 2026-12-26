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
import './light-lab.js';
import './time-slider.js';
import './wb-lab.js';
import './color-board.js';
import './workflow-steps.js';
import './curve-lab.js';
import './form-template.js';
import './contact-sheet.js';
import './sequence-sorter.js';
import './crop-frame.js';
import './timeline.js';
import './booklet-print.js';
import './review-board.js';
import './local-lab.js';

export * from './registry.js';
export { buildQuizQuestions, createQuizModel } from './quiz.js';
