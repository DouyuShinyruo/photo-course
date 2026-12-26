// 各组件的额外调试场景，按组件分文件（见同目录下的文件）。新增组件时在这里加两行。
import { samples as cropFrame } from './crop-frame.js';
import { samples as timeline } from './timeline.js';
import { samples as contactSheet } from './contact-sheet.js';
import { samples as sequenceSorter } from './sequence-sorter.js';
import { samples as formTemplate } from './form-template.js';
import { samples as bookletPrint } from './booklet-print.js';
import { samples as reviewBoard } from './review-board.js';
import { samples as lightLab } from './light-lab.js';
import { samples as localLab } from './local-lab.js';
import { samples as curveLab } from './curve-lab.js';
import { samples as histogramLab } from './histogram-lab.js';
import { samples as shakeDemo } from './shake-demo.js';
import { samples as dofCalculator } from './dof-calculator.js';
import { samples as focalSim } from './focal-sim.js';
import { samples as timeSlider } from './time-slider.js';
import { samples as wbLab } from './wb-lab.js';
import { samples as colorBoard } from './color-board.js';
import { samples as workflowSteps } from './workflow-steps.js';
import { samples as bucketDemo } from './bucket-demo.js';
import { samples as stopsSlider } from './stops-slider.js';

export const EXTRA_SAMPLES = {
  'crop-frame': cropFrame,
  'timeline': timeline,
  'contact-sheet': contactSheet,
  'sequence-sorter': sequenceSorter,
  'form-template': formTemplate,
  'booklet-print': bookletPrint,
  'review-board': reviewBoard,
  'light-lab': lightLab,
  'local-lab': localLab,
  'curve-lab': curveLab,
  'histogram-lab': histogramLab,
  'shake-demo': shakeDemo,
  'dof-calculator': dofCalculator,
  'focal-sim': focalSim,
  'time-slider': timeSlider,
  'wb-lab': wbLab,
  'color-board': colorBoard,
  'workflow-steps': workflowSteps,
  'bucket-demo': bucketDemo,
  'stops-slider': stopsSlider,
};
