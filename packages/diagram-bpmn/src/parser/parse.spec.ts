import { describe, expect, it } from 'vitest';
import { LineIndex } from '@mermaid-js/core/parser-kit';
import { detectBpmn } from './detect.ts';
import { parseBpmn } from './index.ts';

const parse = (body: string) => parseBpmn(`bpmn\n${body}`);

/** Each diagnostic as `severity code@line`, lines counted from 1 after the header. */
function problems(body: string): string[] {
  const src = `bpmn\n${body}`;
  const index = new LineIndex(src);
  return parseBpmn(src).diagnostics.map(
    (d) => `${d.severity} ${d.code}@${index.position(d.range.start).line}`
  );
}

const errors = (body: string): string[] => problems(body).filter((p) => p.startsWith('error'));

describe('BPMN parser', () => {
  it('reads elements, their labels, marks and places', () => {
    const { model } = parse(
      [
        'pool p "Shop"',
        '  lane l "Sales"',
        '    user task t "Check \\"it\\"" loop',
        '      boundary timer b "2 days" non-interrupting',
        '    data d "Order" [paid]',
      ].join('\n')
    );
    expect(model.elements).toMatchObject([
      { kind: 'container', type: 'pool', id: 'p', label: 'Shop' },
      { kind: 'container', type: 'lane', id: 'l', parent: 'p' },
      { kind: 'activity', type: 'task', task: 'user', label: 'Check "it"', modifiers: ['loop'] },
      { kind: 'event', trigger: 'timer', parent: 't', modifiers: ['non-interrupting'] },
      { kind: 'artifact', type: 'data', state: 'paid', parent: 'l' },
    ]);
  });

  it('reads every kind of flow, a chain and a label', () => {
    const { model } = parse(
      'a --> b -- "x y" --> c\na -. m .-> b\na ... b\na ..> b\na <..> b\na === b'
    );
    expect(model.flows.map((f) => [f.kind, f.source, f.target, f.label, f.arrows])).toEqual([
      ['sequence', 'a', 'b', '', undefined],
      ['sequence', 'b', 'c', 'x y', undefined],
      ['message', 'a', 'b', 'm', undefined],
      ['association', 'a', 'b', '', 'none'],
      ['association', 'a', 'b', '', 'target'],
      ['association', 'a', 'b', '', 'both'],
      ['conversation-link', 'a', 'b', '', undefined],
    ]);
  });

  it('counts the ids of unnamed elements by kind', () => {
    const { model } = parse('start "A"\ntask "B"\nstart "C"');
    expect(model.elements.map((e) => e.id)).toEqual(['start-1', 'task-1', 'start-2']);
  });

  it('takes the title and the accessible texts', () => {
    const { model } = parse('title Orders\naccTitle: T\naccDescr {\n  one\n  two\n}\ntask t');
    expect(model).toMatchObject({ title: 'Orders', accTitle: 'T', accDescr: 'one\ntwo' });
  });

  it('goes on after an error, and reports each line once', () => {
    expect(problems('task "open\nfrob\ntask t\nt -->\nxor user')).toEqual([
      'error UNCLOSED_LABEL@1',
      'error UNEXPECTED@2',
      'error UNEXPECTED@4',
      'error UNEXPECTED@5',
    ]);
  });

  it('starts with `bpmn` or `bpmn-beta`, as a whole word', () => {
    for (const header of ['bpmn', 'bpmn-beta', 'bpmn-beta TB'])
      expect(parseBpmn(`${header}\ntask a`).diagnostics).toEqual([]);
    expect(['bpmn', '\n  bpmn-beta LR', '%% note\nbpmn'].map((t) => detectBpmn(t))).toEqual([
      true,
      true,
      true,
    ]);
    expect(['bpmnx', 'bpmn-x', 'flowchart LR\nbpmn'].map((t) => detectBpmn(t))).toEqual([
      false,
      false,
      false,
    ]);
  });

  it('says how to write an arrow that does not read', () => {
    expect(parse('task a\ntask b\na -- yes--> b').diagnostics[0]?.message).toContain('spaces');
  });

  it('caps how deep elements are nested', () => {
    const nested = Array.from({ length: 5 }, (_, i) => `${' '.repeat(i)}subprocess s${i}`);
    const src = `bpmn\n${nested.join('\n')}`;
    const codes = (maxDepth: number): string[] =>
      parseBpmn(src, { maxDepth }).diagnostics.map((d) => d.code);
    expect(codes(3)).toEqual(['DEPTH_LIMIT']);
    expect(codes(4)).toEqual([]);
  });

  it('keeps a markdown string apart from a label that only looks like one', () => {
    const { elements } = parse('task a "`**b**`"\ntask b "**b**"').model;
    expect(elements.map((e) => [e.label, e.markdown])).toEqual([
      ['**b**', true],
      ['**b**', undefined],
    ]);
  });

  it('never throws, whatever the text', () => {
    for (const s of ['', 'bpmn', '\0\0', 'bpmn\n"', 'bpmn\n--> -->', 'bpmn\n\tend'])
      expect(() => parseBpmn(s)).not.toThrow();
  });
});

