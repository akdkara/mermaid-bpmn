/** What only the whole model shows: gateways and boundary events that lead nowhere, missing ends. */
import type { Diagnostics, Range } from '@mermaid-js/core/parser-kit';
import * as codes from '../codes.ts';
import type { BpmnElement, BpmnFlow } from '../model.ts';
import { describe } from './notation.ts';
import type { Ranged } from './rules.ts';
import { processOf, type ById } from './structure.ts';

/** What the flows make of one element. */
interface Ways {
  /** The elements its sequence flows lead to, and how many lead to it. */
  readonly out: BpmnElement[];
  into: number;
  /** An association leaves it: what a compensation event has in place of a sequence flow. */
  associated: boolean;
}

function waysOf(flows: readonly Ranged<BpmnFlow>[], byId: ById): (id: string) => Ways {
  const all = new Map<string, Ways>();
  const of = (id: string): Ways => {
    const ways = all.get(id) ?? { out: [], into: 0, associated: false };
    all.set(id, ways);
    return ways;
  };
  for (const { item } of flows) {
    if (item.kind === 'association') of(item.source).associated = true;
    if (item.kind !== 'sequence') continue;
    of(item.source).out.push(byId.get(item.target)!);
    of(item.target).into++;
  }
  return of;
}

export function checkWhole(
  elements: readonly Ranged<BpmnElement>[],
  flows: readonly Ranged<BpmnFlow>[],
  byId: ById,
  d: Diagnostics
): void {
  const of = waysOf(flows, byId);
  for (const { item, range } of elements) {
    const lacks = unjoined(item, of(item.id));
    if (lacks !== undefined) d.warning(codes.BPMN_INCOMPLETE, lacks, range);
    const wrong = item.type === 'event-gateway' && of(item.id).out.find((e) => !waits(e));
    if (wrong)
      d.error(
        codes.BPMN_CONNECTION,
        `The event-based gateway \`${item.id}\` leads to events it can wait for: \`${wrong.id}\` is ${describe(wrong)}, not a message, timer, conditional or signal event or a \`receive task\`.`,
        range
      );
  }
  checkEnds(elements, byId, d);
}

function unjoined(e: BpmnElement, { out, into, associated }: Ways): string | undefined {
  if (e.kind === 'gateway' && out.length < 2 && into < 2)
    return `The gateway \`${e.id}\` neither splits nor joins: it needs two flows in or two out.`;
  return e.type === 'boundary' && out.length === 0 && !associated
    ? `Nothing says what happens after the boundary event \`${e.id}\`.`
    : undefined;
}

const WAITS: ReadonlySet<string> = /* @__PURE__ */ new Set([
  'message',
  'timer',
  'conditional',
  'signal',
  'multiple',
  'parallel-multiple',
]);

/** Whether an event-based gateway can lead to `e`. */
function waits(e: BpmnElement): boolean {
  if (e.kind === 'event') return e.type === 'intermediate' && WAITS.has(e.trigger);
  return e.kind === 'activity' && e.type === 'task' && e.task === 'receive';
}

/** A process with an end event has a start event, and the other way round. */
function checkEnds(elements: readonly Ranged<BpmnElement>[], byId: ById, d: Diagnostics): void {
  const first = (type: 'start' | 'end'): Map<BpmnElement | undefined, Range> => {
    const out = new Map<BpmnElement | undefined, Range>();
    for (const { item, range } of elements) {
      if (item.type !== type) continue;
      const process = processOf(item, byId);
      if (!out.has(process)) out.set(process, range);
    }
    return out;
  };
  const starts = first('start');
  const ends = first('end');
  const ask = (process: BpmnElement | undefined, has: string, range: Range): void => {
    const name = process ? `\`${process.id}\`` : 'this process';
    d.warning(codes.BPMN_INCOMPLETE, `BPMN asks ${name}, which has ${has} event too.`, range);
  };
  for (const [p, range] of starts) if (!ends.has(p)) ask(p, 'a start event, for an end', range);
  for (const [p, range] of ends) if (!starts.has(p)) ask(p, 'an end event, for a start', range);
}
