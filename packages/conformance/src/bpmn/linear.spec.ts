import { expect, it } from 'vitest';
import { parseBpmn } from '@mermaid-js/diagram-bpmn/testing';
import { linearRatio } from '../linear-time.ts';

/** Text that is no BPMN: each piece makes the lexer look for an end that is not there. */
it.each(['a -- ', 'a -. ', 'accDescr {\n', '"a', '[a'])(
  'reads repeated %j in linear time (R-PARSE-7)',
  (piece) => {
    const parse = (n: number) => () => parseBpmn(`bpmn\n${piece.repeat(n)}`);
    expect(linearRatio(parse(1000), parse(8000))).toBeLessThan(24);
  }
);
