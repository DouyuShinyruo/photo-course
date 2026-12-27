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
import fiveVariables from './3-1-five-variables.js';
import timeOfDay from './3-2-time-of-day.js';
import hardSoft from './3-3-hard-soft-light.js';
import whiteBalance from './3-4-white-balance.js';
import colorDesign from './3-5-color-design.js';
import fillLight from './3-6-fill-light.js';
import nightHandheld from './3-7-night-handheld.js';
import longExposure from './3-8-long-exposure.js';
import flashFilters from './3-9-flash-filters.js';
import rawWorkflow from './4-1-raw-workflow.js';
import curves from './4-2-curves.js';
import localTexture from './4-3-local-texture.js';
import blackWhite from './4-4-black-white.js';
import output from './4-5-output.js';
import street from './5-1-street.js';
import architecture from './5-2-architecture.js';
import cityscape from './5-3-cityscape-night.js';
import closeup from './5-4-closeup-still-life.js';
import documentary from './5-5-documentary.js';
import portrait from './5-6-portrait.js';
import proposal from './6-1-proposal.js';
import contactSheet from './6-2-contact-sheet.js';
import editSequence from './6-3-edit-sequence.js';
import statementExport from './6-4-statement-export.js';
import finalReview from './6-5-review.js';
import stage2Review from './2-7-review.js';
import stage3Review from './3-10-review.js';
import stage4Review from './4-6-review.js';
import stage5Review from './5-7-review.js';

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
  [fiveVariables.id]: fiveVariables,
  [timeOfDay.id]: timeOfDay,
  [hardSoft.id]: hardSoft,
  [whiteBalance.id]: whiteBalance,
  [colorDesign.id]: colorDesign,
  [fillLight.id]: fillLight,
  [nightHandheld.id]: nightHandheld,
  [longExposure.id]: longExposure,
  [flashFilters.id]: flashFilters,
  [rawWorkflow.id]: rawWorkflow,
  [curves.id]: curves,
  [localTexture.id]: localTexture,
  [blackWhite.id]: blackWhite,
  [output.id]: output,
  [street.id]: street,
  [architecture.id]: architecture,
  [cityscape.id]: cityscape,
  [closeup.id]: closeup,
  [documentary.id]: documentary,
  [portrait.id]: portrait,
  [proposal.id]: proposal,
  [contactSheet.id]: contactSheet,
  [editSequence.id]: editSequence,
  [statementExport.id]: statementExport,
  [finalReview.id]: finalReview,
  [stage2Review.id]: stage2Review,
  [stage3Review.id]: stage3Review,
  [stage4Review.id]: stage4Review,
  [stage5Review.id]: stage5Review,
});
