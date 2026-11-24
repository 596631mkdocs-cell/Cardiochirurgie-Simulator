export * from './schema';
export * from './runner';
export * from './public';
// Physical examination parts are part of the scenario vocabulary (actions, matches); re-exported for content and tests.
export { EXAM_LABEL, EXAM_PARTS, examDuration, examFindings, type ExamPart } from '@dsim/physio-engine';
