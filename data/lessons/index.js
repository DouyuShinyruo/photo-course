// 课文注册表。新增课文时在这里加一行 import，并加进 LESSONS。
// 顺序由每课的 stage 和 order 决定，不用维护数组顺序。
import eye from './0-1-eye.js';
import z5ii from './0-2-z5ii.js';
import settings from './0-3-settings.js';
import files from './0-4-files.js';
import exposure from './1-1-exposure.js';
import aperture from './1-2-aperture.js';
import shutter from './1-3-shutter.js';
import iso from './1-4-iso.js';
import equivalence from './1-5-equivalence.js';
import modes from './1-6-modes.js';
import metering from './1-7-metering.js';
import histogram from './1-8-histogram.js';
import manualAutoIso from './1-9-manual-auto-iso.js';
import review from './1-10-review.js';
import focalLength from './2-1-focal-length.js';
import dof from './2-2-dof.js';
import autofocus from './2-3-autofocus.js';
import macro from './2-4-macro.js';
import lensCharacter from './2-5-lens-character.js';
import stability from './2-6-stability.js';

export const LESSONS = Object.freeze({
  [eye.id]: eye,
  [z5ii.id]: z5ii,
  [settings.id]: settings,
  [files.id]: files,
  [exposure.id]: exposure,
  [aperture.id]: aperture,
  [shutter.id]: shutter,
  [iso.id]: iso,
  [equivalence.id]: equivalence,
  [modes.id]: modes,
  [metering.id]: metering,
  [histogram.id]: histogram,
  [manualAutoIso.id]: manualAutoIso,
  [review.id]: review,
  [focalLength.id]: focalLength,
  [dof.id]: dof,
  [autofocus.id]: autofocus,
  [macro.id]: macro,
  [lensCharacter.id]: lensCharacter,
  [stability.id]: stability,
});
