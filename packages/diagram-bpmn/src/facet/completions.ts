/** BPMN completion (DESIGN §4.5): the keywords and ids that fit at the cursor. */
import type { CompletionItem, DocumentView, ProbeResult } from '@mermaid-js/core/parser-kit';
import {
  completionPlace,
  keywordCompletions,
  type TypedKeywordItem,
} from '@mermaid-js/shared/parser/facet';
import { bpmnDocs } from '../generated/docs.ts';
import type { BpmnElement } from '../model.ts';
import type { BpmnDocument } from '../parser/ast.ts';
import { FLOW_MODIFIERS, MODIFIERS, REPEATS, TRIGGERS_AT } from '../parser/notation.ts';
import { T, WORDS } from '../parser/tokens.ts';

/** Every keyword in the order of the token table, then the statements that hold text. */
const ITEMS: readonly TypedKeywordItem[] = [
  ...[...WORDS].map(([label, kind]) => ({ kind, label, item: 'keyword' as const })),
  { kind: T.Title, label: 'title', item: 'keyword', insert: 'title ' },
  { kind: T.AccTitle, label: 'accTitle', item: 'keyword', insert: 'accTitle: ' },
  { kind: T.AccDescr, label: 'accDescr', item: 'keyword', insert: 'accDescr: ' },
];

/** The words of a line without its labels. */
const wordsOf = (line: string): string[] =>
  line
    .replace(/"[^"]*"/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

/** The last line of `before` that is indented by less than `indent`: what holds a line there. */
function holder(before: string, indent: number): string {
  const lines = before.split('\n').reverse();
  return lines.find((l) => l.trim() !== '' && l.length - l.trimStart().length < indent) ?? '';
}

/** The type of the activity that `words` start, or undefined for anything else. */
function activityOf([first = '', second = '']: readonly string[]): string | undefined {
  if (first === 'event' || (first === 'call' && second.endsWith('conversation'))) return undefined;
  const type = WORDS.get(first) === T.TaskType ? second : first;
  return WORDS.get(type) === T.Activity ? type : undefined;
}

/** What can come after a keyword that needs a second one. */
function secondWords(first: string): readonly string[] | undefined {
  if (first === 'event') return ['subprocess'];
  return WORDS.get(first) === T.TaskType ? ['task', 'call'] : undefined;
}

/** The marks that the element or the flow on a line can still take. */
function marks(words: readonly string[]): readonly string[] {
  if (words.includes('-->')) return FLOW_MODIFIERS.sequence;
  if (words.some((w) => w.endsWith('.->'))) return FLOW_MODIFIERS.message;
  const type = activityOf(words) ?? words[0]!;
  // Whether a start may go on depends on the sub-process it is in, so it is not offered.
  const all: readonly string[] =
    type === 'start' ? [] : (MODIFIERS[type as BpmnElement['type']] ?? []);
  const repeats = words.some((w) => (REPEATS as readonly string[]).includes(w));
  return all.filter((m) => !words.includes(m) && !(repeats && REPEATS.includes(m as never)));
}

/** The keywords the notation has a use for after `line`; `before` is the text over it. */
function fitting(line: string, before: string): (label: string) => boolean {
  const words = wordsOf(line);
  const [first] = words;
  if (first === undefined)
    return (label) =>
      label !== 'boundary' || activityOf(wordsOf(holder(before, line.length))) !== undefined;
  const second = words.length === 1 ? secondWords(first) : undefined;
  if (second) return (label) => second.includes(label);
  const triggers: readonly string[] =
    words.length === 1
      ? ((TRIGGERS_AT as Readonly<Record<string, readonly string[]>>)[first] ?? [])
      : [];
  const taken = new Set([...triggers, ...marks(words), ...(first === 'group' ? ['over'] : [])]);
  if (first === 'call' && words.length === 1) taken.add('conversation');
  return (label) => taken.has(label) || WORDS.get(label) === T.Direction;
}

/** The ids of the elements, for the end of a flow or a member of a group. */
function ids(
  prefix: string,
  range: CompletionItem['range'],
  doc: DocumentView<BpmnDocument>
): CompletionItem[] {
  const out = new Map<string, CompletionItem>();
  for (const s of doc.result.ast.children)
    if (s.type === 'Element' && s.name.startsWith(prefix) && !out.has(s.name)) {
      const detail = s.label || s.keyword;
      out.set(s.name, { label: s.name, kind: 'node', insertText: s.name, detail, range });
    }
  return [...out.values()];
}

export function bpmnCompletions(
  probe: ProbeResult,
  doc: DocumentView<BpmnDocument>
): CompletionItem[] {
  const at = completionPlace(probe, doc, /[\s,>]/);
  if (!at) return [];
  const { expected, prefix, range } = at;
  const from = doc.text.lastIndexOf('\n', range.start - 1) + 1;
  const line = doc.text.slice(from, range.start);
  const fits = fitting(line, doc.text.slice(0, from));
  const words = keywordCompletions(ITEMS, expected, prefix, range, bpmnDocs, (k) => fits(k.label));
  // After an element's keyword an id is a new name, which nothing can complete.
  const names = WORDS.has(wordsOf(line)[0] ?? '') && !wordsOf(line).includes('over');
  return expected.has(T.Id) && !names ? [...words, ...ids(prefix, range, doc)] : words;
}
