/**
 * BPMN language facet (`@mermaid-js/diagram-bpmn/language`, DESIGN §4.5, R-LANG-8): the parser
 * entry and the tables the language service needs. Nothing reachable from here imports the
 * layout or the renderer.
 */
import type { LanguageFacet } from '@mermaid-js/core/parser-kit';
import { bpmnCompletions } from './facet/completions.ts';
import { bpmnHover } from './facet/hover.ts';
import { bpmnCategories } from './generated/categories.ts';
import { parseBpmn } from './parser/index.ts';
import type { BpmnDocument } from './parser/index.ts';
import { wordEnd } from './parser/lexer.ts';
import { WORDS } from './parser/tokens.ts';

export { bpmnCategories } from './generated/categories.ts';
export { bpmnDocs } from './generated/docs.ts';
export { BPMN_TRIVIA, BpmnTokenKind, detectBpmn, parseBpmn } from './parser/index.ts';
export type * from './parser/index.ts';

function idProblem(name: string): string | undefined {
  if (name === '' || wordEnd(name, 0) !== name.length)
    return 'A BPMN id is letters, digits, `_` and single `-`, and starts with a letter or `_`.';
  return WORDS.has(name) ? `\`${name}\` is a BPMN keyword.` : undefined;
}

/** The BPMN facet. */
export const bpmnLanguage: LanguageFacet<BpmnDocument> = {
  id: 'bpmn',
  parse: (text, options) => parseBpmn(text, options),
  categories: bpmnCategories,
  namespaces: [['element']],
  isValidId: idProblem,
  completions: bpmnCompletions,
  hover: bpmnHover,
};

/** The facet under the fixed name the language service imports (manifest `language`, D89). */
export { bpmnLanguage as language };