/** BPMN 2.0.2 §10.5: the result or the trigger at a message flow is a message, or includes one. */
describe('the events a message flow joins', () => {
  const codes = (event: string, flow: string): string[] =>
    parseBpmn(`bpmn\npool p\n  ${event} e\npool q\n${flow}`).diagnostics.map((d) => d.code);

  it.each(['end message', 'end multiple', 'throw message', 'throw multiple'])(
    '`%s` sends one',
    (event) => expect(codes(event, 'e -.-> q')).not.toContain('BPMN_CONNECTION')
  );
  it.each(['end', 'end signal', 'end terminate', 'throw signal'])('`%s` does not', (event) =>
    expect(codes(event, 'e -.-> q')).toContain('BPMN_CONNECTION')
  );
  it.each(['start message', 'start multiple', 'start parallel-multiple', 'intermediate message'])(
    '`%s` receives one',
    (event) => expect(codes(event, 'q -.-> e')).not.toContain('BPMN_CONNECTION')
  );
  it.each(['start', 'start timer', 'end message'])('`%s` does not', (event) =>
    expect(codes(event, 'q -.-> e')).toContain('BPMN_CONNECTION')
  );
});

/** One rule of the notation each: text that breaks it, and text that keeps it. */
const RULES: readonly [rule: string, bad: string, code: string, good: string][] = [
  ['a trigger fits its position', 'start terminate s', 'BPMN_TRIGGER', 'start signal s'],
  ['an intermediate event has a trigger', 'intermediate i', 'BPMN_TRIGGER', 'intermediate timer i'],
  [
    'a boundary event sits on an activity',
    'boundary timer b',
    'BPMN_CONTAINMENT',
    'task t\n  boundary timer b',
  ],
  ['a task holds no steps', 'task t\n  task u', 'BPMN_CONTAINMENT', 'subprocess t\n  task u'],
  ['a pool is at the top', 'lane l\n  pool p', 'BPMN_CONTAINMENT', 'pool p\n  lane l'],
  [
    'a lane divides a pool, a sub-process or a lane',
    'group g\n  lane l',
    'BPMN_CONTAINMENT',
    'subprocess s\n  lane l\n    lane m',
  ],
  [
    'an error always interrupts',
    'task t\n  boundary error b non-interrupting',
    'BPMN_TRIGGER',
    'task t\n  boundary signal b non-interrupting',
  ],
  [
    'an error starts only an event sub-process',
    'start error e',
    'BPMN_TRIGGER',
    'event subprocess s\n  start error e',
  ],
  [
    'an event sub-process waits for something',
    'event subprocess s\n  start e',
    'BPMN_TRIGGER',
    'event subprocess s\n  start timer e non-interrupting',
  ],
  [
    'only an event sub-process has a start that does not interrupt',
    'start timer e non-interrupting',
    'BPMN_TRIGGER',
    'start timer e',
  ],
  [
    'an embedded sub-process starts without a trigger',
    'subprocess s\n  start timer e',
    'BPMN_TRIGGER',
    'subprocess s\n  start e',
  ],
  [
    'cancel belongs to a transaction',
    'subprocess s\n  boundary cancel c',
    'BPMN_TRIGGER',
    'transaction s\n  boundary cancel c\n  end cancel d',
  ],
  ['a mark fits its element', 'task t ad-hoc', 'BPMN_MODIFIER', 'subprocess t ad-hoc'],
  ['an activity repeats in one way', 'task t loop multi-instance', 'BPMN_MODIFIER', 'task t loop'],
  ['an id names one element', 'task t\ntask t', 'BPMN_DUPLICATE_ID', 'task t\ntask u'],
  ['a flow joins known elements', 'task t\nt --> x', 'BPMN_UNKNOWN_ID', 'task t\ntask x\nt --> x'],
  [
    'nothing flows into a start',
    'task t\nstart s\nt --> s',
    'BPMN_CONNECTION',
    'task t\nstart s\ns --> t',
  ],
  [
    'nothing flows out of an end',
    'task t\nend e\ne --> t',
    'BPMN_CONNECTION',
    'task t\nend e\nt --> e',
  ],
  [
    'nothing flows into a boundary event',
    'task u\ntask t\n  boundary timer b\nu --> b',
    'BPMN_CONNECTION',
    'task u\ntask t\n  boundary timer b\nb --> u',
  ],
  [
    'a sequence flow stays in its pool',
    'pool p\n  task a\npool q\n  task b\na --> b',
    'BPMN_CONNECTION',
    'pool p\n  task a\npool q\n  task b\na -.-> b',
  ],
  [
    'a sequence flow stays in its sub-process',
    'task a\nsubprocess s\n  task b\na --> b',
    'BPMN_CONNECTION',
    'task a\nsubprocess s\n  task b\na --> s',
  ],
  [
    'a sequence flow does not cross the border of a sub-process with lanes',
    'subprocess s\n  lane l\n    task a\ntask b\na --> b',
    'BPMN_CONNECTION',
    'subprocess s\n  lane l\n    task a\n  lane m\n    task b\na --> b',
  ],
  [
    'a sequence flow may cross lanes',
    'pool p\n  lane l\n    task a\n  lane m\n    note b\na --> b',
    'BPMN_CONNECTION',
    'pool p\n  lane l\n    task a\n  lane m\n    task b\na --> b',
  ],
  [
    'a message goes between pools',
    'pool p\n  task a\n  task b\na -.-> b',
    'BPMN_CONNECTION',
    'pool p\n  task a\npool q\na -.-> q',
  ],
  [
    'an event needs a message trigger to send',
    'pool p\n  end e\npool q\ne -.-> q',
    'BPMN_CONNECTION',
    'pool p\n  end message e\npool q\ne -.-> q',
  ],
  [
    'a start event does not send',
    'pool p\n  start message s\npool q\ns -.-> q',
    'BPMN_CONNECTION',
    'pool p\n  start message s\npool q\nq -.-> s',
  ],
  [
    'a send task does not receive',
    'pool p\n  send task t\npool q\nq -.-> t',
    'BPMN_CONNECTION',
    'pool p\n  receive task t\npool q\nq -.-> t',
  ],
  [
    'an association has an artifact',
    'task a\ntask b\na ... b',
    'BPMN_CONNECTION',
    'task a\nnote b\na ... b',
  ],
  [
    'compensation is joined by an association',
    'task a\n  boundary compensation c\ntask b\nc --> b',
    'BPMN_CONNECTION',
    'task a\n  boundary compensation c\ntask b compensation\nc ..> b',
  ],
  [
    'an event sub-process has no flow into it',
    'task a\nevent subprocess s\na --> s',
    'BPMN_CONNECTION',
    'task a\nsubprocess s\na --> s',
  ],
  [
    'a parallel gateway has no default',
    'and g\ntask a\ng --> a default',
    'BPMN_CONNECTION',
    'xor g\ntask a\ng --> a default',
  ],
  [
    'there is one default',
    'xor g\ntask a\ntask b\ng --> a default\ng --> b default',
    'BPMN_CONNECTION',
    'xor g\ntask a\ntask b\ng --> a default\ng --> b',
  ],
  [
    'a gateway has no conditional flow',
    'xor g\ntask a\ng --> a conditional',
    'BPMN_CONNECTION',
    'task g\ntask a\ng --> a conditional',
  ],
  [
    'an event-based gateway waits for events',
    'event-gateway g\ntask a\ng --> a',
    'BPMN_CONNECTION',
    'event-gateway g\nreceive task a\ng --> a',
  ],
  [
    'a conversation link joins a pool and a conversation',
    'pool p\npool q\np === q',
    'BPMN_CONNECTION',
    'pool p\nconversation q\np === q',
  ],
  [
    'a mark on a chain belongs to no one flow',
    'task a\na --> a --> a default',
    'BPMN_MODIFIER',
    'task a\na --> a',
  ],
  [
    'a tab says nothing about what is inside what',
    'pool p\n\ttask t',
    'BPMN_TAB',
    'pool p\n  task t',
  ],
];

describe('the rules of the notation', () => {
  it.each(RULES)('%s', (_rule, bad, code, good) => {
    expect(new Set(errors(bad).map((e) => e.replace(/^error |@\d+$/g, '')))).toEqual(
      new Set([code])
    );
    expect(errors(good)).toEqual([]);
  });

  it('warns about an unfinished model, and does not reject it', () => {
    expect(problems('start s\nxor g\ns --> g')).toEqual([
      'warning BPMN_INCOMPLETE@1',
      'warning BPMN_INCOMPLETE@2',
    ]);
    expect(problems('task t\n  boundary timer b')).toEqual(['warning BPMN_INCOMPLETE@2']);
  });
});
