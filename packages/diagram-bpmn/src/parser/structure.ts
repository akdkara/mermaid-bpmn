/** Where an element stands in the model: what holds it, and which process it is part of. */
import type { BpmnActivity, BpmnElement } from '../model.ts';

export type ById = ReadonlyMap<string, BpmnElement>;

const SUBPROCESSES: ReadonlySet<string> = /* @__PURE__ */ new Set([
  'subprocess',
  'transaction',
  'event-subprocess',
]);

/** Whether `e` holds a process of its own. */
export const isSubprocess = (e: BpmnElement | undefined): e is BpmnActivity =>
  e?.kind === 'activity' && SUBPROCESSES.has(e.type);

/** The element whose block `e` is in. */
export const parentOf = (e: BpmnElement | undefined, byId: ById): BpmnElement | undefined =>
  e?.parent === undefined ? undefined : byId.get(e.parent);

/**
 * The pool or sub-process whose process `e` is part of; undefined outside every pool. A boundary
 * event is part of the process its activity is in.
 */
export function processOf(e: BpmnElement, byId: ById): BpmnElement | undefined {
  let up = parentOf(e.type === 'boundary' ? parentOf(e, byId) : e, byId);
  while (up && !isSubprocess(up) && up.type !== 'pool') up = parentOf(up, byId);
  return up;
}

/** The pool `e` is in, or is. */
export function poolOf(e: BpmnElement, byId: ById): BpmnElement | undefined {
  let up: BpmnElement | undefined = e;
  while (up && up.type !== 'pool') up = parentOf(up, byId);
  return up;
}

/** Whether the flow runs through `e`: an event, an activity or a gateway. */
export const isStep = (e: BpmnElement): boolean =>
  e.kind === 'event' || e.kind === 'activity' || e.kind === 'gateway';
