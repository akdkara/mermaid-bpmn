/**
 * BPMN lexer: the token rules of `grammar/bpmn.ebnf`. A line break is a token and blanks are
 * skipped; the parser reads a line's indentation from the offset of its first token. Text that
 * no rule matches is one `Error` token, and lexing goes on.
 */
import {
  COMMA,
  DASH,
  isBlank,
  isDigit,
  isWord,
  Kind,
  inKindSet,
  kindSet,
  lineEnd,
  matchAt,
  newlineAt,
  scanWhile,
  TokenWriter,
} from '@mermaid-js/core/parser-kit';
import type { Probe, Range, TokenStream } from '@mermaid-js/core/parser-kit';
import { T, WORDS } from './tokens.ts';

const STRING = /"(?:[^\n\r"\\]|\\[^\n\r])*"/y;
const STATE = /\[[^\n\r[\]]*\]/y;
/** Statements that hold the rest of their line, to a `%%`: how each starts. */
const TITLE = /title(?=[\t \n\r]|$)/y;
const ACC_TITLE = /accTitle[\t ]*:/y;
const ACC_DESCR = /accDescr[\t ]*:/y;
const ACC_DESCR_BLOCK = /accDescr\s*{/y;
const SEQUENCE = /-->/y;
const SEQUENCE_LABELLED = /--[\t ][^\n\r]*?[\t ]-->/y;
const MESSAGE = /-\.->/y;
const MESSAGE_LABELLED = /-\.[\t ][^\n\r]*?[\t ]\.->/y;
const ASSOCIATION = /<\.\.>|\.\.>|\.\.\./y;
const LINK = /===/y;

type Rule = readonly [kind: number, pattern: RegExp];

const TO_LINE_END: readonly Rule[] = [
  [T.AccDescr, ACC_DESCR],
  [T.AccTitle, ACC_TITLE],
  [T.Title, TITLE],
];

const RULES: readonly Rule[] = [
  [T.SequenceArrow, SEQUENCE],
  [T.SequenceArrow, SEQUENCE_LABELLED],
  [T.MessageArrow, MESSAGE],
  [T.MessageArrow, MESSAGE_LABELLED],
  [T.AssociationArrow, ASSOCIATION],
  [T.LinkLine, LINK],
  [T.String, STRING],
  [T.State, STATE],
];

function firstMatch(rules: readonly Rule[], src: string, i: number): readonly [number, number] {
  for (const [kind, pattern] of rules) {
    const end = matchAt(pattern, src, i);
    if (end > i) return [kind, end];
  }
  return [Kind.Error, -1];
}

/** Kinds whose text is the author's own, where a completion has nothing to offer. */
const TEXT = kindSet(
  Kind.Comment,
  Kind.Directive,
  T.String,
  T.State,
  T.Title,
  T.AccTitle,
  T.AccDescr
);

/**
 * Lex `src` from offset `from`. `directives` are the `%%{…}%%` ranges preprocess found. A
 * `probe` is told whether its offset is in text or in code (`INITIAL`).
 */
export function lex(
  src: string,
  from: number,
  directives: readonly Range[],
  probe?: Probe
): TokenStream {
  const directiveEnd = new Map(directives.map((d) => [d.start, d.end]));
  const w = new TokenWriter();
  let lineStart = true;
  let i = from;
  while (i < src.length) {
    const blank = scanWhile(src, i, isBlank);
    if (blank > i) {
      probe?.lexed(i, blank, 'INITIAL');
      i = blank;
      continue;
    }
    const [kind, end] = token(src, i, lineStart, directiveEnd);
    w.push(kind, i, end);
    const text = inKindSet(TEXT, kind) || (kind === Kind.Error && src[i] === '"');
    probe?.lexed(i, end, text ? 'text' : 'INITIAL');
    if (kind === Kind.Newline) lineStart = true;
    else if (kind !== Kind.Comment && kind !== Kind.Directive) lineStart = false;
    i = end;
  }
  probe?.lexed(i, i, 'INITIAL');
  return w.finish(src);
}

/** The kind and the end of the token at `i`. */
function token(
  src: string,
  i: number,
  lineStart: boolean,
  directiveEnd: ReadonlyMap<number, number>
): readonly [number, number] {
  const nl = newlineAt(src, i);
  if (nl > 0) return [Kind.Newline, i + nl];
  if (src.startsWith('%%', i)) {
    const directive = directiveEnd.get(i);
    return directive === undefined ? [Kind.Comment, lineEnd(src, i)] : [Kind.Directive, directive];
  }
  if (lineStart) {
    const text = textStatement(src, i);
    if (text[1] > i) return text;
  }
  const word = wordEnd(src, i);
  if (word > i) return [WORDS.get(src.slice(i, word)) ?? T.Id, word];
  if (src.charCodeAt(i) === COMMA) return [T.Comma, i + 1];
  const [kind, end] = firstMatch(RULES, src, i);
  return [kind, end > i ? end : errorEnd(src, i)];
}

/** `title …`, `accTitle: …`, `accDescr: …` or `accDescr { … }` at `i`: its kind and end. */
function textStatement(src: string, i: number): readonly [number, number] {
  const block = matchAt(ACC_DESCR_BLOCK, src, i);
  const close = block > i ? src.indexOf('}', block) : -1;
  if (close >= 0) return [T.AccDescr, close + 1];
  const [kind, start] = firstMatch(TO_LINE_END, src, i);
  if (start < i) return [kind, -1];
  const stop = lineEnd(src, start);
  const comment = src.slice(start, stop).indexOf('%%');
  return [kind, comment < 0 ? stop : start + comment];
}

/** The end of the word at `i`: letters, digits and `_`, with single `-` between them; or `i`. */
export function wordEnd(src: string, i: number): number {
  if (isDigit(src.charCodeAt(i))) return i;
  let end = scanWhile(src, i, isWord);
  while (end > i && src.charCodeAt(end) === DASH && isWord(src.charCodeAt(end + 1)))
    end = scanWhile(src, end + 1, isWord);
  return end;
}

/**
 * Where text that no rule matches ends. After an unclosed label, state or arrow nothing on the
 * line can be read, and looking for its end from each later character would take time that grows
 * with the square of the line.
 */
function errorEnd(src: string, i: number): number {
  if ('"[-'.includes(src[i]!)) return lineEnd(src, i);
  return i + ((src.codePointAt(i) ?? 0) > 0xffff ? 2 : 1);
}
