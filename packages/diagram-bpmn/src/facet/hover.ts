/** BPMN hover (D93): a keyword's doc from the grammar file, or an id's element. */
import type { DocumentView, Hover, HoverTarget } from '@mermaid-js/core/parser-kit';
import { keywordHover } from '@mermaid-js/shared/parser/facet';
import { bpmnDocs } from '../generated/docs.ts';
import type { BpmnDocument } from '../parser/ast.ts';
import { T } from '../parser/tokens.ts';

/** Statement tokens that hold their text too: only the keyword is hovered. */
const VALUE_WORDS: Readonly<Partial<Record<number, string>>> = {
  [T.Title]: 'title',
  [T.AccTitle]: 'accTitle',
  [T.AccDescr]: 'accDescr',
};

export function bpmnHover(at: HoverTarget, doc: DocumentView<BpmnDocument>): Hover | undefined {
  const t = at.token;
  return t
    ? keywordHover(doc.text, at.offset, t.range, VALUE_WORDS[t.kind], bpmnDocs[t.kind])
    : undefined;
}
