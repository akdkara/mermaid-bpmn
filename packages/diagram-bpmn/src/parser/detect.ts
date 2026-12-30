/** BPMN detection: `bpmn` or `bpmn-beta`, as a whole word, where the diagram starts. */
import { diagramStart, firstPartyDetects, preprocess } from '@mermaid-js/core/preprocess';
import type { PreprocessResult } from '@mermaid-js/core/preprocess';

const HEADER = /^\s*bpmn(?:-beta)?(?![\w-])/;

export function detectBpmn(src: string, pre: PreprocessResult = preprocess(src)): boolean {
  return firstPartyDetects(src, diagramStart(src, pre), pre)((text) => HEADER.test(text));
}
