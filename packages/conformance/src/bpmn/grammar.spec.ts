import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildParser, mapped, sliceMapped } from '@mermaid-js/gen-grammar';
import { describe, expect, it } from 'vitest';
import { preprocess } from '@mermaid-js/core/preprocess';
import { parseBpmn, randomModel } from '@mermaid-js/diagram-bpmn/testing';
import { REPO_ROOT } from '../corpus.ts';
import { lexGrammar, loadGrammar } from '../grammar-file.ts';

/**
 * Grammar differential (R-PARSE-9): the reference parser built from `grammar/bpmn.ebnf` and the
 * hand-written parser agree on which texts are sentences. The rules of the notation are not in
 * the grammar, so only the parser's syntax errors count. v12 has no BPMN diagram.
 */
const grammar = loadGrammar(join(REPO_ROOT, 'packages/diagram-bpmn/grammar/bpmn.ebnf'));
const reference = buildParser(grammar.grammar);
const HIDDEN = new Set(['DIRECTIVE', 'COMMENT']);

function byGrammar(source: string): boolean {
  const lexed = lexGrammar(grammar, sliceMapped(mapped(source), preprocess(source).bodyStart));
  if (lexed.error !== undefined) return false;
  const names = lexed.tokens.map((t) => t.name).filter((name) => !HIDDEN.has(name));
  return reference.parse(names) !== undefined;
}

const byParser = (source: string): boolean =>
  !parseBpmn(source).diagnostics.some((d) => /^(?:UNEXPECTED|UNCLOSED)/.test(d.code));

const FIXTURES = join(REPO_ROOT, 'e2e/diagrams/bpmn/pr-check');

const REJECTED = [
  'bpmn\na -->',
  'bpmn\n--> a',
  'bpmn\na b',
  'bpmn\ntask "open',
  'bpmn\nuser x',
  'bpmn\ngroup g over',
  'bpmn XY',
  'bpmn\ntask task',
  'bpmn\na -- no end',
  'bpmn\n?',
];

describe('bpmn grammar differential', () => {
  it.each(readdirSync(FIXTURES))('agrees on %s', (file) => {
    const source = readFileSync(join(FIXTURES, file), 'utf8');
    expect([byGrammar(source), byParser(source)]).toEqual([true, true]);
  });

  it('agrees on models made at random', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const source = randomModel(seed);
      expect([byGrammar(source), byParser(source)], source).toEqual([true, true]);
    }
  });

  it.each(REJECTED)('agrees that this is no diagram: %j', (source) => {
    expect([byGrammar(source), byParser(source)]).toEqual([false, false]);
  });
});
